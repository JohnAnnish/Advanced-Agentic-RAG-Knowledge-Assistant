from fastapi.testclient import TestClient
from app.main import app


def test_health_and_catalog():
    with TestClient(app) as client:
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"
        docs = client.get("/documents")
        assert docs.status_code == 200
        assert len(docs.json()["documents"]) == 8


def test_invalid_question_rejected():
    with TestClient(app) as client:
        assert client.post("/ask", json={"question": "x"}).status_code == 422


def test_ingestion_is_admin_only():
    with TestClient(app) as client:
        assert client.post("/ingest").status_code == 403
