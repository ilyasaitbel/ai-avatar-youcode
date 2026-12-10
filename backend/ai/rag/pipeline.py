"""Pipeline RAG : indexation d'un document et recherche de passages.

Deux fonctions publiques, volontairement simples :

- `index_pages(...)` : prend le texte extrait d'un document, le découpe, calcule
  les vecteurs et les stocke dans ChromaDB. Renvoie le nombre de chunks.
- `search(...)` : prend une question, calcule son vecteur et renvoie les chunks
  les plus proches **pour l'entreprise de l'utilisateur uniquement**.
"""

import logging

from ai.rag.chunking import chunk_text
from ai.rag.embeddings import get_embedder
from ai.rag.extractors import Page
from ai.rag.vectorstore import RetrievedChunk, get_vector_store
from app.core.config import get_settings

logger = logging.getLogger(__name__)


class EmptyDocumentError(Exception):
    """Le document ne contient aucun texte exploitable."""


def index_pages(
    document_id: int,
    company_id: int,
    filename: str,
    pages: list[Page],
) -> int:
    """Indexe les pages d'un document. Renvoie le nombre de chunks créés."""
    settings = get_settings()

    # 1. Découpage en morceaux, en conservant le numéro de page.
    chunks: list[tuple[str, int]] = []
    for page in pages:
        for text in chunk_text(page.text, settings.chunk_size, settings.chunk_overlap):
            chunks.append((text, page.page or 0))

    if not chunks:
        raise EmptyDocumentError("Aucun chunk exploitable : le document est trop court ou vide.")

    # 2. Calcul des vecteurs (un seul appel réseau/modèle pour tout le document).
    embedder = get_embedder()
    vectors = embedder.encode([text for text, _ in chunks])

    # 3. Stockage dans ChromaDB avec les métadonnées utiles au filtrage.
    ids = [f"doc{document_id}-c{index}" for index in range(len(chunks))]
    documents = [text for text, _ in chunks]
    metadatas = [
        {
            "company_id": company_id,
            "document_id": document_id,
            "filename": filename,
            "page": page_number,  # 0 = numéro inconnu (fichier texte, docx)
            "chunk_index": index,
        }
        for index, (_, page_number) in enumerate(chunks)
    ]

    get_vector_store().add(ids=ids, embeddings=vectors, documents=documents, metadatas=metadatas)
    logger.info("Document %s indexé : %s chunks (%s)", document_id, len(chunks), embedder.name)
    return len(chunks)


def search(company_id: int, question: str, top_k: int | None = None) -> list[RetrievedChunk]:
    """Recherche les passages les plus pertinents pour une question."""
    settings = get_settings()
    question = (question or "").strip()
    if not question:
        return []

    embedder = get_embedder()
    vector = embedder.encode([question])[0]

    return get_vector_store().search(
        embedding=vector,
        company_id=company_id,
        top_k=top_k or settings.retrieval_top_k,
        min_score=settings.retrieval_min_score,
    )


def delete_document(document_id: int) -> None:
    """Retire un document de l'index vectoriel."""
    get_vector_store().delete_document(document_id)
