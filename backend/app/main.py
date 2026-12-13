import logging
import re
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .agent import build_graph
from .config import settings
from .ingestion import DATA_DIR, corpus_fingerprint, list_pdfs, load_documents
from .llm import get_embeddings, get_llm
from .retrieval import HybridRetriever


log = logging.getLogger(__name__)
lock = threading.Lock()
rate_lock = threading.Lock()
rate_windows = defaultdict(deque)
active = {"fingerprint": None, "graph": None, "documents": 0}


def get_index():
    fingerprint = corpus_fingerprint()
    if active["graph"] is not None and active["fingerprint"] == fingerprint:
        return active
    with lock:
        if active["graph"] is not None and active["fingerprint"] == fingerprint:
            return active
        documents = load_documents()
        if not documents:
            raise HTTPException(503, "No indexed PDF documents are available")
        llm = get_llm()
        retriever = HybridRetriever(documents, get_embeddings(), llm)
        graph = build_graph(retriever, llm)
        active.update({"fingerprint": fingerprint, "graph": graph, "documents": len(documents)})
        log.info("Indexed %d chunks from %d PDFs", len(documents), len(list_pdfs()))
        return active


def remote_error(exc):
    message = str(exc).lower()
    if "429" in message or "resource_exhausted" in message or "quota" in message:
        raise HTTPException(429, "Gemini free-tier quota reached; try again later") from exc
    if "timeout" in message or "503" in message or "unavailable" in message:
        raise HTTPException(503, "Gemini service temporarily unavailable; retry later") from exc
    log.exception("Backend AI request failed")
    raise HTTPException(502, "The AI backend could not complete this request") from exc


app = FastAPI(title="Advanced Agentic RAG Knowledge Assistant", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[s.strip() for s in settings.cors_origins.split(",") if s.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Ingest-Token"],
)


@app.middleware("http")
async def limit_requests(request: Request, call_next):
    if request.url.path == "/ask" and request.method == "POST":
        # In-memory per-client limiting works for a single Render worker, not a distributed fleet.
        client = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with rate_lock:
            q = rate_windows[client]
            while q and now - q[0] > 60:
                q.popleft()
            if len(q) >= settings.rate_limit_per_minute:
                from fastapi.responses import JSONResponse
                return JSONResponse(status_code=429, headers={"Retry-After": "60"},
                                    content={"detail": "Demo rate limit reached; retry in a minute"})
            q.append(now)
    return await call_next(request)


class QuestionRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)


@app.get("/health")
def health():
    return {"status": "ok", "model": settings.gemini_model,
            "configured": bool(settings.gemini_api_key),
            "indexed": active["graph"] is not None,
            "documents": len(list_pdfs())}


@app.get("/documents")
def documents():
    return {"documents": [
        {"source": str(p.relative_to(DATA_DIR)).replace("\\", "/"),
         "department": p.parent.name if p.parent != DATA_DIR else "General"}
        for p in list_pdfs()
    ]}


@app.get("/documents/{filename:path}")
def pdf(filename: str):
    path = (DATA_DIR / filename).resolve()
    if path.suffix.lower() != ".pdf" or not path.is_file() or not path.is_relative_to(DATA_DIR.resolve()):
        raise HTTPException(404, "Document not found")
    return FileResponse(path, media_type="application/pdf", filename=path.name)


@app.post("/ingest")
def ingest(x_ingest_token: str = Header(default="")):
    # Public internet cannot repeatedly consume embedding quota.
    if not settings.ingest_admin_token or x_ingest_token != settings.ingest_admin_token:
        raise HTTPException(403, "Index refresh is restricted to the administrator")
    try:
        result = get_index()
        return {"status": "ok", "chunks": result["documents"]}
    except HTTPException:
        raise
    except Exception as exc:
        remote_error(exc)


@app.post("/ask")
def ask(payload: QuestionRequest):
    try:
        store = get_index()  # Automatic on first request and after restart/content changes.
        question = payload.question.strip()
        result = store["graph"].invoke({
            "original_question": question, "search_query": question,
            "documents": [], "sufficient": False, "attempts": 0,
            "rewritten": False, "answer": "", "citations": [], "trace": [],
        }, config={"recursion_limit": 14})
        return {"answer": result["answer"], "sources": result["citations"],
                "trace": result["trace"], "attempts": result["attempts"]}
    except HTTPException:
        raise
    except Exception as exc:
        remote_error(exc)
