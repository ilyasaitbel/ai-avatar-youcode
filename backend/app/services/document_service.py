"""Logique métier des documents : validation, stockage, indexation.

Points de sécurité appliqués ici :
- extension autorisée (liste blanche, pas liste noire) ;
- taille maximale vérifiée pendant la lecture (pas après) ;
- nom de fichier régénéré côté serveur : un nom envoyé par le client ne peut
  pas contenir `../` ni écraser un fichier existant.
"""

import logging
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ai.rag.extractors import ExtractionError, SUPPORTED_EXTENSIONS, extract_pages
from ai.rag.pipeline import EmptyDocumentError, delete_document as delete_from_index, index_pages
from app.core.config import get_settings
from app.models.entities import Document, User

logger = logging.getLogger(__name__)


def list_documents(db: Session, company_id: int) -> list[Document]:
    """Documents de l'entreprise, du plus récent au plus ancien."""
    return list(
        db.scalars(
            select(Document)
            .where(Document.company_id == company_id)
            .order_by(Document.created_at.desc())
        )
    )


def get_document(db: Session, document_id: int, company_id: int) -> Document:
    """Récupère un document en vérifiant qu'il appartient bien à l'entreprise."""
    document = db.get(Document, document_id)
    if document is None or document.company_id != company_id:
        # 404 et non 403 : on ne révèle pas l'existence d'un document d'autrui.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document introuvable.")
    return document


def save_and_index(db: Session, upload: UploadFile, user: User) -> tuple[Document, int]:
    """Enregistre le fichier sur disque puis l'indexe dans le RAG.

    Ordre des opérations (important) : la ligne en base est créée **avant**
    l'indexation, car les chunks ont besoin de l'identifiant du document pour
    pouvoir être supprimés plus tard. En cas d'échec, tout est nettoyé.
    """
    settings = get_settings()

    filename = upload.filename or "document"
    suffix = Path(filename).suffix.lower()

    if suffix not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Format non supporté ({suffix or 'inconnu'}). "
            "Formats acceptés : PDF, DOCX, TXT, MD.",
        )

    # --- Lecture avec limite de taille ---
    max_bytes = settings.max_upload_mb * 1024 * 1024
    content = upload.file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Fichier trop volumineux (maximum {settings.max_upload_mb} Mo).",
        )
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Fichier vide.")

    # --- Écriture sur disque avec un nom sûr ---
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_path = upload_dir / f"{uuid.uuid4().hex}{suffix}"
    stored_path.write_bytes(content)

    # --- Ligne en base (l'id sert de clé aux chunks) ---
    document = Document(
        company_id=user.company_id,
        uploaded_by=user.id,
        filename=filename,
        stored_path=str(stored_path),
        content_type=upload.content_type or "application/octet-stream",
        size_bytes=len(content),
        status="pending",
        chunk_count=0,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    # --- Extraction + indexation ---
    try:
        pages = extract_pages(stored_path)
        chunk_count = index_pages(
            document_id=document.id,
            company_id=user.company_id,
            filename=filename,
            pages=pages,
        )
    except (ExtractionError, EmptyDocumentError) as exc:
        # Fichier illisible : on annule tout, l'utilisateur reçoit un message clair.
        _cleanup(db, document, stored_path)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        _cleanup(db, document, stored_path)
        logger.exception("Indexation impossible pour %s", filename)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="L'indexation du document a échoué.",
        ) from exc

    document.chunk_count = chunk_count
    document.status = "ready"
    db.commit()
    db.refresh(document)

    return document, chunk_count


def _cleanup(db: Session, document: Document, stored_path: Path) -> None:
    """Annule une importation ratée : index, fichier, ligne en base."""
    try:
        delete_from_index(document.id)
    except Exception:  # l'index peut ne rien contenir : on ignore
        logger.debug("Rien à supprimer dans l'index pour le document %s", document.id)
    stored_path.unlink(missing_ok=True)
    db.delete(document)
    db.commit()


def remove_document(db: Session, document_id: int, company_id: int) -> None:
    """Supprime le document : index vectoriel, fichier disque, ligne en base."""
    document = get_document(db, document_id, company_id)

    delete_from_index(document.id)
    Path(document.stored_path).unlink(missing_ok=True)
    db.delete(document)
    db.commit()
