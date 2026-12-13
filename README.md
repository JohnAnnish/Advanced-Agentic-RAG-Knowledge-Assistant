# Advanced Agentic RAG Knowledge Assistant

**Real Gemini-powered RAG — no browser simulation.** The existing GitHub Pages design is retained. The frontend calls FastAPI on Render, and the backend reads eight real PDF files under `backend/data/documents/`.

## Live Demo

[Launch the Advanced Agentic RAG Knowledge Assistant](https://johnannish.github.io/Advanced-Agentic-RAG-Knowledge-Assistant/)

The free backend may take longer to respond after inactivity.

## Architecture

```mermaid
flowchart TD
    UI[GitHub Pages frontend] -->|POST /ask| API[Render Free FastAPI]
    API --> IDX{Index available?}
    IDX -->|No, or after restart| PDF[Load eight PDFs and Gemini embeddings]
    PDF --> FAISS[FAISS vector index in memory]
    PDF --> BM25[BM25 keyword index in memory]
    IDX -->|Yes| SEARCH
    FAISS --> SEARCH[LangGraph retrieve]
    BM25 --> SEARCH
    SEARCH --> MMR[FAISS MMR semantic candidates]
    MMR --> RRF[RRF fuses MMR vector and BM25 candidates]
    RRF --> RR[Gemini AI reranker]
    RR --> G{Gemini relevance grader}
    G -->|Insufficient, retry available| REWRITE[Gemini query rewrite]
    REWRITE --> SEARCH
    G -->|Sufficient| GEN[Gemini grounded answer]
    GEN --> CITES[Verified retrieved-source IDs and PDF links]
    CITES --> UI
```

The LLM does the reranking, grading, optional rewriting and generation. BM25/RRF/FAISS are retrieval algorithms, **not simulated AI**. Retrieval traces contain only actions actually performed by the backend.

## Models and cost

- Generation / grading / reranking / rewrite: `gemini-3.8-flash` (Google Gemini Developer API free tier, subject to model availability and your account's quotas).
- Embeddings: `models/gemini-embedding-001` (Google Developer API free tier).
- No OpenAI, Redis, PostgreSQL, hosted vector DB, paid inference, or downloaded local neural reranker.
- Render Free web service (512 MB) can **sleep after 15 minutes**. The next request wakes it, which can delay the first response. This is **not an always-awake backend**.
- A public ₹0 demo depends on remaining within Google/Render/GitHub Pages free quotas. It has no uptime guarantee. **Do not add billing to the Gemini API project** if you want a strict zero-charge setup.

Official references: https://ai.google.dev/gemini-api/docs/pricing , https://ai.google.dev/gemini-api/docs/rate-limits , https://render.com/docs/free

## Local run

1. Copy `backend/.env.example` to `backend/.env`, configure `GEMINI_API_KEY`.
2. Run `docker compose up --build` from the repository root.
3. Open `http://localhost:8000/health` and `http://localhost:8000/docs`.
4. Serve frontend: `python -m http.server 5500 --directory frontend`.
5. In Backend API settings, connect to `http://localhost:8000`. Ask a question — it indexes PDFs automatically on the first request.

Indexing and answer generation require real Gemini API connectivity and quota. No text is hardcoded as an answer. `POST /ingest` is restricted by `INGEST_ADMIN_TOKEN`; public users do not need to invoke it.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Deploy Render first. Copy its **actual** URL into [frontend/config.js](frontend/config.js) and push that frontend configuration. GitHub Pages then uses the live backend automatically for all users.

### Endpoints

- `GET /health` — availability, configuration, index status and PDF count.
- `GET /documents` — list source PDFs.
- `GET /documents/{filename}` — view a real PDF.
- `POST /ask` — `{"question":"..." }` returning `answer`, `sources`, `attempts`, and real `trace`.
- `POST /ingest` — administrator-only reindex check, header `X-Ingest-Token` if configured.

## Testing

`cd backend && python -m pytest -q`

The tests check health, PDF ingestion, retrieval ranking and error validation without making fake Gemini calls. They **do not prove model answer correctness**.

For an actual public end-to-end test, after deployment and key setup:

`python scripts/e2e_check.py https://YOUR-ACTUAL-RENDER-HOST.onrender.com`

This runs eight previously untested questions against the **real backend**, asserts returned citation provenance, and requests linked source PDFs. If model quota is exhausted, the script reports failures; it does not fabricate success. No live-Gemini tests are claimed without an actual API key.

## Security and limitations

- Set `GEMINI_API_KEY` only in Render environment variables / local `.env`; never in browser code, `config.js`, or Git.
- Free-tier in-memory rate limiting protects the Gemini quota against basic traffic, but is not distributed DDoS protection.
- FAISS/BM25 indexes live in memory and are rebuilt on first request after service restarts. PDFs are packaged in the Docker image. Rebuild/redeploy to add PDFs.
- Users are not allowed to upload their own private PDFs to the public demo.
- Gemini API free-tier data can be used by the provider to improve products; use **synthetic or public** documents only.
- The eight Northstar policy PDFs are **synthetic demonstrations**, not actual company policies. Accuracy and performance are not asserted without measurements.
