"""Routes de gestion des documents (import, liste, suppression).

Droits :
- consulter la liste : tout utilisateur connecté de l'entreprise ;
- importer / supprimer : administrateur uniquement.
"""

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.database.session import get_db
from app.models.entities import Document, User
from app.schemas.document import DocumentRead, DocumentUploadResponse
from app.services.document_service import list_documents, remove_document, save_and_index

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("", response_model=list[DocumentRead], summary="Lister les documents")
def get_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Document]:
    """Documents indexés pour l'entreprise de l'utilisateur."""
    return list_documents(db, current_user.company_id)


@router.post(
    "",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Importer et indexer un document (admin)",
)
def upload_document(
    file: UploadFile = File(..., description="PDF, DOCX, TXT ou MD"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DocumentUploadResponse:
    """Enregistre le fichier, l'extrait, le découpe et l'indexe dans ChromaDB."""
    document, chunks = save_and_index(db, file, current_user)
    return DocumentUploadResponse(
        document=DocumentRead.model_validate(document),
        chunks_indexed=chunks,
        message=f"« {document.filename} » indexé en {chunks} morceaux.",
    )


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Supprimer un document (admin)",
)
def delete_document(
    document_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    """Supprime le document, son fichier et ses morceaux indexés."""
    remove_document(db, document_id, current_user.company_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
