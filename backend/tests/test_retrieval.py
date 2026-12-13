from langchain_core.documents import Document
from app.retrieval import reciprocal_rank_fusion, tokenize


def test_rrf_prefers_repeated_high_ranks():
    a = Document(page_content="A", metadata={"chunk_id": "a"})
    b = Document(page_content="B", metadata={"chunk_id": "b"})
    c = Document(page_content="C", metadata={"chunk_id": "c"})
    result = reciprocal_rank_fusion([[a, b], [c, a]])
    assert result[0].metadata["chunk_id"] == "a"


def test_bm25_tokenization():
    assert tokenize("VMamba-Tiny v2.0") == ["vmamba", "tiny", "v2", "0"]
