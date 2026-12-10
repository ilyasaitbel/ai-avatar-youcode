"""Configuration commune des tests.

Points importants :

1. **Les variables d'environnement sont définies AVANT tout import de
   l'application.** Le moteur de base de données et le dossier ChromaDB sont
   créés au moment de l'import : les modifier après n'aurait aucun effet.

2. **Base de données de test isolée** : un fichier SQLite dans un dossier
   temporaire, recréé avant chaque test. On ne touche jamais aux vraies
   données de développement.

3. **Embeddings par hachage** : déterministes et instantanés, donc les tests
   ne téléchargent pas de modèle et restent rapides (< 2 s au total).
"""

import os
import tempfile

_TMP_DIR = tempfile.mkdtemp(prefix="ai-avatar-tests-")

os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DIR}/test.db"
os.environ["CHROMA_DIR"] = f"{_TMP_DIR}/chroma"
os.environ["UPLOAD_DIR"] = f"{_TMP_DIR}/uploads"
os.environ["EMBEDDING_BACKEND"] = "hashing"
os.environ["LLM_API_KEY"] = ""
os.environ["RETRIEVAL_MIN_SCORE"] = "0.0"
os.environ["LOG_LEVEL"] = "WARNING"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from ai.rag.vectorstore import get_vector_store  # noqa: E402
from app.database.session import Base, engine  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_state():
    """Repart d'une base vide et d'un index vide avant chaque test."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    get_vector_store().reset()
    yield


@pytest.fixture()
def client() -> TestClient:
    """Client HTTP branché sur une application neuve."""
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture()
def admin_headers(client: TestClient) -> dict[str, str]:
    """Crée une entreprise + un administrateur et renvoie ses en-têtes."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "admin@acme.com",
            "password": "motdepasse123",
            "full_name": "Admin ACME",
            "company_name": "ACME",
        },
    )
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def user_headers(client: TestClient, admin_headers: dict[str, str]) -> dict[str, str]:
    """Second utilisateur de la même entreprise (rôle user)."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "salarie@acme.com",
            "password": "motdepasse123",
            "full_name": "Salarié ACME",
            "company_name": "ACME",
        },
    )
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
