"""Tests du chat : réponse sourcée, absence de réponse, persistance, isolation."""

from fastapi.testclient import TestClient

RETURN_POLICY = (
    "Politique de retour. Les clients peuvent retourner un produit dans les 30 jours "
    "suivant l'achat. Le remboursement est effectué sous 5 jours ouvrés. "
    "Les frais de retour sont à la charge du client, sauf produit défectueux."
)

OPENING_HOURS = (
    "Horaires d'ouverture. Notre magasin de Casablanca est ouvert du lundi au samedi "
    "de 9h00 à 19h00. Le dimanche, l'établissement reste fermé."
)


def _upload(client: TestClient, headers: dict, filename: str, text: str) -> None:
    response = client.post(
        "/api/v1/documents",
        headers=headers,
        files={"file": (filename, text.encode("utf-8"), "text/plain")},
    )
    assert response.status_code == 201, response.text


def test_answer_uses_documents_and_returns_sources(client: TestClient, admin_headers: dict) -> None:
    _upload(client, admin_headers, "retours.txt", RETURN_POLICY)

    response = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Quel est le délai de remboursement ?"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["answer"]
    assert body["sources"], "une réponse doit toujours citer au moins une source"
    assert body["sources"][0]["document"] == "retours.txt"
    assert body["conversation_id"] > 0
    assert body["provider"] == "extractive"  # pas de clé LLM dans les tests


def test_answer_says_it_does_not_know_without_documents(client: TestClient, admin_headers: dict) -> None:
    """Sans aucun document indexé, l'assistant doit refuser de répondre."""
    response = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Quel est le prix du modèle X200 ?"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["sources"] == []
    assert "je ne trouve pas" in body["answer"].lower()


def test_conversation_history_is_persisted(client: TestClient, admin_headers: dict) -> None:
    _upload(client, admin_headers, "horaires.txt", OPENING_HOURS)

    first = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Quels sont vos horaires ?"},
    ).json()

    conversation = client.get(
        f"/api/v1/conversations/{first['conversation_id']}", headers=admin_headers
    )

    assert conversation.status_code == 200
    messages = conversation.json()["messages"]
    assert [message["role"] for message in messages] == ["user", "assistant"]
    assert messages[0]["content"] == "Quels sont vos horaires ?"


def test_second_message_reuses_conversation(client: TestClient, admin_headers: dict) -> None:
    _upload(client, admin_headers, "horaires.txt", OPENING_HOURS)

    first = client.post(
        "/api/v1/chat", headers=admin_headers, json={"message": "Quels sont vos horaires ?"}
    ).json()

    second = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Et le dimanche ?", "conversation_id": first["conversation_id"]},
    ).json()

    assert second["conversation_id"] == first["conversation_id"]


def test_language_detection(client: TestClient, admin_headers: dict) -> None:
    """La langue est détectée automatiquement (arabe, anglais, français)."""
    _upload(client, admin_headers, "horaires.txt", OPENING_HOURS)

    arabic = client.post(
        "/api/v1/chat", headers=admin_headers, json={"message": "ما هي أوقات العمل؟"}
    ).json()
    english = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "What are your opening hours?"},
    ).json()
    french = client.post(
        "/api/v1/chat", headers=admin_headers, json={"message": "Quels sont vos horaires ?"}
    ).json()

    assert arabic["language"] == "ar"
    assert english["language"] == "en"
    assert french["language"] == "fr"


def test_chat_requires_authentication(client: TestClient) -> None:
    assert client.post("/api/v1/chat", json={"message": "Bonjour"}).status_code == 401


def test_conversation_of_another_user_is_not_accessible(
    client: TestClient, admin_headers: dict, user_headers: dict
) -> None:
    """Un utilisateur ne peut pas lire la conversation d'un collègue."""
    _upload(client, admin_headers, "horaires.txt", OPENING_HOURS)
    created = client.post(
        "/api/v1/chat", headers=admin_headers, json={"message": "Vos horaires ?"}
    ).json()

    response = client.get(f"/api/v1/conversations/{created['conversation_id']}", headers=user_headers)

    assert response.status_code == 404


def test_stats_are_computed_for_the_company(client: TestClient, admin_headers: dict) -> None:
    _upload(client, admin_headers, "horaires.txt", OPENING_HOURS)
    client.post("/api/v1/chat", headers=admin_headers, json={"message": "Vos horaires ?"})

    stats = client.get("/api/v1/admin/stats", headers=admin_headers)

    assert stats.status_code == 200
    body = stats.json()
    assert body["documents"]["count"] == 1
    assert body["documents"]["chunks"] > 0
    assert body["conversations"] == 1
    assert body["messages"] == 2


def test_stats_require_admin(client: TestClient, user_headers: dict) -> None:
    assert client.get("/api/v1/admin/stats", headers=user_headers).status_code == 403


def test_general_mode_without_api_key_explains_what_is_missing(
    client: TestClient, admin_headers: dict
) -> None:
    """En mode général sans clé LLM, l'API ne simule pas une réponse : elle explique."""
    response = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Who was Isaac Newton?", "mode": "general"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "general"
    assert body["provider"] == "needs-llm"
    assert "Clé API" in body["answer"]
    assert body["sources"] == []


def test_invalid_mode_is_rejected(client: TestClient, admin_headers: dict) -> None:
    response = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={"message": "Bonjour", "mode": "inconnu"},
    )

    assert response.status_code == 422


def test_user_api_key_is_forwarded_to_provider(
    client: TestClient, admin_headers: dict, monkeypatch
) -> None:
    from ai.llm.provider import LLMAnswer
    from app.services import chat_service

    seen = {}

    class FakeProvider:
        name = "fake-llm"

        def answer(self, question, contexts, language, mode="company"):
            return LLMAnswer(text="Réponse du LLM", provider="fake-llm")

    def fake_get_provider(api_key=None):
        seen["key"] = api_key
        return FakeProvider()

    monkeypatch.setattr(chat_service, "get_provider", fake_get_provider)

    response = client.post(
        "/api/v1/chat",
        headers=admin_headers,
        json={
            "message": "Bonjour",
            "mode": "general",
            "llm_api_key": "sk-test-123",
        },
    )

    assert response.status_code == 200
    assert seen["key"] == "sk-test-123"
    assert response.json()["answer"] == "Réponse du LLM"
