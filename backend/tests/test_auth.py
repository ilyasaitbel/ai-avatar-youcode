"""Tests de l'authentification : inscription, connexion, rôles, protection."""

from fastapi.testclient import TestClient

REGISTER_PAYLOAD = {
    "email": "admin@acme.com",
    "password": "motdepasse123",
    "full_name": "Admin ACME",
    "company_name": "ACME",
}


def test_register_returns_token_and_admin_role(client: TestClient) -> None:
    """Le premier inscrit d'une entreprise devient administrateur."""
    response = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["role"] == "admin"
    assert body["user"]["email"] == "admin@acme.com"


def test_second_user_of_same_company_is_not_admin(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    """Le deuxième inscrit rejoint l'entreprise avec le rôle user."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "salarie@acme.com",
            "password": "motdepasse123",
            "full_name": "Salarié",
            "company_name": "ACME",
        },
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "user"


def test_duplicate_email_is_rejected(client: TestClient, admin_headers: dict) -> None:
    """Un email déjà utilisé renvoie 409."""
    response = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)

    assert response.status_code == 409


def test_password_is_never_returned(client: TestClient) -> None:
    """La réponse ne doit contenir ni mot de passe ni hachage."""
    body = client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD).json()

    serialized = str(body).lower()
    assert "password" not in serialized
    assert "argon2" not in serialized


def test_login_success(client: TestClient, admin_headers: dict) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@acme.com", "password": "motdepasse123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]


def test_login_with_wrong_password_returns_401(client: TestClient, admin_headers: dict) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@acme.com", "password": "mauvais-mot-de-passe"},
    )

    assert response.status_code == 401


def test_login_with_unknown_email_returns_401(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "inconnu@nulle-part.com", "password": "motdepasse123"},
    )

    assert response.status_code == 401


def test_me_returns_current_user(client: TestClient, admin_headers: dict) -> None:
    response = client.get("/api/v1/auth/me", headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["full_name"] == "Admin ACME"


def test_me_without_token_returns_401(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_with_invalid_token_returns_401(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer faux.jeton.ici"})

    assert response.status_code == 401


def test_register_rejects_weak_or_invalid_input(client: TestClient) -> None:
    """Validation Pydantic : mot de passe trop court et email invalide → 422."""
    short_password = client.post(
        "/api/v1/auth/register",
        json={**REGISTER_PAYLOAD, "password": "court"},
    )
    bad_email = client.post(
        "/api/v1/auth/register",
        json={**REGISTER_PAYLOAD, "email": "pas-un-email"},
    )

    assert short_password.status_code == 422
    assert bad_email.status_code == 422
