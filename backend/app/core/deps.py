"""Dépendances FastAPI réutilisables (authentification, rôles).

Rôle
----
Extraire l'utilisateur courant depuis le jeton JWT, et vérifier ses droits.

Utilisation dans un routeur :

    @router.get("/documents")
    def list_documents(user: User = Depends(get_current_user)):
        ...

Pour une route réservée aux administrateurs :

    @router.post("/documents")
    def upload(user: User = Depends(require_admin)):
        ...
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.entities import User

# `tokenUrl` sert uniquement à l'affichage dans Swagger (/docs).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

CREDENTIALS_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Jeton d'authentification invalide ou expiré.",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Renvoie l'utilisateur correspondant au jeton, ou lève une erreur 401."""
    if not token:
        raise CREDENTIALS_ERROR

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise CREDENTIALS_ERROR

    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise CREDENTIALS_ERROR

    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Comme `get_current_user`, mais exige le rôle administrateur (403 sinon)."""
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Action réservée aux administrateurs.",
        )
    return user
