import os
from unittest.mock import patch

from fastapi.testclient import TestClient


def test_health():
    with patch.dict(os.environ, OPENAI_API_KEY="test-key", DATABASE_URL="sqlite://"):
        from app.main import app

    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
