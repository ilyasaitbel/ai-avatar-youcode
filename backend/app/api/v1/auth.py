"""Routes d'authentification.

Contrat :
- POST /auth/register → crée le compte et renvoie directement un jeton ;
- POST /auth/login    → vérifie les identifiants et renvoie un jeton ;
- GET  /auth/me       → renvoie l'utilisateur du jeton (route protégée).
"""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.security import create_access_token
from app.database.session import get_db
from app.models.entities import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserRead
from app.services.auth_service import authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["authentification"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Créer un compte",
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Inscrit l'utilisateur. Le premier compte d'une entreprise devient admin."""
    user = register_user(db, payload)
    return TokenResponse(
        access_token=create_access_token(user.id),
        user=UserRead.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse, summary="Se connecter")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Vérifie les identifiants et délivre un jeton JWT."""
    user = authenticate_user(db, payload.email, payload.password)
    return TokenResponse(
        access_token=create_access_token(user.id),
        user=UserRead.model_validate(user),
    )


@router.get("/me", response_model=UserRead, summary="Profil courant")
def me(current_user: User = Depends(get_current_user)) -> User:
    """Renvoie l'utilisateur identifié par le jeton fourni."""
    return current_user
