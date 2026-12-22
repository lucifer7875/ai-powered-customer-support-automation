"""Application settings, read from environment variables and the .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Support Automation API"
    environment: str = "local"
    debug: bool = False
    log_level: str = "INFO"

    # All business endpoints are served under this prefix, e.g. /api/tickets
    api_prefix: str = "/api"

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/support_automation"

    # Comma separated, e.g. "http://localhost:5173,http://127.0.0.1:5173"
    cors_origins: str = "http://localhost:5173"

    # Public key of the auth service (RS256). Tokens are checked here, with no call per request.
    # Local default: the key the auth service creates next door; Docker: the shared jwt_keys volume.
    jwt_public_key_path: str = "../auth-service/secrets/jwt_public.pem"
    # Must match JWT_ISSUER of the auth service.
    jwt_issuer: str = "support-auth"

    # ---------- Embeddings (Voyage AI, knowledge base search) ----------
    voyage_api_key: str = ""
    embedding_model: str = "voyage-3.5-lite"
    voyage_api_url: str = "https://api.voyageai.com/v1/embeddings"
    embedding_timeout_seconds: float = 20.0
    embedding_max_retries: int = 2  # retries after a 429 (rate limit) only

    # ---------- LLM for the agents (CrewAI) ----------
    # "<provider>/<model>": gemini/..., deepseek/..., openrouter/<vendor>/<model>.
    llm_model: str = "gemini/gemini-3.5-flash"
    # Key of that provider (Gemini, DeepSeek or OpenRouter).
    llm_api_key: str = ""
    # Optional: another OpenAI-compatible endpoint. Empty = the provider's default URL.
    llm_base_url: str = ""
    # Low temperature: the same ticket should get the same classification.
    llm_temperature: float = 0.1
    llm_timeout_seconds: float = 60.0
    # Retries of one agent step after a timeout, rate limit (429) or server error (5xx), with
    # exponential backoff (BE-014). Done by the Flow, because CrewAI's Gemini client has none.
    llm_max_retries: int = 2
    llm_retry_base_seconds: float = 2.0

    # ---------- Pipeline rules ----------
    # Escalate to a human when the classifier is less sure than this (0-1).
    confidence_threshold: float = 0.6
    # Articles the KB search returns.
    kb_top_k: int = 3
    # A whole AI run (all agents, all retries) longer than this ends as FAILED "Timed out".
    run_timeout_seconds: float = 120.0

    # ---------- Requests ----------
    # Larger bodies get 413 before they are read (the biggest valid body, a KB article, is ~10 KB).
    max_request_body_bytes: int = 1_000_000

    # ---------- Customer emails (ticket received, approved reply, resolved) ----------
    # Same SMTP keys as the auth service. Locally Mailpit (port 1025) catches every email.
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_use_ssl: bool = False  # port 465 (Gmail)
    smtp_use_tls: bool = False  # port 587 (STARTTLS)
    smtp_from: str = "SupportDesk <no-reply@supportdesk.local>"
    email_brand_name: str = "SupportDesk"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
