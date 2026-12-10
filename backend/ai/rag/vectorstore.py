"""Stockage vectoriel ChromaDB.

Rôle
----
Conserver les chunks et leurs vecteurs, puis retrouver les plus proches d'une
question. Chaque chunk porte l'identifiant de son entreprise (`company_id`),
ce qui permet de **filtrer à la source** : une entreprise ne peut jamais
recevoir un morceau de document appartenant à une autre.

ChromaDB est utilisé en mode « persistant » : les données sont écrites sur
disque, donc conservées après redémarrage, sans serveur à lancer.
"""

import logging
from dataclasses import dataclass
from pathlib import Path

from app.core.config import get_settings

logger = logging.getLogger(__name__)

COLLECTION_NAME = "documents"


@dataclass
class RetrievedChunk:
    """Un morceau de document retrouvé, avec son score de pertinence."""

    text: str
    filename: str
    page: int | None
    document_id: int
    score: float


class VectorStore:
    """Enveloppe fine autour de ChromaDB (une seule collection)."""

    def __init__(self, persist_dir: str | None = None) -> None:
        import chromadb

        settings = get_settings()
        path = Path(persist_dir or settings.chroma_dir)
        path.mkdir(parents=True, exist_ok=True)

        self._client = chromadb.PersistentClient(path=str(path))
        # `hnsw:space=cosine` : la distance renvoyée est 1 - similarité cosinus.
        self._collection = self._client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )

    def add(
        self,
        ids: list[str],
        embeddings: list[list[float]],
        documents: list[str],
        metadatas: list[dict],
    ) -> None:
        """Ajoute (ou remplace) des chunks."""
        if not ids:
            return
        self._collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )

    def search(
        self,
        embedding: list[float],
        company_id: int,
        top_k: int = 4,
        min_score: float = 0.0,
    ) -> list[RetrievedChunk]:
        """Recherche les chunks les plus proches, pour une entreprise donnée."""
        total = self._collection.count()
        if total == 0:
            return []

        result = self._collection.query(
            query_embeddings=[embedding],
            n_results=min(top_k, total),
            where={"company_id": company_id},  # isolation multi-entreprises
            include=["documents", "metadatas", "distances"],
        )

        documents = (result.get("documents") or [[]])[0]
        metadatas = (result.get("metadatas") or [[]])[0]
        distances = (result.get("distances") or [[]])[0]

        chunks: list[RetrievedChunk] = []
        for text, metadata, distance in zip(documents, metadatas, distances):
            # Distance cosinus → similarité (1 = identique).
            score = 1.0 - float(distance)
            if score < min_score:
                continue
            # ChromaDB n'accepte pas None dans les métadonnées : 0 = page inconnue.
            raw_page = metadata.get("page")
            page = int(raw_page) if raw_page else None
            chunks.append(
                RetrievedChunk(
                    text=text,
                    filename=str(metadata.get("filename", "document")),
                    page=page,
                    document_id=int(metadata.get("document_id", 0)),
                    score=round(score, 4),
                )
            )
        return chunks

    def delete_document(self, document_id: int) -> None:
        """Supprime tous les chunks d'un document (appelé à sa suppression)."""
        self._collection.delete(where={"document_id": document_id})

    def count(self, company_id: int | None = None) -> int:
        """Nombre de chunks indexés (éventuellement pour une entreprise)."""
        if company_id is None:
            return self._collection.count()
        result = self._collection.get(where={"company_id": company_id}, include=[])
        return len(result.get("ids", []))

    def reset(self) -> None:
        """Vide entièrement la collection.

        Utilisé uniquement par les tests, pour repartir d'un index propre
        entre deux scénarios.
        """
        existing = self._collection.get(include=[]).get("ids", [])
        if existing:
            self._collection.delete(ids=existing)


_store: VectorStore | None = None


def get_vector_store() -> VectorStore:
    """Instance unique du magasin vectoriel (ChromaDB n'aime pas être ouvert 2×)."""
    global _store
    if _store is None:
        _store = VectorStore()
    return _store
