# Advanced Agentic RAG Knowledge Assistant

Ask questions about policy PDFs and get answers with filename and page citations. Try the browser demo on its own, or connect it to the FastAPI server for live retrieval and generation.

## Where to make changes

| I want to change… | Open |
| --- | --- |
| The chat page or its styling | [frontend/index.html](frontend/index.html) and [frontend/styles.css](frontend/styles.css) |
| Chat interactions and API calls | [frontend/app.js](frontend/app.js) |
| The browser-only search simulation or its sample text | [frontend/demo.js](frontend/demo.js) and [frontend/corpus.js](frontend/corpus.js) |
| The FastAPI endpoints | [backend/app/main.py](backend/app/main.py) |
| PDF loading and chunking | [backend/app/ingestion.py](backend/app/ingestion.py) and [backend/data/documents/](backend/data/documents/) |
| Search, reranking and the LangGraph workflow | [backend/app/retrieval.py](backend/app/retrieval.py) and [backend/app/agent.py](backend/app/agent.py) |
| Models and settings | [backend/app/llm.py](backend/app/llm.py), [backend/app/config.py](backend/app/config.py) and [backend/.env.example](backend/.env.example) |
| API tests | [backend/tests/](backend/tests/) |
| Hosting and deployment | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

## Run the frontend

From the repository root, start a static server with Python 3.

```sh
python -m http.server 5500 --directory frontend
```

Open [localhost:5500](http://localhost:5500) and click a sample question. The built-in demo searches a snapshot of eight policies in your browser. It needs no API key. Adding PDFs to the backend does not update this snapshot.

## Connect the backend

1. Copy `backend/.env.example` to `backend/.env`. If upgrading from the old layout, move your existing root `.env` and any personal PDFs into `backend/.env` and `backend/data/documents/` respectively.
2. Set `OPENAI_API_KEY` in `backend/.env`. Keep the key out of the frontend. Live ingestion and questions use your OpenAI account and may incur charges.
3. In another terminal at the repository root, start Docker Compose.

   ```sh
   docker compose up --build
   ```

4. Check [API health](http://localhost:8000/health) or open [Swagger UI](http://localhost:8000/docs).
5. In the frontend, open **Backend API**, enter `http://localhost:8000`, click **Connect Live API**, then **Run /ingest**. Wait for indexing to finish before asking a question.

### Test the backend locally

In a Python 3.11 virtual environment, run these commands from the repository root. The health check uses test settings and makes no OpenAI requests.

```sh
cd backend
python -m pip install -r requirements.txt pytest httpx
python -m pytest
```

## How a live question works

`POST /ingest` splits PDFs into chunks, embeds them with OpenAI and builds FAISS and BM25 indexes in memory. Run it again after restarting the API or changing the PDFs.

`POST /ask` accepts a JSON body such as `{"question":"What are the working hours?"}`. LangGraph coordinates the following steps.

```mermaid
flowchart TD
    Q[Question] --> V[FAISS vector search]
    Q --> B[BM25 keyword search]
    V --> F[Reciprocal rank fusion]
    B --> F
    F --> R[Cross-encoder reranking]
    R --> G{LLM relevance check}
    G -->|Sufficient or retry limit reached| A[Answer with citations]
    G -->|Insufficient and retries left| W[Rewrite question]
    W --> V
    W --> B
```

Compose also starts PostgreSQL with pgvector and Redis. The current API uses FAISS for vector search and leaves server-side caching disabled.
