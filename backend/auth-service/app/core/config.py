"""Application settings, read from environment variables and the .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Support Automation Auth API"
    environment: str = "local"
    debug: bool = False
    log_level: str = "INFO"

    # All business endpoints are served under this prefix, e.g. /api/auth/login
    api_prefix: str = "/api"

    # Local default only (Compose Postgres); real values come from DATABASE_URL.
    # pragma: allowlist nextline secret
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5433/auth_db"

    # Comma separated, e.g. "http://localhost:5173,http://127.0.0.1:5173"
    cors_origins: str = "http://localhost:5173"

    # ---------- Tokens ----------
    # RS256 key pair: the private key signs tokens (only this service has it),
    # the public key verifies them.
    jwt_private_key_path: str = "secrets/jwt_private.pem"
    jwt_public_key_path: str = "secrets/jwt_public.pem"
    # Local / Docker convenience: create the key pair on start when it is missing.
    # Set false in production.
    jwt_auto_generate_keys: bool = True
    jwt_issuer: str = "support-auth"
    access_token_minutes: int = 15
    refresh_token_days: int = 7
    reset_token_minutes: int = 30
    # true in production (HTTPS only); false for http://localhost
    cookie_secure: bool = False

    # ---------- First Super Admin (created on start only when none exists) ----------
    superadmin_name: str = "Super Admin"
    superadmin_email: str = ""
    superadmin_password: str = ""

    # ---------- Email (login details, reset links). Locally Mailpit catches everything. ----------
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str = ""
    smtp_password: str = ""
    # SMTP_USE_SSL: TLS from the first byte (port 465, e.g. Gmail).
    # SMTP_USE_TLS: plain connection upgraded with STARTTLS (port 587). Use one, not both.
    smtp_use_ssl: bool = False
    smtp_use_tls: bool = False
    smtp_from: str = "SupportDesk <no-reply@supportdesk.local>"
    # Product name shown in emails (header, subject lines, copyright footer)
    email_brand_name: str = "SupportDesk"
    # Base URL of the web app, used for the login and reset password links in emails
    frontend_url: str = "http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
