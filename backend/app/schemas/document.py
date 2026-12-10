"""Schémas Pydantic des documents."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentRead(BaseModel):
    """Document tel qu'affiché dans le dashboard."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    content_type: str
    size_bytes: int
    status: str
    chunk_count: int
    created_at: datetime


class DocumentUploadResponse(BaseModel):
    """Résultat d'un import : le document et le nombre de morceaux indexés."""

    document: DocumentRead
    chunks_indexed: int
    message: str
