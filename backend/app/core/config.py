"""Configuration centralisée de l'application.

Rôle
----
Lire toutes les variables d'environnement (fichier `.env`) et les exposer
sous forme d'objet typé et validé.

Pourquoi ne pas lire `os.environ` partout dans le code ?
- Une seule source de vérité.
- Les valeurs sont typées : une erreur de configuration est détectée
  au démarrage, pas trois semaines plus tard en production.
- Facile à tester : on peut instancier `Settings(...)` avec des valeurs
  explicites sans toucher au système.

Attention : aucune valeur secrète n'est écrite en dur ici. Les valeurs par
défaut ne concernent que le développement local non sensible.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Paramètres de l'application, lus depuis `.env` ou l'environnement."""

    # `env_file` accepte plusieurs chemins : le dernier trouvé l'emporte.
    # On regarde `.env` dans backend/ puis à la racine du repository.
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",  # ignore les variables inconnues (ex. PATH, HOME…)
    )

    # --- Identité de l'application ---
    app_name: str = "AI Avatar API"
    app_version: str = "0.1.0"

    # --- Environnement d'exécution ---
    # "development" active les logs détaillés et la doc interactive.
    # "production" les restreint (voir Phase 13).
    environment: str = "development"
    debug: bool = True
    log_level: str = "INFO"

    # --- API ---
    # Toutes les routes sont préfixées : /api/v1/...
    # Cela permet de faire évoluer l'API sans casser les clients existants.
    api_v1_prefix: str = "/api/v1"

    # Origines autorisées par le CORS, séparées par des virgules.
    # Exemple : "http://localhost:5173,https://mon-domaine.com"
    # On stocke une chaîne (et non une liste) car une variable
    # d'environnement est toujours du texte : c'est plus simple et plus
    # prévisible que de demander du JSON dans le fichier .env.
    cors_origins: str = "http://localhost:5173"

    @property
    def cors_origins_list(self) -> list[str]:
        """Transforme la chaîne CORS en liste propre, sans espaces vides."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        """Vrai si l'application tourne en production."""
        return self.environment.strip().lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Retourne l'instance unique des paramètres.

    `lru_cache` évite de relire le fichier `.env` à chaque requête HTTP.
    Dans les tests, on peut vider le cache avec `get_settings.cache_clear()`.
    """
    return Settings()
