"""Logique métier de l'authentification.

Règle multi-entreprises retenue (simple et démontrable) :
- la première personne qui s'inscrit avec le nom d'une entreprise devient
  **administrateur** de cette entreprise et crée le compte ;
- les suivantes qui saisissent le même nom rejoignent l'entreprise avec le
  rôle **user**.

En production on ajouterait une invitation par email ; ici, cela suffit à
démontrer l'isolation des données.
"""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.entities import Company, User
from app.schemas.auth import RegisterRequest


def get_user_by_email(db: Session, email: str) -> User | None:
    """Recherche un utilisateur par email (insensible à la casse)."""
    return db.scalar(select(User).where(User.email == email.lower().strip()))


def register_user(db: Session, data: RegisterRequest) -> User:
    """Crée l'utilisateur (et son entreprise si nécessaire)."""
    if get_user_by_email(db, data.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Un compte existe déjà avec cet email.",
        )

    company_name = data.company_name.strip()
    company = db.scalar(select(Company).where(Company.name == company_name))

    if company is None:
        # Nouvelle entreprise → le créateur en devient administrateur.
        company = Company(name=company_name)
        db.add(company)
        db.flush()  # récupère l'id sans committer
        role = "admin"
    else:
        role = "user"

    user = User(
        email=data.email.lower().strip(),
        full_name=data.full_name.strip(),
        hashed_password=hash_password(data.password),
        role=role,
        company_id=company.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Vérifie les identifiants. Message volontairement identique dans les deux
    cas d'échec (email inconnu / mot de passe faux) pour ne pas révéler quels
    emails existent."""
    user = get_user_by_email(db, email)
    if user is None or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Compte désactivé.")
    return user
