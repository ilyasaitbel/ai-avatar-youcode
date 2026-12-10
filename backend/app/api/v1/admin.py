"""Routes d'administration : statistiques d'utilisation.

Toutes les valeurs sont calculées en SQL sur les données réelles de
l'entreprise. Aucun chiffre n'est simulé.
"""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import require_admin
from app.database.session import get_db
from app.models.entities import Conversation, Document, Message, User

router = APIRouter(prefix="/admin", tags=["administration"])


@router.get("/stats", summary="Statistiques de l'entreprise (admin)")
def get_stats(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Compte les documents, conversations et messages de l'entreprise."""
    company_id = current_user.company_id

    document_count = db.scalar(
        select(func.count(Document.id)).where(Document.company_id == company_id)
    )
    chunk_total = db.scalar(
        select(func.coalesce(func.sum(Document.chunk_count), 0)).where(
            Document.company_id == company_id
        )
    )
    conversation_count = db.scalar(
        select(func.count(Conversation.id)).where(Conversation.company_id == company_id)
    )

    # Messages de l'entreprise : on passe par la conversation pour filtrer.
    message_query = (
        select(func.count(Message.id))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.company_id == company_id)
    )
    message_count = db.scalar(message_query)

    average_latency = db.scalar(
        select(func.coalesce(func.avg(Message.latency_ms), 0))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.company_id == company_id, Message.role == "assistant")
    )

    # Répartition par langue
    language_rows = db.execute(
        select(Conversation.language, func.count(Conversation.id))
        .where(Conversation.company_id == company_id)
        .group_by(Conversation.language)
    ).all()

    # Répartition par fournisseur (LLM utilisé ou mode extractif)
    provider_rows = db.execute(
        select(Message.provider, func.count(Message.id))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.company_id == company_id, Message.role == "assistant")
        .group_by(Message.provider)
    ).all()

    return {
        "documents": {
            "count": int(document_count or 0),
            "chunks": int(chunk_total or 0),
        },
        "conversations": int(conversation_count or 0),
        "messages": int(message_count or 0),
        "average_latency_ms": round(float(average_latency or 0), 1),
        "languages": {language or "fr": count for language, count in language_rows},
        "providers": {provider or "inconnu": count for provider, count in provider_rows},
    }
