"""Tests des routes vocales : liste des voix et synthèse MP3."""

from fastapi.testclient import TestClient

from app.services import speech_service


async def _fake_audio(text: str, voice: str, rate: str = "+0%") -> bytes:
    return b"FAKE-MP3"


def test_voices_require_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/speech/voices").status_code == 401


def test_list_voices(client: TestClient, admin_headers: dict) -> None:
    response = client.get("/api/v1/speech/voices", headers=admin_headers)

    assert response.status_code == 200
    voices = response.json()
    assert len(voices) >= 6
    assert any(voice["language"] == "fr" for voice in voices)
    assert any(voice["language"] == "ar" for voice in voices)


def test_synthesize_returns_mp3(
    client: TestClient, admin_headers: dict, monkeypatch
) -> None:
    monkeypatch.setattr(speech_service, "synthesize", _fake_audio)

    response = client.post(
        "/api/v1/speech/synthesize",
        headers=admin_headers,
        json={"text": "Bonjour", "voice": "fr-FR-YvetteNeural", "language": "fr"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("audio/mpeg")
    assert response.content == b"FAKE-MP3"


def test_unknown_voice_uses_language_default(
    client: TestClient, admin_headers: dict, monkeypatch
) -> None:
    captured = {}

    async def capture(text, voice, rate="+0%"):
        captured["voice"] = voice
        return b"MP3"

    monkeypatch.setattr(speech_service, "synthesize", capture)

    response = client.post(
        "/api/v1/speech/synthesize",
        headers=admin_headers,
        json={"text": "مرحبا", "voice": "inconnue", "language": "ar"},
    )

    assert response.status_code == 200
    assert captured["voice"] == "ar-EG-SalmaNeural"


def test_speech_unavailable_returns_503(
    client: TestClient, admin_headers: dict, monkeypatch
) -> None:
    async def fail(text, voice, rate="+0%"):
        raise speech_service.SpeechUnavailableError("service hors ligne")

    monkeypatch.setattr(speech_service, "synthesize", fail)

    response = client.post(
        "/api/v1/speech/synthesize",
        headers=admin_headers,
        json={"text": "Bonjour", "voice": "fr-FR-YvetteNeural"},
    )

    assert response.status_code == 503
