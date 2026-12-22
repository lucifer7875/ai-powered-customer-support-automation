"""Every /api endpoint needs a login (401) and its own right (403); /health is public (BE-023)."""

import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.models import KbArticle, Ticket
from app.models.enums import TicketCategory
from app.models.kb_article import EMBEDDING_DIM
from app.services import kb_service
from tests.conftest import ALL_PERMISSIONS, TokenFactory

VALID_TICKET = {
    "customer_name": "Asha Rao",
    "customer_email": "asha.rao@example.com",
    "subject": "Cannot log in",
    "body": "I reset my password but the login page still says invalid credentials.",
}

VALID_ARTICLE = {
    "title": "Changing your plan",
    "content": "Open Billing, choose a plan and confirm the change.",
    "category": "BILLING",
}

# (method, path, right, status when allowed). Ticket 1 and article 1 come from the fixtures.
# The review actions answer 409 when allowed: ticket 1 is NEW, so the status rule refuses them
# (the point here is that the right let the call through).
ENDPOINTS = [
    ("POST", "/api/tickets", "tickets.create", 201),
    ("GET", "/api/tickets", "tickets.view", 200),
    ("GET", "/api/tickets/1", "tickets.view", 200),
    ("GET", "/api/tickets/1/status", "tickets.view", 200),
    ("GET", "/api/tickets/1/ai-trace", "tickets.view", 200),
    ("POST", "/api/tickets/1/approve", "tickets.review", 409),
    ("POST", "/api/tickets/1/reject", "tickets.review", 409),
    ("POST", "/api/tickets/1/resolve", "tickets.review", 409),
    ("POST", "/api/tickets/1/rerun", "tickets.review", 409),
    ("DELETE", "/api/tickets/1", "tickets.delete", 204),
    ("GET", "/api/analytics/summary", "dashboard.view", 200),
    ("POST", "/api/kb/search", "kb.view", 200),
    ("GET", "/api/kb/articles", "kb.view", 200),
    ("GET", "/api/kb/articles/1", "kb.view", 200),
    ("POST", "/api/kb/articles", "kb.create", 201),
    ("PUT", "/api/kb/articles/1", "kb.edit", 200),
    ("DELETE", "/api/kb/articles/1", "kb.delete", 204),
]

# Valid body per (method, path), so an allowed call does not fail validation.
BODIES = {
    ("POST", "/api/tickets"): VALID_TICKET,
    ("POST", "/api/tickets/1/reject"): {"reason": "Wrong answer"},
    ("POST", "/api/kb/search"): {"query": "forgot password"},
    ("POST", "/api/kb/articles"): VALID_ARTICLE,
    ("PUT", "/api/kb/articles/1"): VALID_ARTICLE,
}


@pytest.fixture(autouse=True)
def _no_embedding_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    # Search and article saves would call Voyage AI; these tests only check login and rights.
    monkeypatch.setattr(kb_service, "search_kb", lambda *args, **kwargs: [])
    monkeypatch.setattr(
        kb_service, "embed_documents", lambda texts: [[0.1] * EMBEDDING_DIM for _ in texts]
    )


@pytest.fixture(autouse=True)
def article(db: Session) -> KbArticle:
    row = KbArticle(
        title="Existing article",
        content="Some article content for tests.",
        category=TicketCategory.GENERAL,
        embedding=[0.1] * EMBEDDING_DIM,
    )
    db.add(row)
    db.commit()
    return row


@pytest.fixture
def ticket(db: Session) -> Ticket:
    row = Ticket(
        customer_name="Test User",
        customer_email="test.user@example.com",
        subject="Existing ticket",
        body="Some ticket body text.",
    )
    db.add(row)
    db.commit()
    return row


def call(client: TestClient, method: str, path: str):
    return client.request(method, path, json=BODIES.get((method, path)))


Endpoint = tuple[str, str, str, int]


@pytest.mark.usefixtures("ticket")
@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_without_login_returns_401(client: TestClient, endpoint: Endpoint) -> None:
    method, path, _, _ = endpoint
    client.cookies.clear()

    response = call(client, method, path)

    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHENTICATED"


@pytest.mark.usefixtures("ticket")
@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_without_the_right_returns_403(
    client: TestClient, make_token: TokenFactory, endpoint: Endpoint
) -> None:
    method, path, right, _ = endpoint
    every_other_right = [key for key in ALL_PERMISSIONS if key != right]
    client.cookies.set("access_token", make_token(every_other_right))

    response = call(client, method, path)

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.usefixtures("ticket")
@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_with_only_the_right_is_allowed(
    client: TestClient, make_token: TokenFactory, endpoint: Endpoint
) -> None:
    method, path, right, allowed = endpoint
    client.cookies.set("access_token", make_token([right]))

    response = call(client, method, path)

    assert response.status_code == allowed


def test_invalid_cookie_returns_401(client: TestClient) -> None:
    client.cookies.set("access_token", "not-a-token")

    response = client.get("/api/tickets")

    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHENTICATED"


def test_every_api_route_is_in_the_permission_table() -> None:
    # A new /api endpoint must get a row in ENDPOINTS (and a right in BE-023), or this test fails.
    # Compare with every id written as {id}: "/api/tickets/1" and "/api/tickets/{ticket_id}".
    tested = {(method, re.sub(r"/\d+", "/{id}", path)) for method, path, _, _ in ENDPOINTS}
    # Read the routes from the OpenAPI schema: `app.routes` only lists included routers as a whole.
    paths = app.openapi()["paths"]
    api_routes = [
        (method.upper(), re.sub(r"\{\w+\}", "{id}", path))
        for path, operations in paths.items()
        if path.startswith("/api")
        for method in operations
    ]
    assert api_routes  # the check itself must see the routes
    for method, path in api_routes:
        assert (method, path) in tested, f"{method} {path} has no permission test"


def test_health_stays_public(client: TestClient) -> None:
    client.cookies.clear()

    response = client.get("/health")

    assert response.status_code == 200


def test_forbidden_request_changes_nothing(
    client: TestClient, ticket: Ticket, db: Session, make_token: TokenFactory
) -> None:
    client.cookies.set("access_token", make_token(["tickets.view"]))

    response = client.delete(f"/api/tickets/{ticket.id}")

    assert response.status_code == 403
    db.expire_all()
    assert db.get(Ticket, ticket.id) is not None
