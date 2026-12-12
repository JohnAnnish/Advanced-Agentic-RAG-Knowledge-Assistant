from pathlib import Path

from app.ingestion import load_documents


def test_sample_documents_load_outside_backend(tmp_path, monkeypatch):
    documents = Path(__file__).resolve().parents[1] / "data" / "documents"
    expected = {pdf.name for pdf in documents.glob("*.pdf")}
    assert expected

    monkeypatch.chdir(tmp_path)
    chunks = load_documents()

    assert {chunk.metadata["source"] for chunk in chunks} == expected
    assert all("page" in chunk.metadata for chunk in chunks)
