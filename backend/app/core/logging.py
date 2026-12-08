"""Configuration des logs de l'application.

Rôle
----
Produire des logs lisibles en console, avec un format unique pour tout le
backend, et un niveau piloté par la variable `LOG_LEVEL`.

Pourquoi centraliser ?
- Sans cela, chaque module invente son propre format et la lecture des logs
  devient impossible pendant le débogage.
- Un seul endroit à modifier pour brancher plus tard un fichier de log ou
  un collecteur (Loki, par exemple).
"""

import logging
import sys

from app.core.config import get_settings

# Format commun à tous les modules :
#   2026-01-15 10:32:07 | INFO     | app.main | Démarrage de l'API
LOG_FORMAT = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


def configure_logging() -> None:
    """Initialise le logger racine. À appeler une seule fois au démarrage."""
    settings = get_settings()

    # `getattr` évite un plantage si LOG_LEVEL contient une valeur inconnue.
    level = getattr(logging, settings.log_level.upper(), logging.INFO)

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter(fmt=LOG_FORMAT, datefmt=DATE_FORMAT))

    root_logger = logging.getLogger()
    root_logger.handlers.clear()  # évite les doublons si appelé deux fois
    root_logger.addHandler(handler)
    root_logger.setLevel(level)

    # Uvicorn installe ses propres handlers : on les aligne sur notre format.
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        uvicorn_logger = logging.getLogger(name)
        uvicorn_logger.handlers.clear()
        uvicorn_logger.propagate = True
