# Free-tier Deployment: GitHub Pages + Render Docker + Gemini

## 1. Create a no-charge Gemini Developer API key

1. Open https://aistudio.google.com/api-keys and create an API key in a project **without billing enabled**.
2. Verify that `gemini-3.8-flash` and `gemini-embedding-001` are enabled for your key and region. Free-tier model access and requests-per-minute/day vary by project and may change.
3. Check your project-specific limits at https://aistudio.google.com/rate-limit?timeRange=last-28-days .
4. If the generator is unavailable for your key, select another **officially free-tier eligible** Flash model in the Render `GEMINI_MODEL` setting. Do not silently switch to paid models.
5. Never paste the API key into frontend source code, GitHub issues or screenshots. Use Render secrets only.

## 2. Deploy Docker backend to Render Free

1. Go to https://dashboard.render.com/ , connect GitHub and choose **New > Blueprint** (uses the repository's `render.yaml`), or create a Web Service manually.
2. Repository: `JohnAnnish/Advanced-Agentic-RAG-Knowledge-Assistant`, branch `main`.
3. Service runtime: **Docker**; build context `./backend`; Dockerfile `./backend/Dockerfile`. Instance type: **Free** (512 MB RAM).
4. In Render's Environment panel add `GEMINI_API_KEY` securely. Keep the model and embedding values in `render.yaml` unless your AI Studio entitlement requires a different **free** model.
5. Deploy. Copy the resulting HTTPS Render service URL **shown by Render**; do not guess its hostname.
6. Open `https://ACTUAL-RENDER-URL/health`. It should show `configured:true` and `documents:8`. `indexed:false` before first question is normal.
7. Send a `POST /ask` test from the Render `/docs` page. First request indexes the PDFs using Gemini Embeddings; it can be slow. `/health` then shows `indexed:true` while the service remains up.

**Render Free sleeps after 15 minutes without traffic.** Its next request wakes it and can take around a minute. Free services can restart and may discard in-memory indexes, which will be rebuilt. Never promise always-awake free hosting.

## 3. GitHub Pages frontend

1. Open `frontend/config.js` and change only `window.RAG_API_BASE_URL` to the **verified** Render HTTPS URL. This contains no secret.
2. Commit and push the change. The existing GitHub Pages workflow publishes `frontend/` automatically.
3. In GitHub repository **Settings > Pages**, select the **GitHub Actions** deployment source.
4. Visit the published page. It should automatically connect to the live API; no manual URL entry is required for visitors.
5. Try a question. If the backend is asleep, the UI displays a loading indicator and waits; on failures, it shows the true error, never a browser-generated answer.

## 4. Verify citations and errors

Run `python scripts/e2e_check.py https://ACTUAL-RENDER-URL` to exercise eight new questions, one per PDF. The script reports exact PASS/FAIL and verifies PDF links. This requires available Gemini quota. If exhausted, do not claim a successful live test.

The backend validates input, limits requests per client, restricts forced ingestion to administrators, and uses a strict GitHub Pages CORS allowlist. CORS does not authenticate users; rate limiting is a basic safeguard, not hard budget enforcement. To guarantee no bill, keep the Google API project off paid billing.

## 5. Operations and caveats

- The PDF catalog is bundled in `backend/data/documents/`. Replace only with public or synthetic documents.
- To change PDFs, commit them and redeploy the backend. New instances rebuild FAISS/BM25 automatically when first asked.
- If free quota is reached, the service returns HTTP 429 or 503. It never falls back to fake answers.
- The in-memory indexes and rate limiter are single-process intentionally to fit Render Free. No Redis, PostgreSQL or pgvector container is needed.
- Check Render build logs and AI Studio usage after deployment. Neither deployment success nor model availability for your key can be confirmed merely from a repository commit.
