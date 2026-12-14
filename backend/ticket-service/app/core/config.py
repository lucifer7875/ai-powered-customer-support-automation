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

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
