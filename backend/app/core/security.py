"""Sécurité : hachage des mots de passe et jetons JWT.

Rôle
----
- Ne jamais stocker un mot de passe en clair : on stocke un **hachage** Argon2.
- Délivrer un jeton JWT signé que le client renvoie à chaque requête protégée.

Argon2 est recommandé par l'OWASP pour les nouveaux projets (plus résistant
que bcrypt face aux attaques par GPU).
"""

from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.core.config import get_settings

# `recommended()` choisit automatiquement les paramètres Argon2 conseillés.
_password_hash = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    """Transforme un mot de passe en hachage irréversible."""
    return _password_hash.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Vérifie un mot de passe contre son hachage (sans le déchiffrer)."""
    try:
        return _password_hash.verify(plain_password, hashed_password)
    except Exception:
        # Hachage corrompu ou format inconnu : on refuse l'accès.
        return False


def create_access_token(subject: str | int, expires_minutes: int | None = None) -> str:
    """Crée un jeton JWT signé.

    `subject` est l'identifiant de l'utilisateur (chaîne, comme exigé par la
    norme JWT pour le champ `sub`).
    """
    settings = get_settings()
    minutes = expires_minutes or settings.access_token_expire_minutes
    now = datetime.now(timezone.utc)

    payload: dict[str, Any] = {
        "sub": str(subject),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any] | None:
    """Décode et vérifie un jeton. Renvoie None si invalide ou expiré."""
    settings = get_settings()
    try:
        return jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        return None
