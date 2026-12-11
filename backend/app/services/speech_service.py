"""Synthèse vocale neuronale via edge-tts (GitHub : rany2/edge-tts).

Ce service n'utilise **aucune clé API**. Il s'appuie sur le service vocal
en ligne de Microsoft Edge, encapsulé par la bibliothèque open source
`edge-tts` (LGPLv3). Si Internet est indisponible, le frontend retombe
automatiquement sur la synthèse vocale intégrée au navigateur.

Le MP3 est renvoyé au navigateur, qui le lit à travers un `AnalyserNode` :
la bouche de l'avatar suit donc le **vrai signal audio**, pas une simple
animation chronométrée.
"""

import logging

logger = logging.getLogger(__name__)

# Voix vérifiées auprès de `edge_tts.list_voices()`. La liste est figée pour
# garantir un rendu identique en soutenance et éviter un appel réseau supplémentaire.
VOICES: list[dict[str, str]] = [
    {"id": "fr-FR-YvetteNeural", "label": "Yvette — français", "language": "fr"},
    {"id": "fr-FR-YvesNeural", "label": "Yves — français", "language": "fr"},
    {"id": "en-US-AvaNeural", "label": "Ava — anglais (US)", "language": "en"},
    {"id": "en-GB-SoniaNeural", "label": "Sonia — anglais (UK)", "language": "en"},
    {"id": "ar-EG-SalmaNeural", "label": "Salma — arabe (Égypte)", "language": "ar"},
    {"id": "ar-MA-MounaNeural", "label": "Mouna — arabe (Maroc)", "language": "ar"},
]

VOICE_IDS = {voice["id"] for voice in VOICES}

DEFAULT_VOICE = {
    "fr": "fr-FR-YvetteNeural",
    "en": "en-US-AvaNeural",
    "ar": "ar-EG-SalmaNeural",
}


class SpeechUnavailableError(Exception):
    """Le service vocal en ligne n'a pas répondu."""


def default_voice(language: str) -> str:
    """Choix d'une voix cohérent avec la langue de la réponse."""
    return DEFAULT_VOICE.get((language or "").lower()[:2], DEFAULT_VOICE["fr"])


def is_known_voice(voice: str) -> bool:
    return voice in VOICE_IDS


async def synthesize(text: str, voice: str, rate: str = "+0%") -> bytes:
    """Produit un MP3. Le flux est assemblé en mémoire, sans fichier temporaire."""
    try:
        import edge_tts
    except ImportError as exc:  # prêt pour une installation sans option voix
        raise SpeechUnavailableError("edge-tts n'est pas installé.") from exc

    try:
        communicate = edge_tts.Communicate(text, voice, rate=rate)
        chunks: list[bytes] = []
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                chunks.append(chunk["data"])
        if not chunks:
            raise SpeechUnavailableError("Aucun audio reçu du service vocal.")
        return b"".join(chunks)
    except SpeechUnavailableError:
        raise
    except Exception as exc:  # erreurs réseau / service tiers
        logger.warning("Synthèse vocale indisponible : %s", exc)
        raise SpeechUnavailableError(str(exc)) from exc
