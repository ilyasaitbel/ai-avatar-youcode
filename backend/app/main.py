"""Point d'entrée de l'application FastAPI.

Rôle
----
Construire l'application : configuration, logs, CORS, routes, documentation
automatique. Ce fichier ne contient **aucune logique métier** — il assemble.

Lancement en développement :
    uvicorn app.main:app --reload --port 8000
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.logging import configure_logging

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gère le cycle de vie de l'application.

    Le code avant `yield` s'exécute au démarrage, celui après à l'arrêt.
    C'est ici que viendront plus tard : la connexion à PostgreSQL (Phase 03),
    le chargement du modèle ML (Phase 08) et l'ouverture de ChromaDB (Phase 09).
    """
    settings = get_settings()
    configure_logging()
    logger.info("Démarrage de %s v%s (env=%s)", settings.app_name, settings.app_version, settings.environment)

    yield  # l'application tourne pendant ce temps

    logger.info("Arrêt de %s", settings.app_name)


def create_app() -> FastAPI:
    """Fabrique l'application FastAPI.

    Une fonction (plutôt qu'un objet global unique) permet aux tests de créer
    une application neuve et isolée pour chaque scénario.
    """
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "API de l'assistant virtuel AI Avatar : avatar 3D, chat multilingue, "
            "RAG sur documents d'entreprise, agents LangGraph et classification d'intentions."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    # --- CORS ---
    # Autorise le frontend Vite (port 5173) à appeler l'API depuis le navigateur.
    # Sans ce middleware, le navigateur bloque la requête (politique same-origin).
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # --- Routes ---
    app.include_router(api_router, prefix=settings.api_v1_prefix)

    @app.get("/", tags=["système"], summary="Point d'entrée de l'API")
    def root() -> dict:
        """Petite page d'accueil JSON : indique où trouver la doc et le health."""
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "documentation": "/docs",
            "health": f"{settings.api_v1_prefix}/health",
        }

    return app


# Instance utilisée par `uvicorn app.main:app`
app = create_app()
