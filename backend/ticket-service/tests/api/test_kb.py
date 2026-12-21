"""POST /api/kb/search (BE-006): rights, validation and errors. Search itself is stubbed."""

import pytest
from fastapi.testclient import TestClient

from app.core.exceptions import EmbeddingError
from app.models.enums import TicketCategory
from app.schemas.kb import KbSearchHit
from app.services import kb_service
from tests.conftest import TokenFactory

URL = "/api/kb/search"

HIT = KbSearchHit(
    id=1,
    title="Resetting your password",
    content="Use Forgot password.",
    category=TicketCategory.ACCOUNT,
    score=0.93,
)


def test_search_returns_hits(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = []

    def fake_search(db, query, top_k, category):
        calls.append((query, top_k, category))
        return [HIT]

    monkeypatch.setattr(kb_service, "search_kb", fake_search)

    response = client.post(URL, json={"query": "  I forgot my password ", "top_k": 2})

    assert response.status_code == 200
    assert response.json() == [HIT.model_dump(mode="json")]
    assert calls == [("I forgot my password", 2, None)]


def test_search_needs_kb_view(client: TestClient, make_token: TokenFactory) -> None:
    client.cookies.set("access_token", make_token(["tickets.view"]))

    response = client.post(URL, json={"query": "password"})

    assert response.status_code == 403


def test_search_needs_login(client: TestClient) -> None:
    client.cookies.clear()

    assert client.post(URL, json={"query": "password"}).status_code == 401


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"query": "a"},
        {"query": "x" * 1001},
        {"query": "password", "top_k": 0},
        {"query": "password", "top_k": 11},
        {"query": "password", "category": "OTHER"},
        {"query": "password", "unknown": 1},
    ],
)
def test_search_validates_the_body(client: TestClient, body: dict) -> None:
    response = client.post(URL, json=body)

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_embedding_failure_is_502(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    def failing_search(*args, **kwargs):
        raise EmbeddingError("Could not create embeddings.")

    monkeypatch.setattr(kb_service, "search_kb", failing_search)

    response = client.post(URL, json={"query": "password"})

    assert response.status_code == 502
    assert response.json()["code"] == "EMBEDDING_FAILED"
