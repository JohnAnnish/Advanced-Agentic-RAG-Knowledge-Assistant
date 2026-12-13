from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Free Gemini Developer API key; never sent to the browser.
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    gemini_embedding_model: str = "models/gemini-embedding-001"
    cors_origins: str = "https://johnannish.github.io,http://localhost:5500,http://127.0.0.1:5500"
    ingest_admin_token: str = ""
    max_attempts: int = 2
    final_k: int = 4
    rate_limit_per_minute: int = 6

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        extra="ignore",
    )


settings = Settings()
