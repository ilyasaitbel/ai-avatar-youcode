"""Calcul des embeddings (vecteurs représentant le sens d'un texte).

Deux implémentations derrière une même interface :

1. `SentenceTransformerEmbedder` — modèle multilingue (`paraphrase-multilingual-
   MiniLM-L12-v2`, 384 dimensions). C'est la **vraie** recherche sémantique :
   « prix » et « tarif » sont proches dans l'espace vectoriel.
   Coût : ~470 Mo de modèle, chargé une seule fois.

2. `HashingEmbedder` — repli sans téléchargement : hachage de n-grammes de
   caractères. Ce n'est pas sémantique mais lexical (robuste aux fautes de
   frappe et aux langues sans espaces). Il permet au projet de fonctionner
   hors-ligne et aux tests de tourner en millisecondes.

Le choix se fait par `EMBEDDING_BACKEND` = "auto" | "sentence-transformers" |
"hashing". En "auto", on utilise le modèle s'il est installé, sinon le hachage.
"""

import logging
from functools import lru_cache
from typing import Protocol

import numpy as np

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Nom du modèle multilingue (FR / EN / AR).
MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
HASHING_DIMENSIONS = 512


class Embedder(Protocol):
    """Interface commune : tout embedder sait transformer des textes en vecteurs."""

    name: str
    dimensions: int

    def encode(self, texts: list[str]) -> list[list[float]]: ...


class HashingEmbedder:
    """Repli lexical : hachage de n-grammes de caractères, sans modèle.

    Avantages : instantané, aucune dépendance lourde, fonctionne en FR/EN/AR.
    Limite : ne comprend pas les synonymes. À réserver au développement et aux
    tests, ou au fonctionnement hors-ligne.
    """

    name = "hashing-char-ngram"
    dimensions = HASHING_DIMENSIONS

    def __init__(self) -> None:
        from sklearn.feature_extraction.text import HashingVectorizer

        self._vectorizer = HashingVectorizer(
            n_features=HASHING_DIMENSIONS,
            analyzer="char_wb",
            ngram_range=(3, 5),
            alternate_sign=False,
            norm="l2",
            lowercase=True,
        )

    def encode(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        matrix = self._vectorizer.transform(texts)
        return matrix.toarray().astype(np.float32).tolist()


class SentenceTransformerEmbedder:
    """Recherche sémantique multilingue (FR / EN / AR)."""

    name = MODEL_NAME
    dimensions = 384

    def __init__(self) -> None:
        from sentence_transformers import SentenceTransformer

        # Le modèle est téléchargé au premier usage puis mis en cache local.
        self._model = SentenceTransformer(MODEL_NAME)

    def encode(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors = self._model.encode(
            texts,
            normalize_embeddings=True,  # indispensable pour la similarité cosinus
            show_progress_bar=False,
            convert_to_numpy=True,
        )
        return np.asarray(vectors, dtype=np.float32).tolist()


@lru_cache
def get_embedder() -> Embedder:
    """Renvoie l'embedder configuré (instance unique, chargé une seule fois)."""
    backend = get_settings().embedding_backend.strip().lower()

    if backend in {"hashing", "lexical"}:
        logger.info("Embeddings : hachage lexical (mode forcé)")
        return HashingEmbedder()

    try:
        embedder = SentenceTransformerEmbedder()
        logger.info("Embeddings : %s", MODEL_NAME)
        return embedder
    except Exception as exc:  # paquet absent, pas de réseau, disque plein…
        if backend == "sentence-transformers":
            raise
        logger.warning("Modèle d'embeddings indisponible (%s) → repli lexical.", exc)
        return HashingEmbedder()


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Similarité cosinus entre deux vecteurs (1 = identiques, 0 = orthogonaux)."""
    va, vb = np.asarray(a, dtype=np.float32), np.asarray(b, dtype=np.float32)
    denominator = float(np.linalg.norm(va) * np.linalg.norm(vb))
    if denominator == 0:
        return 0.0
    return float(np.dot(va, vb) / denominator)
