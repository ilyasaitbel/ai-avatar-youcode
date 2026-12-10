"""Tests unitaires du pipeline RAG (découpage, embeddings, recherche)."""

import pytest

from ai.rag.chunking import chunk_text, split_into_sentences
from ai.rag.embeddings import HashingEmbedder, cosine_similarity
from ai.rag.extractors import ExtractionError, clean_text, extract_pages
from ai.rag.pipeline import index_pages, search
from ai.rag.vectorstore import RetrievedChunk
from ai.rag.extractors import Page


# --- Découpage -------------------------------------------------------------


def test_split_into_sentences_keeps_punctuation() -> None:
    sentences = split_into_sentences("Bonjour. Comment allez-vous ? Très bien !")

    assert sentences == ["Bonjour.", "Comment allez-vous ?", "Très bien !"]


def test_chunk_text_respects_size() -> None:
    text = " ".join(f"Phrase numéro {index} avec du contenu utile." for index in range(60))

    chunks = chunk_text(text, chunk_size=300, overlap=50)

    assert len(chunks) > 1
    # Tolérance : on ne coupe jamais au milieu d'une phrase courte.
    assert all(len(chunk) <= 300 + 120 for chunk in chunks)


def test_chunk_text_overlap_keeps_context() -> None:
    text = " ".join(f"Mot{index} du texte de test." for index in range(40))

    chunks = chunk_text(text, chunk_size=200, overlap=60)

    assert len(chunks) >= 2
    # Le début du 2e morceau reprend la fin du 1er (chevauchement).
    assert chunks[1][:20] in chunks[0] or chunks[0][-60:] in chunks[1]


def test_chunk_text_on_empty_input() -> None:
    assert chunk_text("") == []
    assert chunk_text("   ") == []


def test_chunk_text_rejects_invalid_parameters() -> None:
    with pytest.raises(ValueError):
        chunk_text("du texte", chunk_size=100, overlap=100)


# --- Nettoyage et extraction ----------------------------------------------


def test_clean_text_removes_noise() -> None:
    dirty = "  Beaucoup   d'espaces\t\tet\n\n\n\ndes sauts \x00 de ligne  "

    cleaned = clean_text(dirty)

    assert "  " not in cleaned
    assert "\x00" not in cleaned
    assert "\n\n\n" not in cleaned


def test_extract_text_file(tmp_path) -> None:
    file = tmp_path / "note.txt"
    file.write_text("Contenu de test.", encoding="utf-8")

    pages = extract_pages(file)

    assert len(pages) == 1
    assert pages[0].text == "Contenu de test."


def test_extract_unsupported_format(tmp_path) -> None:
    file = tmp_path / "image.png"
    file.write_bytes(b"\x89PNG")

    with pytest.raises(ExtractionError):
        extract_pages(file)


def test_extract_empty_file_raises(tmp_path) -> None:
    file = tmp_path / "vide.txt"
    file.write_text("   ", encoding="utf-8")

    with pytest.raises(ExtractionError):
        extract_pages(file)


# --- Embeddings ------------------------------------------------------------


def test_hashing_embedder_is_deterministic_and_normalised() -> None:
    embedder = HashingEmbedder()

    first = embedder.encode(["politique de retour"])[0]
    second = embedder.encode(["politique de retour"])[0]

    assert first == second
    assert len(first) == embedder.dimensions
    assert cosine_similarity(first, second) == pytest.approx(1.0, abs=1e-5)


def test_hashing_embedder_is_case_insensitive() -> None:
    embedder = HashingEmbedder()

    upper = embedder.encode(["REMBOURSEMENT"])[0]
    lower = embedder.encode(["remboursement"])[0]

    assert cosine_similarity(upper, lower) > 0.95


def test_cosine_similarity_handles_zero_vector() -> None:
    assert cosine_similarity([0.0, 0.0], [1.0, 1.0]) == 0.0


# --- Indexation et recherche ----------------------------------------------


def test_index_and_search_returns_relevant_chunk() -> None:
    pages = [
        Page(
            text="Les frais de retour sont à la charge du client, sauf produit défectueux.",
            page=1,
        ),
        Page(text="Notre magasin ouvre à 9h00 du lundi au samedi.", page=2),
    ]

    count = index_pages(document_id=1, company_id=1, filename="infos.txt", pages=pages)
    results = search(company_id=1, question="Qui paie les frais de retour ?", top_k=2)

    assert count == 2
    assert results
    assert "frais de retour" in results[0].text
    assert results[0].filename == "infos.txt"
    assert results[0].document_id == 1


def test_search_is_isolated_by_company() -> None:
    """Une entreprise ne remonte jamais les chunks d'une autre."""
    index_pages(
        document_id=1,
        company_id=1,
        filename="secret.txt",
        pages=[Page(text="Information confidentielle de l'entreprise numéro un.", page=1)],
    )

    assert search(company_id=2, question="information confidentielle") == []


def test_delete_document_removes_its_chunks() -> None:
    from ai.rag.pipeline import delete_document

    index_pages(
        document_id=7,
        company_id=1,
        filename="temp.txt",
        pages=[Page(text="Contenu temporaire à supprimer de l'index.", page=1)],
    )
    assert search(company_id=1, question="contenu temporaire")

    delete_document(7)

    assert search(company_id=1, question="contenu temporaire") == []


def test_retrieved_chunk_keeps_page_number() -> None:
    index_pages(
        document_id=2,
        company_id=1,
        filename="contrat.txt",
        pages=[Page(text="Article 4 : la durée du contrat est de vingt-quatre mois.", page=4)],
    )

    results = search(company_id=1, question="durée du contrat")

    assert isinstance(results[0], RetrievedChunk)
    assert results[0].page == 4
