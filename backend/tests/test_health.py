"""Tests de l'endpoint de santé et de la configuration de l'API.

Ces tests sont exécutés réellement avec `pytest` : ils appellent l'application
en mémoire via `TestClient` (qui passe par le vrai routeur, les vrais
middlewares et la vraie sérialisation JSON).
"""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app


@pytest.fixture()
def client() -> TestClient:
    """Client HTTP de test branché sur une application neuve."""
    return TestClient(create_app())


def test_health_returns_200_and_status_ok(client: TestClient) -> None:
    """Le health check doit répondre 200 avec status = ok."""
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"


def test_health_returns_real_version_and_environment(client: TestClient) -> None:
    """La version et l'environnement renvoyés sont ceux de la configuration."""
    settings = get_settings()
    body = client.get("/api/v1/health").json()

    assert body["app"] == settings.app_name
    assert body["version"] == settings.app_version
    assert body["environment"] == settings.environment
    # La version de Python doit être une vraie chaîne "3.x.y"
    assert body["python_version"].startswith("3.")


def test_health_timestamp_is_valid_iso8601(client: TestClient) -> None:
    """Le timestamp doit être une date ISO 8601 parsable (pas une chaîne inventée)."""
    body = client.get("/api/v1/health").json()

    parsed = datetime.fromisoformat(body["timestamp"])
    assert parsed.tzinfo is not None  # la timezone doit être présente (UTC)


def test_health_uptime_is_a_number(client: TestClient) -> None:
    """L'uptime est calculé, donc numérique et positif ou nul."""
    body = client.get("/api/v1/health").json()

    assert isinstance(body["uptime_seconds"], (int, float))
    assert body["uptime_seconds"] >= 0


def test_root_endpoint_points_to_docs_and_health(client: TestClient) -> None:
    """La racine indique où trouver la documentation et le health check."""
    response = client.get("/")

    assert response.status_code == 200
    body = response.json()
    assert body["documentation"] == "/docs"
    assert body["health"] == "/api/v1/health"


def test_openapi_schema_is_generated(client: TestClient) -> None:
    """La documentation OpenAPI (Swagger) doit être générée sans erreur."""
    response = client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == get_settings().app_name
    assert "/api/v1/health" in schema["paths"]


def test_unknown_route_returns_404(client: TestClient) -> None:
    """Une route inconnue renvoie bien 404 (pas 500)."""
    assert client.get("/api/v1/inexistant").status_code == 404


def test_cors_allows_frontend_origin(client: TestClient) -> None:
    """Le middleware CORS autorise l'origine du frontend Vite."""
    settings = get_settings()
    origin = settings.cors_origins_list[0]

    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_cors_origins_are_parsed_cleanly() -> None:
    """La chaîne CORS est découpée et nettoyée correctement."""
    settings = Settings(cors_origins="http://localhost:5173, https://exemple.com ,")

    assert settings.cors_origins_list == ["http://localhost:5173", "https://exemple.com"]


def test_is_production_flag() -> None:
    """Le drapeau de production réagit à la valeur de ENVIRONMENT."""
    assert Settings(environment="production").is_production is True
    assert Settings(environment="development").is_production is False
