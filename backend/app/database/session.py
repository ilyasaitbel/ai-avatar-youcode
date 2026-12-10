"""Connexion à la base de données et session SQLAlchemy.

Rôle
----
- Créer le moteur (engine) une seule fois.
- Fournir une session par requête HTTP (`get_db`).
- Créer les tables au démarrage pour le développement.

Choix assumé : SQLite par défaut pour que le projet démarre sans Docker.
PostgreSQL est supporté en changeant simplement `DATABASE_URL` (voir
`.env.example` et `docker-compose.yml`).
"""

import logging
from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Classe de base de tous les modèles (tables)."""


settings = get_settings()

# `check_same_thread` est spécifique à SQLite : FastAPI peut utiliser la
# session depuis un autre thread que celui qui l'a créée.
_connect_args = {"check_same_thread": False} if settings.is_sqlite else {}

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    echo=False,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """Dépendance FastAPI : ouvre une session, la ferme à la fin de la requête."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Crée les tables manquantes.

    Suffisant en développement. Les migrations versionnées (Alembic) arrivent
    avec la phase d'industrialisation, quand le schéma doit évoluer sans perte
    de données.
    """
    # L'import enregistre les modèles auprès de `Base.metadata`.
    from app.models import entities  # noqa: F401

    # SQLite ne crée pas les dossiers : on s'en assure avant de se connecter.
    if settings.is_sqlite:
        db_file = Path(settings.database_url.replace("sqlite:///", ""))
        db_file.parent.mkdir(parents=True, exist_ok=True)

    Base.metadata.create_all(bind=engine)
    logger.info("Base de données prête : %s", settings.database_url.split("@")[-1])
