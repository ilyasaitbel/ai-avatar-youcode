"""Découpage du texte en chunks (morceaux) pour la recherche.

Pourquoi découper ?
Un document entier est trop long pour être envoyé au LLM, et son embedding
serait trop « moyen » pour être précis. On découpe donc en morceaux de taille
raisonnable.

Stratégie retenue (et pourquoi) :
1. On découpe d'abord aux **paragraphes** (ligne vide). Un paragraphe est
   généralement une idée complète — découper au milieu casse le sens.
2. On assemble les paragraphes jusqu'à atteindre la taille cible.
3. Un paragraphe trop long est découpé en phrases.
4. Le chevauchement reprend la **dernière phrase** du morceau précédent (et non
   les N derniers caractères) : le texte reste lisible et commence par une
   phrase entière.
"""

import re
from dataclasses import dataclass

# Fin de phrase : point, point d'interrogation, point d'exclamation,
# point d'interrogation arabe (؟) et saut de ligne.
SENTENCE_END = re.compile(r"(?<=[.!?؟])\s+|\n+")

# Séparateur de paragraphe : une ligne vide (avec espaces éventuels).
PARAGRAPH_SEP = re.compile(r"\n\s*\n")


@dataclass
class Chunk:
    """Un morceau de texte prêt à être indexé."""

    text: str
    page: int | None = None
    index: int = 0


def split_into_sentences(text: str) -> list[str]:
    """Découpe un texte en phrases, en gardant la ponctuation."""
    return [part.strip() for part in SENTENCE_END.split(text) if part and part.strip()]


def _last_sentence(text: str, max_length: int) -> str:
    """Renvoie la dernière phrase d'un texte si elle tient dans `max_length`."""
    sentences = split_into_sentences(text)
    if not sentences:
        return ""
    last = sentences[-1]
    return last if len(last) <= max_length else ""


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 80) -> list[str]:
    """Découpe un texte en morceaux d'environ `chunk_size` caractères."""
    if chunk_size <= 0:
        raise ValueError("chunk_size doit être positif")
    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap doit être positif et inférieur à chunk_size")

    paragraphs = [paragraph.strip() for paragraph in PARAGRAPH_SEP.split(text) if paragraph.strip()]
    if not paragraphs:
        return []

    # 1. On obtient des unités de taille raisonnable.
    units: list[str] = []
    for paragraph in paragraphs:
        if len(paragraph) <= chunk_size:
            units.append(paragraph)
        else:
            units.extend(split_into_sentences(paragraph))

    # 2. On assemble les unités en morceaux.
    chunks: list[str] = []
    current = ""

    for unit in units:
        # Une unité encore trop longue est coupée brutalement : mieux vaut un
        # morceau imparfait qu'une boucle infinie.
        while len(unit) > chunk_size:
            if current:
                chunks.append(current.strip())
                current = ""
            chunks.append(unit[:chunk_size].strip())
            unit = unit[chunk_size:]

        if not current:
            current = unit
        elif len(current) + 1 + len(unit) <= chunk_size:
            current = f"{current} {unit}"
        else:
            chunks.append(current.strip())
            tail = _last_sentence(current, overlap) if overlap else ""
            current = f"{tail} {unit}".strip() if tail else unit

    if current.strip():
        chunks.append(current.strip())

    # 3. On supprime les doublons exacts et les morceaux trop courts (bruit).
    unique: list[str] = []
    for chunk in chunks:
        cleaned = chunk.strip()
        if len(cleaned) >= 30 and cleaned not in unique:
            unique.append(cleaned)

    return unique
