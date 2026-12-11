"""Routes du chat et de l'historique des conversations."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.entities import Conversation, User
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ConversationDetail,
    ConversationRead,
    MessageRead,
)
from app.services.chat_service import ask, get_conversation, list_conversations

router = APIRouter(prefix="/chat", tags=["chat"])
conversations_router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.post("", response_model=ChatResponse, summary="Poser une question")
def post_chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatResponse:
    """Cherche dans les documents de l'entreprise puis rédige une réponse sourcée."""
    result = ask(
        db=db,
        user=current_user,
        question=payload.message,
        conversation_id=payload.conversation_id,
        language=payload.language,
        mode=payload.mode,
        llm_api_key=payload.llm_api_key,
    )
    return ChatResponse(**result)


@conversations_router.get("", response_model=list[ConversationRead], summary="Mes conversations")
def get_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Conversation]:
    """Historique des conversations de l'utilisateur connecté."""
    return list_conversations(db, current_user)


@conversations_router.get(
    "/{conversation_id}",
    response_model=ConversationDetail,
    summary="Détail d'une conversation",
)
def get_conversation_detail(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationDetail:
    """Messages d'une conversation appartenant à l'utilisateur."""
    conversation = get_conversation(db, current_user, conversation_id)
    return ConversationDetail(
        id=conversation.id,
        title=conversation.title,
        language=conversation.language,
        created_at=conversation.created_at,
        messages=[MessageRead.model_validate(message) for message in conversation.messages],
    )
