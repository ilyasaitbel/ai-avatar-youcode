"""Extraction de texte depuis les documents importés.

Formats supportés : PDF, DOCX, TXT, MD.

Chaque extracteur renvoie une liste de `Page` : le texte et le numéro de page
(quand la notion de page existe). On conserve ce numéro pour pouvoir afficher
une source précise du type « contrat.pdf, page 3 ».
"""

import logging
import re
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger(__name__)

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}


class ExtractionError(Exception):
    """Erreur lisible renvoyée à l'utilisateur si le fichier est illisible."""


@dataclass
class Page:
    """Bloc de texte extrait, rattaché à un numéro de page (ou None)."""

    text: str
    page: int | None = None


def clean_text(text: str) -> str:
    """Nettoie le texte : espaces multiples, sauts de ligne, caractères de contrôle.

    Objectif : des chunks propres, sinon les embeddings sont pollués par du bruit.
    """
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _extract_pdf(path: Path) -> list[Page]:
    from pypdf import PdfReader

    reader = PdfReader(str(path))
    pages: list[Page] = []
    for index, page in enumerate(reader.pages, start=1):
        text = clean_text(page.extract_text() or "")
        if text:
            pages.append(Page(text=text, page=index))
    return pages


def _extract_docx(path: Path) -> list[Page]:
    import docx

    document = docx.Document(str(path))
    blocks = [paragraph.text for paragraph in document.paragraphs]

    # Les tableaux contiennent souvent l'information utile (prix, horaires).
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                blocks.append(" | ".join(cells))

    text = clean_text("\n".join(blocks))
    return [Page(text=text, page=None)] if text else []


def _extract_text_file(path: Path) -> list[Page]:
    # On essaie UTF-8 puis un encodage de repli (fichiers Windows anciens).
    for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            text = path.read_text(encoding=encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise ExtractionError("Impossible de lire le fichier : encodage non reconnu.")

    text = clean_text(text)
    return [Page(text=text, page=None)] if text else []


def extract_pages(path: Path) -> list[Page]:
    """Extrait le texte d'un fichier selon son extension."""
    suffix = path.suffix.lower()

    if suffix not in SUPPORTED_EXTENSIONS:
        raise ExtractionError(
            f"Format non supporté ({suffix}). Formats acceptés : PDF, DOCX, TXT, MD."
        )

    try:
        if suffix == ".pdf":
            pages = _extract_pdf(path)
        elif suffix == ".docx":
            pages = _extract_docx(path)
        else:
            pages = _extract_text_file(path)
    except ExtractionError:
        raise
    except Exception as exc:  # fichier corrompu, protégé par mot de passe…
        logger.warning("Extraction impossible pour %s : %s", path.name, exc)
        raise ExtractionError(f"Lecture impossible : {exc}") from exc

    if not pages:
        raise ExtractionError(
            "Aucun texte exploitable trouvé. Le fichier est peut-être une image scannée "
            "(l'OCR n'est pas encore pris en charge)."
        )

    return pages
