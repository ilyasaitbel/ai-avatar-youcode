"""Logique métier du chat : détection de langue, RAG, génération, persistance.

C'est le cœur du produit. Le déroulé est linéaire et lisible :

1. récupérer ou créer la conversation ;
2. détecter la langue de la question ;
3. chercher les passages pertinents dans les documents de l'entreprise ;
4. faire rédiger la réponse par le LLM (ou le mode extractif) ;
5. enregistrer la question et la réponse avec leurs sources ;
6. renvoyer la réponse au client.
"""

import json
import logging
import re
import time

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ai.llm.provider import ExtractiveProvider, LLMAnswer, LLMUnavailableError, get_provider
from ai.rag.pipeline import search
from app.models.entities import Conversation, Message, User

logger = logging.getLogger(__name__)

NO_ANSWER_TEXT = "Je ne trouve pas cette information dans les documents de l'entreprise."

# Petits marqueurs pour deviner la langue sans modèle (suffisant pour 3 langues).
ARABIC_RANGE = re.compile(r"[\u0600-\u06FF]")
FRENCH_HINTS = {"le", "la", "les", "un", "une", "des", "quel", "quelle", "combien", "est", "vous", "nous", "pour", "avec"}
ENGLISH_HINTS = {"the", "is", "are", "what", "how", "much", "does", "you", "your", "with", "for", "price", "can"}


def detect_language(text: str, fallback: str = "fr") -> str:
    """Détecte la langue parmi fr / en / ar.

    Méthode volontairement simple (pas de modèle) : la présence de caractères
    arabes est décisive, sinon on compte des mots outils français et anglais.
    """
    if ARABIC_RANGE.search(text):
        return "ar"

    words = re.findall(r"[a-zA-ZÀ-ÿ']+", text.lower())
    french = sum(1 for word in words if word in FRENCH_HINTS)
    english = sum(1 for word in words if word in ENGLISH_HINTS)

    if english > french:
        return "en"
    if french > english:
        return "fr"
    return fallback


def _get_or_create_conversation(
    db: Session,
    user: User,
    conversation_id: int | None,
    question: str,
    language: str,
) -> Conversation:
    """Récupère la conversation de l'utilisateur, ou en crée une nouvelle."""
    if conversation_id is not None:
        conversation = db.get(Conversation, conversation_id)
        # Contrôle d'accès : la conversation doit appartenir à l'utilisateur.
        if conversation is None or conversation.user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable."
            )
        return conversation

    title = question.strip()[:80] or "Nouvelle conversation"
    conversation = Conversation(
        company_id=user.company_id,
        user_id=user.id,
        title=title,
        language=language,
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation


def ask(
    db: Session,
    user: User,
    question: str,
    conversation_id: int | None,
    language: str | None,
    mode: str = "general",
    llm_api_key: str | None = None,
) -> dict:
    """Traite une question et renvoie la réponse complète.

    Deux modes :
    - `company` : RAG obligatoire, la réponse est limitée aux documents ;
    - `general` : le LLM répond librement, sans recherche documentaire.
    """
    started = time.perf_counter()
    question = question.strip()

    language = (language or "").lower() or detect_language(question)
    if language not in {"fr", "en", "ar"}:
        language = "fr"

    conversation = _get_or_create_conversation(db, user, conversation_id, question, language)
    provider = get_provider(api_key=llm_api_key)

    # --- Sélection du mode ---
    if mode == "company":
        chunks = search(company_id=user.company_id, question=question)
    else:
        # Sans LLM, on ne peut pas inventer une réponse générale : on l'explique
        # au lieu de faire semblant.
        if isinstance(provider, ExtractiveProvider):
            answer = LLMAnswer(
                text=(
                    "Le mode général a besoin d'un modèle de langage. "
                    "Cliquez sur « Clé API » dans le chat et collez votre clé "
                    "Groq (ou OpenAI-compatible) pour répondre à n'importe quelle "
                    "question. En attendant, le mode Entreprise utilise vos documents."
                ),
                provider="needs-llm",
            )
            return _persist_and_build(
                db, conversation, user, question, language, mode, answer, chunks=[], started=started
            )
        chunks = []  # mode général : aucun contexte documentaire requis

    # --- Génération ---
    try:
        answer = provider.answer(question, chunks, language, mode=mode)
    except LLMUnavailableError:
        logger.warning("Bascule en mode extractif (LLM indisponible).")
        if mode == "company":
            answer = ExtractiveProvider().answer(question, chunks, language, mode=mode)
        else:
            answer = LLMAnswer(
                text="Le service de langage est momentanément indisponible. Réessayez dans un instant.",
                provider="llm-unavailable",
            )

    return _persist_and_build(
        db, conversation, user, question, language, mode, answer, chunks=chunks, started=started
    )


def _persist_and_build(
    db: Session,
    conversation: Conversation,
    user: User,
    question: str,
    language: str,
    mode: str,
    answer,
    chunks: list,
    started: float,
) -> dict:
    """Enregistre l'échange et construit la réponse HTTP.

    Fonction séparée pour éviter de dupliquer la persistance entre les chemins
    (LLM disponible, repli extractif, clé manquante).
    """
    # On ne renvoie que les passages réellement cités (mode extractif), ou tout
    # le contexte transmis au modèle (mode LLM).
    cited = answer.used_sources if answer.used_sources is not None else chunks
    sources = [
        {"document": chunk.filename, "page": chunk.page, "score": chunk.score} for chunk in cited
    ]

    db.add(Message(conversation_id=conversation.id, role="user", content=question))
    db.add(
        Message(
            conversation_id=conversation.id,
            role="assistant",
            content=answer.text,
            sources_json=json.dumps(sources, ensure_ascii=False),
            provider=answer.provider,
            latency_ms=int((time.perf_counter() - started) * 1000),
        )
    )
    conversation.language = language
    db.commit()

    return {
        "conversation_id": conversation.id,
        "answer": answer.text,
        "provider": answer.provider,
        "language": language,
        "mode": mode,
        "sources": sources,
        "latency_ms": int((time.perf_counter() - started) * 1000),
    }


def list_conversations(db: Session, user: User) -> list[Conversation]:
    """Historique des conversations de l'utilisateur."""
    return list(
        db.scalars(
            select(Conversation)
            .where(Conversation.user_id == user.id)
            .order_by(Conversation.created_at.desc())
        )
    )


def get_conversation(db: Session, user: User, conversation_id: int) -> Conversation:
    """Détail d'une conversation, avec contrôle d'accès."""
    conversation = db.get(Conversation, conversation_id)
    if conversation is None or conversation.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable.")
    return conversation
