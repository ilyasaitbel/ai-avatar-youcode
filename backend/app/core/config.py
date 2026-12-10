"""Configuration centralisée de l'application.

Rôle
----
Lire les variables d'environnement (fichier `.env`) et les exposer sous forme
d'objet typé et validé. Une seule source de vérité pour tout le backend.

Aucune valeur secrète n'est écrite en dur ici : les valeurs par défaut ne
concernent que le développement local.
"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Racine du dossier backend/ (utile pour les chemins par défaut)
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Paramètres de l'application."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # --- Identité ---
    app_name: str = "AI Avatar API"
    app_version: str = "0.2.0"
    environment: str = "development"
    debug: bool = True
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"
    cors_origins: str = "http://localhost:5173"

    # --- Base de données ---
    # Par défaut SQLite : le projet démarre sans Docker.
    # Pour PostgreSQL : postgresql+psycopg://user:pass@localhost:5432/ai_avatar
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'data' / 'app.db').as_posix()}"

    # --- Sécurité / JWT ---
    # En production, SECRET_KEY doit venir du .env (voir .env.example).
    secret_key: str = "dev-secret-change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 8

    # --- Upload de documents ---
    max_upload_mb: int = 20
    upload_dir: str = str(BACKEND_DIR / "data" / "uploads")

    # --- RAG ---
    # 500 caractères : un morceau ≈ une section. C'est ce qui donne les
    # embeddings les plus précis sur des documents type « guide client ».
    chunk_size: int = 500
    chunk_overlap: int = 80
    retrieval_top_k: int = 4
    retrieval_min_score: float = 0.25
    chroma_dir: str = str(BACKEND_DIR / "data" / "chroma")
    # "auto" : sentence-transformers si installé, sinon hachage lexical.
    embedding_backend: str = "auto"

    # --- LLM ---
    # Sans clé API, un fournisseur "extractif" répond à partir des documents.
    llm_base_url: str = "https://api.groq.com/openai/v1"
    llm_model: str = "llama-3.3-70b-versatile"
    llm_api_key: str = ""
    llm_temperature: float = 0.3
    llm_max_tokens: int = 700
    llm_timeout_seconds: float = 30.0

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    """Instance unique des paramètres (le `.env` n'est lu qu'une fois)."""
    return Settings()
