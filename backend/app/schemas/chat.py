"""Schémas Pydantic du chat et des conversations."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SourceOut(BaseModel):
    """Source citée par l'assistant."""

    document: str
    page: int | None = None
    score: float


class ChatRequest(BaseModel):
    """Question envoyée par l'utilisateur."""

    message: str = Field(min_length=1, max_length=2000)
    conversation_id: int | None = None
    # "fr", "en", "ar" ou None pour détection automatique
    language: str | None = Field(default=None, max_length=5)
    # "general" : l'assistant répond librement (LLM requis).
    # "company" : réponse fondée uniquement sur les documents de l'entreprise.
    mode: Literal["general", "company"] = "company"
    # Clé saisie dans l'interface (facultative). Elle n'est ni journalisée ni
    # persistée : elle sert uniquement à l'appel LLM de cette requête.
    llm_api_key: str | None = Field(default=None, max_length=400)


class ChatResponse(BaseModel):
    """Réponse de l'assistant, avec ses sources."""

    conversation_id: int
    answer: str
    provider: str
    language: str
    mode: str
    sources: list[SourceOut]
    latency_ms: int


class MessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    provider: str
    latency_ms: int
    created_at: datetime


class ConversationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    language: str
    created_at: datetime


class ConversationDetail(ConversationRead):
    messages: list[MessageRead]
