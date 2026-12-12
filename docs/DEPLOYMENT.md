# Deployment

## Static frontend

Publish only [frontend/](../frontend/). Keep its JavaScript and CSS next to `index.html` so that relative links also work under a GitHub Pages project path.

- **GitHub Pages** — Select GitHub Actions as the Pages source. The [workflow](../.github/workflows/pages.yml) publishes `frontend/` when changes to that folder or the workflow reach `main`.
- **Vercel** — Keep the repository root as the project root. [vercel.json](../vercel.json) sets the output directory to `frontend`. Clear any dashboard override pointing to the old `docs` folder.

The demo works independently. To use an HTTPS API, enter its URL in **Backend API** or append `?api=https://your-api.example.com` to the frontend URL.

## FastAPI backend

Use [backend/](../backend/) as the Docker build context. From the repository root, build with `docker build -t agentic-rag ./backend`. The [Render blueprint](../render.yaml) uses the same context and [Dockerfile](../backend/Dockerfile).

Provide `OPENAI_API_KEY` and `DATABASE_URL` as runtime environment variables. The latter is required by the settings model even though the index currently lives in FAISS. The image includes PDFs from `backend/data/documents/`. Check which files are in that folder before building. Local Compose mounts the folder directly.

Verify `GET /health`, then call `POST /ingest` before `POST /ask`. The first ingestion downloads the reranking model. Use a single API process while the index is in memory. Each restart requires ingestion again.

The API currently accepts unauthenticated requests. Restrict access before exposing endpoints that can use your OpenAI account or return private document content.
