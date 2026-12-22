"""Test setup: an in-memory SQLite database replaces PostgreSQL, so tests need no server.

A test RS256 key pair stands in for the auth service: `make_token` signs access tokens with it,
and `client` is logged in with every permission (use `client.cookies.clear()` to log out).

Customer emails go to a fake SMTP server (`sent_emails` lists them), never a real one.
The background AI runner uses the test database and a fake Flow (no LLM call ever): tests that
care about the pipeline replace `runner.run_ticket_flow` themselves.
"""

from collections.abc import Callable, Generator
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
from pathlib import Path
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (registers every model on Base.metadata)
from app.agents.flow import TicketFlowState
from app.core import auth
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.services import customer_email, runner

# The same keys the auth service puts in a Super Admin token (auth-service/app/core/permissions.py).
ALL_PERMISSIONS = [
    "tickets.view",
    "tickets.create",
    "tickets.edit",
    "tickets.delete",
    "tickets.review",
    "kb.view",
    "kb.create",
    "kb.edit",
    "kb.delete",
    "dashboard.view",
    "users.view",
    "users.create",
    "users.edit",
    "users.delete",
    "roles.view",
    "roles.create",
    "roles.edit",
    "roles.delete",
]

TokenFactory = Callable[..., str]

test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,  # one shared connection, so every session sees the same in-memory DB
)


@event.listens_for(test_engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    # SQLite ignores foreign keys (and ON DELETE CASCADE) unless this is switched on per connection.
    dbapi_connection.execute("PRAGMA foreign_keys=ON")


TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)


def _new_private_key() -> rsa.RSAPrivateKey:
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


def private_pem(key: rsa.RSAPrivateKey) -> bytes:
    return key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )


@pytest.fixture(scope="session")
def signing_key() -> rsa.RSAPrivateKey:
    """Plays the auth service's private key (made once per test run: RSA keys are slow)."""
    return _new_private_key()


@pytest.fixture(scope="session")
def other_key() -> rsa.RSAPrivateKey:
    """A key the ticket service does not trust."""
    return _new_private_key()


@pytest.fixture(scope="session")
def public_key_file(
    tmp_path_factory: pytest.TempPathFactory, signing_key: rsa.RSAPrivateKey
) -> Path:
    path = tmp_path_factory.mktemp("keys") / "jwt_public.pem"
    path.write_bytes(
        signing_key.public_key().public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
    )
    return path


@pytest.fixture(autouse=True)
def _use_test_public_key(
    monkeypatch: pytest.MonkeyPatch, public_key_file: Path
) -> Generator[None, None, None]:
    monkeypatch.setattr(settings, "jwt_public_key_path", str(public_key_file))
    auth._public_key.cache_clear()  # forget a key read by an earlier test
    yield
    auth._public_key.cache_clear()


def _flow_not_configured(*args: Any, **kwargs: Any) -> TicketFlowState:
    """Default fake Flow: ends every run as failed, like a missing LLM key would."""
    return TicketFlowState(error="No LLM in tests")


@pytest.fixture(autouse=True)
def _runner_uses_test_db(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(runner, "SessionLocal", TestSessionLocal)
    monkeypatch.setattr(runner, "run_ticket_flow", _flow_not_configured)


class FakeSmtp:
    """Stands in for the SMTP server: keeps every sent message in `sent`."""

    sent: list[EmailMessage] = []

    def __enter__(self) -> "FakeSmtp":
        return self

    def __exit__(self, *args: object) -> None:
        return None

    def login(self, user: str, password: str) -> None:
        return None

    def send_message(self, message: EmailMessage) -> None:
        FakeSmtp.sent.append(message)


@pytest.fixture(autouse=True)
def sent_emails(monkeypatch: pytest.MonkeyPatch) -> list[EmailMessage]:
    """No test ever talks to a real SMTP server; tests read the emails from this list."""
    FakeSmtp.sent = []
    monkeypatch.setattr(customer_email, "_connect", FakeSmtp)
    return FakeSmtp.sent


@pytest.fixture
def make_token(signing_key: rsa.RSAPrivateKey) -> TokenFactory:
    """Sign an access token like the auth service does; keyword args change one part of it."""

    def _make(
        permissions: list[str] | None = None,
        *,
        key: rsa.RSAPrivateKey | None = None,
        issuer: str = "support-auth",
        expires_in: timedelta = timedelta(minutes=15),
        extra: dict[str, Any] | None = None,
    ) -> str:
        now = datetime.now(UTC)
        payload: dict[str, Any] = {
            "sub": "1",
            "role": "Tester",
            "permissions": ALL_PERMISSIONS if permissions is None else permissions,
            "iss": issuer,
            "iat": now,
            "exp": now + expires_in,
        }
        payload.update(extra or {})
        return jwt.encode(payload, private_pem(key or signing_key), algorithm="RS256")

    return _make


@pytest.fixture
def db() -> Generator[Session, None, None]:
    Base.metadata.create_all(test_engine)
    session = TestSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(test_engine)


@pytest.fixture
def client(db: Session, make_token: TokenFactory) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as test_client:
        # Logged in with every right, like a Super Admin.
        test_client.cookies.set("access_token", make_token())
        yield test_client
    app.dependency_overrides.clear()
