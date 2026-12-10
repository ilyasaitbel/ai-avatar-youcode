"""Schémas Pydantic de l'authentification.

Rôle : définir le contrat d'entrée/sortie de l'API. Une donnée invalide est
rejetée automatiquement avec un code 422 et un message précis, avant même
d'atteindre la base de données.
"""

from pydantic import BaseModel, ConfigDict, Field

# Validation d'email sans dépendance externe : une regex simple suffit ici.
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$"


class RegisterRequest(BaseModel):
    """Inscription : crée l'entreprise si elle n'existe pas encore."""

    email: str = Field(pattern=EMAIL_PATTERN, max_length=255, examples=["admin@acme.com"])
    password: str = Field(min_length=8, max_length=128, examples=["motdepasse123"])
    full_name: str = Field(min_length=2, max_length=120, examples=["Ilyas Ait Bel"])
    company_name: str = Field(min_length=2, max_length=120, examples=["ACME Maroc"])


class LoginRequest(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserRead(BaseModel):
    """Utilisateur renvoyé au client (jamais le mot de passe)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    role: str
    company_id: int


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead
