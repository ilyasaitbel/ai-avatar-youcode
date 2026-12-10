"""Modèles de la base de données (tables).

Toutes les tables sont définies ici, dans un seul fichier, pour rester
lisible : le schéma tient en une page et se relit facilement.

Convention : chaque table hérite de `Base`, chaque colonne est typée avec
`Mapped[...]` (style SQLAlchemy 2.0), ce qui permet à l'éditeur et à Python
de détecter les erreurs.
"""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utcnow() -> datetime:
    """Date courante en UTC (toujours avec timezone, jamais naïve)."""
    return datetime.now(timezone.utc)


class Company(Base):
    """Une entreprise cliente. Les données sont isolées par entreprise."""

    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    # Ton de réponse utilisé dans le prompt système (ex. "professionnel et chaleureux")
    tone: Mapped[str] = mapped_column(String(200), default="professionnel, clair et chaleureux")
    default_language: Mapped[str] = mapped_column(String(5), default="fr")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    users: Mapped[list["User"]] = relationship(back_populates="company")
    documents: Mapped[list["Document"]] = relationship(back_populates="company")


class User(Base):
    """Utilisateur de l'application, rattaché à une entreprise."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    # Hachage Argon2 : le mot de passe en clair n'est jamais stocké.
    hashed_password: Mapped[str] = mapped_column(String(255))
    # "admin" peut gérer les documents ; "user" peut seulement discuter.
    role: Mapped[str] = mapped_column(String(20), default="user")
    is_active: Mapped[bool] = mapped_column(default=True)

    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    company: Mapped["Company"] = relationship(back_populates="users")


class Document(Base):
    """Document importé par un administrateur et indexé dans le RAG."""

    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    uploaded_by: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    filename: Mapped[str] = mapped_column(String(255))
    stored_path: Mapped[str] = mapped_column(String(500))
    content_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)

    # "ready" si l'indexation a réussi, "failed" sinon (avec le message d'erreur)
    status: Mapped[str] = mapped_column(String(20), default="ready")
    error_message: Mapped[str] = mapped_column(Text, default="")
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    company: Mapped["Company"] = relationship(back_populates="documents")


class Conversation(Base):
    """Une conversation entre un utilisateur et l'avatar."""

    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)

    title: Mapped[str] = mapped_column(String(200), default="Nouvelle conversation")
    language: Mapped[str] = mapped_column(String(5), default="fr")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.id",
    )


class Message(Base):
    """Un message de la conversation : question de l'utilisateur ou réponse."""

    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )

    # "user" ou "assistant"
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(Text)

    # Sources utilisées, stockées en JSON texte : [{"document": ..., "page": ...}]
    sources_json: Mapped[str] = mapped_column(Text, default="[]")
    # "extractive" (sans clé API) ou nom du modèle LLM utilisé
    provider: Mapped[str] = mapped_column(String(60), default="")
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")
