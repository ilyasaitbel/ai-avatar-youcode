"""Tests de l'import et de la suppression des documents."""

from fastapi.testclient import TestClient

DOCUMENT_TEXT = (
    "Politique de retour. Les clients peuvent retourner un produit dans les 30 jours "
    "suivant l'achat, à condition qu'il soit dans son emballage d'origine. "
    "Le remboursement est effectué sous 5 jours ouvrés après réception du colis. "
    "Les frais de retour sont à la charge du client, sauf en cas de produit défectueux."
)


def _upload(client: TestClient, headers: dict, filename: str = "politique.txt", content: str = DOCUMENT_TEXT):
    return client.post(
        "/api/v1/documents",
        headers=headers,
        files={"file": (filename, content.encode("utf-8"), "text/plain")},
    )


def test_admin_can_upload_and_index(client: TestClient, admin_headers: dict) -> None:
    response = _upload(client, admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["document"]["filename"] == "politique.txt"
    assert body["document"]["status"] == "ready"
    assert body["chunks_indexed"] > 0
    assert body["document"]["chunk_count"] == body["chunks_indexed"]


def test_uploaded_document_appears_in_list(client: TestClient, admin_headers: dict) -> None:
    _upload(client, admin_headers)

    response = client.get("/api/v1/documents", headers=admin_headers)

    assert response.status_code == 200
    assert [document["filename"] for document in response.json()] == ["politique.txt"]


def test_simple_user_cannot_upload(client: TestClient, user_headers: dict) -> None:
    """Un utilisateur non administrateur reçoit 403."""
    response = _upload(client, user_headers)

    assert response.status_code == 403


def test_simple_user_can_read_list(client: TestClient, user_headers: dict) -> None:
    assert client.get("/api/v1/documents", headers=user_headers).status_code == 200


def test_unsupported_extension_is_rejected(client: TestClient, admin_headers: dict) -> None:
    response = _upload(client, admin_headers, filename="virus.exe", content="MZ...")

    assert response.status_code == 415


def test_empty_file_is_rejected(client: TestClient, admin_headers: dict) -> None:
    response = _upload(client, admin_headers, content="")

    assert response.status_code == 400


def test_delete_removes_document_and_chunks(client: TestClient, admin_headers: dict) -> None:
    document_id = _upload(client, admin_headers).json()["document"]["id"]

    delete_response = client.delete(f"/api/v1/documents/{document_id}", headers=admin_headers)

    assert delete_response.status_code == 204
    assert client.get("/api/v1/documents", headers=admin_headers).json() == []


def test_delete_unknown_document_returns_404(client: TestClient, admin_headers: dict) -> None:
    assert client.delete("/api/v1/documents/9999", headers=admin_headers).status_code == 404


def test_documents_are_isolated_between_companies(client: TestClient, admin_headers: dict) -> None:
    """Une autre entreprise ne voit jamais les documents de la première."""
    _upload(client, admin_headers)

    other = client.post(
        "/api/v1/auth/register",
        json={
            "email": "admin@autre.com",
            "password": "motdepasse123",
            "full_name": "Admin Autre",
            "company_name": "Autre SA",
        },
    ).json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}

    assert client.get("/api/v1/documents", headers=other_headers).json() == []
