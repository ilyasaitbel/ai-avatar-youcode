"""Fournisseurs de LLM (le « cerveau » qui rédige la réponse).

Deux implémentations derrière une même interface :

1. `OpenAICompatibleProvider` — appelle une API compatible OpenAI (Groq,
   Mistral, OpenAI, Together…). Utilisé dès qu'une clé `LLM_API_KEY` est
   configurée. C'est le mode « production ».

2. `ExtractiveProvider` — **aucun modèle de langage**. Il compose une réponse
   à partir des passages retrouvés par le RAG. Ce n'est pas aussi fluide, mais
   c'est honnête, gratuit, instantané, et cela permet de démontrer le pipeline
   complet même sans clé API ni réseau.

Le mode utilisé est renvoyé dans la réponse (`provider`) pour que l'interface
puisse l'afficher clairement à l'utilisateur.
"""

import json
import logging
import re
import urllib.error
import urllib.request
from dataclasses import dataclass
from functools import lru_cache
from typing import Protocol

from ai.rag.chunking import split_into_sentences
from ai.rag.vectorstore import RetrievedChunk
from app.core.config import get_settings

logger = logging.getLogger(__name__)

LANGUAGE_NAMES = {"fr": "français", "en": "anglais", "ar": "arabe"}


class LLMUnavailableError(Exception):
    """Le fournisseur LLM n'a pas pu répondre (réseau, quota, clé invalide)."""


@dataclass
class LLMAnswer:
    """Réponse générée + nom du fournisseur (affiché dans l'interface).

    `used_sources` contient uniquement les passages réellement cités dans la
    réponse. `None` signifie « tous les passages fournis ont été transmis au
    modèle » (cas d'un vrai LLM, qui voit l'ensemble du contexte).
    """

    text: str
    provider: str
    used_sources: list[RetrievedChunk] | None = None


class LLMProvider(Protocol):
    name: str

    def answer(
        self, question: str, contexts: list[RetrievedChunk], language: str, mode: str = "company"
    ) -> LLMAnswer: ...


def build_system_prompt(language: str, mode: str = "company") -> str:
    """Prompt système adapté au mode choisi.

    - `company` : réponse strictement limitée au contexte documentaire ;
    - `general` : assistant polyvalent, sans restriction de périmètre.
    """
    language_name = LANGUAGE_NAMES.get(language, "français")

    if mode == "general":
        return (
            "Tu es un assistant virtuel polyvalent, cultivé et serviable.\n"
            "Réponds à toutes les questions de l'utilisateur, même hors du domaine "
            "de l'entreprise. Si tu n'es pas sûr, dis-le honnêtement.\n"
            "Sois clair, concret et réponds en 4 phrases maximum.\n"
            "Réponds en " + language_name + "."
        )

    return (
        "Tu es l'assistant virtuel d'une entreprise. Tu réponds de façon claire, "
        "courte et professionnelle.\n"
        "RÈGLES ABSOLUES :\n"
        "1. Utilise UNIQUEMENT les informations du CONTEXTE fourni. N'invente rien, "
        "n'utilise aucune connaissance extérieure.\n"
        "2. Si le contexte ne contient pas la réponse, réponds exactement : "
        "\"Je ne trouve pas cette information dans les documents de l'entreprise.\"\n"
        "3. Réponds en " + language_name + ", en 3 phrases maximum, sans répéter la question.\n"
    )


class OpenAICompatibleProvider:
    """Appelle une API de type OpenAI `/chat/completions`."""

    def __init__(self, api_key: str | None = None) -> None:
        settings = get_settings()
        self.name = settings.llm_model
        self._url = settings.llm_base_url.rstrip("/") + "/chat/completions"
        # Une clé saisie dans l'interface est utilisée pour cette requête ;
        # sinon on retombe sur la configuration serveur (.env).
        self._key = (api_key or settings.llm_api_key).strip()
        self._model = settings.llm_model
        self._temperature = settings.llm_temperature
        self._max_tokens = settings.llm_max_tokens
        self._timeout = settings.llm_timeout_seconds

    def answer(
        self, question: str, contexts: list[RetrievedChunk], language: str, mode: str = "company"
    ) -> LLMAnswer:
        context_block = "\n\n".join(
            f"[Source {index + 1} — {chunk.filename}"
            + (f", page {chunk.page}" if chunk.page else "")
            + f"]\n{chunk.text}"
            for index, chunk in enumerate(contexts)
        )

        # En mode général, le contexte est vide et la question est envoyée telle quelle.
        user_content = (
            f"CONTEXTE :\n{context_block}\n\nQUESTION : {question}" if context_block else question
        )

        payload = {
            "model": self._model,
            "temperature": self._temperature,
            "max_tokens": self._max_tokens,
            "messages": [
                {"role": "system", "content": build_system_prompt(language, mode)},
                {"role": "user", "content": user_content},
            ],
        }

        request = urllib.request.Request(
            self._url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self._key}",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                body = json.loads(response.read().decode("utf-8"))
            text = body["choices"][0]["message"]["content"].strip()
        except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError) as exc:
            logger.warning("LLM indisponible : %s", exc)
            raise LLMUnavailableError(str(exc)) from exc

        return LLMAnswer(text=text, provider=self.name)


class ExtractiveProvider:
    """Réponse construite à partir des passages retrouvés, sans modèle de langage.

    Plutôt que de recopier le début du morceau (souvent hors sujet), on
    sélectionne les **phrases** qui partagent le plus de mots avec la question.
    C'est simple, explicable, et cela donne une réponse réellement utile même
    sans clé API.
    """

    name = "extractive"

    # Deux passages suffisent : au-delà, on dilue la réponse au lieu de l'éclairer.
    MAX_SOURCES = 2
    MAX_CHARS = 600
    MAX_SENTENCES = 3

    # Part des mots de la question que le morceau doit contenir pour être jugé
    # pertinent (0,5 = la moitié des mots significatifs).
    MIN_WORD_COVERAGE = 0.5
    # Exception : question dans une autre langue que le document. Aucun mot en
    # commun n'est alors possible, mais un score sémantique élevé reste fiable
    # (0,45 : mesuré sur le corpus de démonstration en FR/EN/AR).
    CROSS_LINGUAL_MIN_SCORE = 0.45

    # Mots trop fréquents pour être discriminants (on ne retire que le strict
    # nécessaire : le but est d'aider, pas de faire du traitement du langage).
    STOPWORDS = {
        "the", "and", "for", "with", "what", "how", "much", "does", "are", "you", "your",
        "les", "des", "une", "est", "que", "qui", "quel", "quelle", "quels", "quelles",
        "pour", "avec", "dans", "sur", "par", "combien", "sont", "aux", "the", "and",
    }

    @staticmethod
    def _words(text: str) -> set[str]:
        """Mots significatifs d'un texte (3 lettres minimum, sans mots vides)."""
        return {
            word
            for word in re.findall(r"\w{3,}", text.lower())
            if word not in ExtractiveProvider.STOPWORDS
        }

    def _best_excerpt(self, text: str, question: str) -> str:
        """Sélectionne les phrases les plus proches de la question."""
        sentences = split_into_sentences(text)
        if not sentences:
            return text[: self.MAX_CHARS]

        question_words = self._words(question)
        scored = [
            (len(self._words(sentence) & question_words), index)
            for index, sentence in enumerate(sentences)
        ]

        # On garde les meilleures phrases, puis on les remet dans l'ordre du texte.
        best = sorted([item for item in scored if item[0] > 0], key=lambda item: (-item[0], item[1]))
        selected_indexes = {index for _, index in best[: self.MAX_SENTENCES]}

        # Un titre seul (« HORAIRES D'OUVERTURE ») n'apprend rien : on ajoute
        # la phrase suivante pour donner le contenu.
        for index in list(selected_indexes):
            if index + 1 < len(sentences):
                selected_indexes.add(index + 1)

        if not selected_indexes:
            # Cas d'une question dans une autre langue : aucun mot en commun,
            # on renvoie le début du passage (le morceau a déjà été jugé
            # pertinent par le score sémantique).
            excerpt = " ".join(sentences[:4])
        else:
            ordered = sorted(selected_indexes)[: self.MAX_SENTENCES + 1]
            excerpt = " ".join(sentences[index] for index in ordered)

        excerpt = re.sub(r"\s+", " ", excerpt).strip()
        if len(excerpt) > self.MAX_CHARS:
            excerpt = excerpt[: self.MAX_CHARS].rsplit(" ", 1)[0] + "…"
        return excerpt

    def answer(
        self, question: str, contexts: list[RetrievedChunk], language: str, mode: str = "company"
    ) -> LLMAnswer:
        # Le mode général est géré en amont : sans LLM, on ne peut pas y répondre.
        not_found = LLMAnswer(
            text="Je ne trouve pas cette information dans les documents de l'entreprise.",
            provider=self.name,
        )
        if not contexts:
            return not_found

        question_words = self._words(question)
        blocks: list[str] = []
        used: list[RetrievedChunk] = []

        for chunk in contexts[: self.MAX_SOURCES]:
            # Le morceau parle-t-il vraiment du sujet de la question ?
            chunk_words = self._words(chunk.text)
            coverage = (
                len(chunk_words & question_words) / len(question_words) if question_words else 0
            )
            if coverage < self.MIN_WORD_COVERAGE and chunk.score < self.CROSS_LINGUAL_MIN_SCORE:
                continue

            excerpt = self._best_excerpt(chunk.text, question)
            if not excerpt:
                continue

            location = f", page {chunk.page}" if chunk.page else ""
            blocks.append(f"D'après « {chunk.filename} »{location} :\n{excerpt}")
            used.append(chunk)

        if not blocks:
            return not_found

        return LLMAnswer(text="\n\n".join(blocks), provider=self.name, used_sources=used)


@lru_cache
def get_default_provider() -> LLMProvider:
    """Fournisseur configuré côté serveur, mis en cache (une seule fois)."""
    settings = get_settings()
    if settings.llm_api_key.strip():
        logger.info("LLM : %s via %s", settings.llm_model, settings.llm_base_url)
        return OpenAICompatibleProvider()

    logger.warning("Aucune clé LLM_API_KEY : mode extractif (réponses issues des documents).")
    return ExtractiveProvider()


def get_provider(api_key: str | None = None) -> LLMProvider:
    """Renvoie le fournisseur à utiliser pour une requête.

    Une clé transmise par l'utilisateur crée un provider dédié, **jamais mis en
    cache** : elle ne doit pas survivre à la requête côté serveur.
    """
    if api_key and api_key.strip():
        return OpenAICompatibleProvider(api_key=api_key)
    return get_default_provider()
