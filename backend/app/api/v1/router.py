"""Routeur principal de l'API v1.

Rôle : regrouper tous les routeurs métier sous un seul objet, monté une seule
fois dans `app/main.py` avec le préfixe `/api/v1`.

Chaque nouvelle fonctionnalité ajoute une ligne ici : c'est le point d'entrée
unique de l'API, facile à lire et à faire évoluer.
"""

from fastapi import APIRouter

from app.api.v1 import admin, auth, chat, documents, health, speech

api_router = APIRouter()

# --- Système ---
api_router.include_router(health.router)

# --- Métier ---
api_router.include_router(auth.router)
api_router.include_router(documents.router)
api_router.include_router(chat.router)
api_router.include_router(chat.conversations_router)
api_router.include_router(admin.router)
api_router.include_router(speech.router)
