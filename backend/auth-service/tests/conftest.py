"""Test setup: in-memory SQLite instead of PostgreSQL, a throwaway RS256 key pair, fast argon2."""

import tempfile
from collections.abc import Callable, Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (registers every model on Base.metadata)
from app.core import security
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.role import Role
from app.models.user import User
from app.services.email_templates import EmailContent
from app.services.seed import run_seed

# ---------- Keys and hashing: set once, before any test runs ----------
_KEY_DIR = Path(tempfile.mkdtemp(prefix="auth-test-keys-"))
settings.jwt_private_key_path = str(_KEY_DIR / "jwt_private.pem")
settings.jwt_public_key_path = str(_KEY_DIR / "jwt_public.pem")
settings.jwt_auto_generate_keys = True
security.ensure_key_pair()

# The real argon2 settings take ~90 ms per hash; tests use the cheapest valid ones.
security.password_hasher = PasswordHash(
    (Argon2Hasher(time_cost=1, memory_cost=1024, parallelism=1),)
)

SUPER_EMAIL = "root@example.com"
# Test-only password that passes the policy.
STRONG_PASSWORD = "Str0ng!Pass"  # pragma: allowlist secret
OTHER_PASSWORD = "N3w!Secret"  # pragma: allowlist secret
WRONG_PASSWORD = "Wr0ng!Pass"  # pragma: allowlist secret
# Fails the policy (no uppercase, number or special character).
WEAK_PASSWORD = "password"  # pragma: allowlist secret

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


@pytest.fixture
def db() -> Generator[Session, None, None]:
    Base.metadata.create_all(test_engine)
    session = TestSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(test_engine)


@pytest.fixture(autouse=True)
def sent_emails(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """Catch reset emails instead of talking to SMTP."""
    sent: list[dict[str, str]] = []

    def fake_send(to: str, name: str, link: str) -> None:
        sent.append({"to": to, "name": name, "link": link})

    monkeypatch.setattr("app.api.routes.auth.send_reset_email", fake_send)
    return sent


@pytest.fixture(autouse=True)
def outbox(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """Catch every other email (login details, admin reset, welcome) instead of talking to SMTP."""
    sent: list[dict[str, str]] = []

    def fake_send(to: str, content: EmailContent) -> None:
        sent.append({"to": to, "subject": content.subject, "text": content.text})

    monkeypatch.setattr("app.services.email_service.send_email", fake_send)
    return sent


@pytest.fixture
def client(db: Session) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def seeded(db: Session, monkeypatch: pytest.MonkeyPatch) -> Session:
    """Permissions, roles and the first Super Admin (root@example.com)."""
    monkeypatch.setattr(settings, "superadmin_email", SUPER_EMAIL)
    monkeypatch.setattr(settings, "superadmin_password", STRONG_PASSWORD)
    run_seed(db)
    return db


@pytest.fixture
def make_user(seeded: Session) -> Callable[..., User]:
    """Create a user with a seeded role, e.g. make_user("agent@example.com", "Support Agent")."""

    def _make(email: str, role_name: str, *, is_active: bool = True) -> User:
        role = seeded.scalar(select(Role).where(Role.name == role_name))
        assert role is not None
        user = User(
            name=email.split("@")[0],
            email=email,
            password_hash=security.hash_password(STRONG_PASSWORD),
            role=role,
            is_active=is_active,
        )
        seeded.add(user)
        seeded.commit()
        return user

    return _make


@pytest.fixture
def login(client: TestClient, seeded: Session) -> Callable[..., TestClient]:
    """Log the test client in (cookies are kept on the client); the database is seeded."""

    def _login(email: str = SUPER_EMAIL, password: str = STRONG_PASSWORD) -> TestClient:
        response = client.post("/api/auth/login", json={"email": email, "password": password})
        assert response.status_code == 200, response.text
        return client

    return _login
