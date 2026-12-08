"""Routes de santé (health check).

Rôle
----
Permettre au frontend, à Docker et (plus tard) à Prometheus de vérifier que
l'API est vivante, et d'afficher des informations réelles sur l'instance.

Toutes les valeurs renvoyées sont **calculées** : aucune n'est codée en dur.
Un health check qui renvoie toujours "ok" ne sert à rien.
"""

import platform
import time
from datetime import datetime, timezone

from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(tags=["système"])

# Instant de démarrage du processus, utilisé pour calculer l'uptime.
# `time.monotonic()` est insensible aux changements d'heure système,
# contrairement à `time.time()`.
_STARTED_AT = time.monotonic()


@router.get(
    "/health",
    summary="État de l'API",
    description="Retourne l'état de l'API et des informations sur l'instance en cours.",
)
def health() -> dict:
    """Retourne l'état réel de l'API."""
    settings = get_settings()

    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "python_version": platform.python_version(),
        "uptime_seconds": round(time.monotonic() - _STARTED_AT, 2),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
