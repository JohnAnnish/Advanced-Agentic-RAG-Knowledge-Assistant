# Backend documents

Put PDFs in the **documents/** folder next to this file. The API reads them on
`POST /ingest` and records the filename and page for citations. Run ingestion
again after changing PDFs or restarting the API.

The eight sample PDFs are tracked. Git ignores additional local files here.
The static demo uses a separate [snapshot](../../frontend/corpus.js) and
does not read new PDFs automatically.
