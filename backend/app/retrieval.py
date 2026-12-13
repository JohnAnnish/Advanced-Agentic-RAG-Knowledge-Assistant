import re
from collections import defaultdict
from rank_bm25 import BM25Okapi
from pydantic import BaseModel, Field
from langchain_community.vectorstores import FAISS

from .config import settings


def tokenize(text: str):
    return re.findall(r"[a-z0-9]+", text.lower())


def reciprocal_rank_fusion(lists, k=60):
    scores = defaultdict(float)
    documents = {}
    for items in lists:
        for position, doc in enumerate(items, 1):
            identifier = doc.metadata["chunk_id"]
            scores[identifier] += 1.0 / (k + position)
            documents[identifier] = doc
    return [documents[i] for i in sorted(scores, key=scores.get, reverse=True)]


class RerankSelection(BaseModel):
    # Gemini chooses a relevance ordering; no local neural network download.
    indices: list[int] = Field(description="Indices of the most relevant context passages, ordered by relevance")


class HybridRetriever:
    def __init__(self, documents, embeddings, llm):
        if not documents:
            raise ValueError("No document content found")
        self.documents = documents
        self.vectorstore = FAISS.from_documents(documents, embeddings)
        self.bm25 = BM25Okapi([tokenize(doc.page_content) for doc in documents])
        self.llm = llm

    def search(self, question, top_k=8):
        # One vector query also obtains diverse semantic candidates via native MMR.
        vector_docs = self.vectorstore.max_marginal_relevance_search(
            question, k=min(8, len(self.documents)),
            fetch_k=min(16, len(self.documents)), lambda_mult=0.6,
        )
        scores = self.bm25.get_scores(tokenize(question))
        lexical_order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
        bm25_docs = [self.documents[i] for i in lexical_order[:12] if scores[i] > 0]
        return reciprocal_rank_fusion([vector_docs, bm25_docs])[:top_k]

    def rerank(self, question, candidates):
        if not candidates:
            return []
        numbered = "\n\n".join(
            f"[{i}] {doc.page_content[:700]}" for i, doc in enumerate(candidates)
        )
        prompt = (
            "You are a relevance reranker. Rank passages by how directly they answer "
            "the question. Return the indices in descending relevance order. "
            "Only use listed indices, never invent passages.\n"
            f"Question: {question}\nPassages:\n{numbered}"
        )
        result = self.llm.with_structured_output(RerankSelection).invoke(prompt)
        seen, ordered = set(), []
        for i in result.indices:
            if isinstance(i, int) and 0 <= i < len(candidates) and i not in seen:
                seen.add(i)
                ordered.append(candidates[i])
        # Valid candidates not selected are not invented; keep deterministic order.
        ordered.extend(candidates[i] for i in range(len(candidates)) if i not in seen)
        return ordered[:settings.final_k]
