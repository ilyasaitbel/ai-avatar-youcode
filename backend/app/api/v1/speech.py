"""Routes de synthèse vocale neuronale.

Les voix sont servies par `edge-tts`, sans clé API. Le frontend utilise ce
flux MP3 pour animer la bouche de l'avatar avec le signal audio réel.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.models.entities import User
from app.services import speech_service

router = APIRouter(prefix="/speech", tags=["speech"])


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    voice: str = Field(default="fr-FR-YvetteNeural", max_length=64)
    language: str = Field(default="fr", max_length=5)
    rate: str = Field(default="+0%", max_length=8)


@router.get("/voices", summary="Voix neuronales disponibles")
def list_voices(current_user: User = Depends(get_current_user)) -> list[dict[str, str]]:
    """Liste des voix utilisables, avec leur langue."""
    return speech_service.VOICES


@router.post("/synthesize", summary="Transformer du texte en MP3")
async def synthesize(
    payload: SpeechRequest,
    current_user: User = Depends(get_current_user),
) -> Response:
    """Renvoie un MP3 que le navigateur analyse pour animer la bouche."""
    voice = payload.voice if speech_service.is_known_voice(payload.voice) else speech_service.default_voice(payload.language)
    try:
        audio = await speech_service.synthesize(payload.text, voice, payload.rate)
    except speech_service.SpeechUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Synthèse vocale indisponible : {exc}",
        ) from exc

    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )
