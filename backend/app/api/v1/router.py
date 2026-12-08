"""Routeur principal de l'API v1.

Rôle
----
Regrouper tous les routeurs métier sous un seul objet, monté une seule fois
dans `app/main.py` avec le préfixe `/api/v1`.

Chaque nouvelle fonctionnalité (auth, chat, documents, ml, speech…) ajoutera
une ligne ici. C'est le point d'entrée unique de l'API : facile à lire et à
faire évoluer.
"""

from fastapi import APIRouter

from app.api.v1 import health

api_router = APIRouter()

# --- Système ---
api_router.include_router(health.router)

# --- À venir ---
# Phase 04 : api_router.include_router(auth.router, prefix="/auth")
# Phase 09 : api_router.include_router(documents.router, prefix="/documents")
# Phase 10 : api_router.include_router(chat.router, prefix="/chat")
