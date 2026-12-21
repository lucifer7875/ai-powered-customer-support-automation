"""Voyage AI embeddings client: request shape, order of vectors and error handling (BE-006)."""

from typing import Any

import httpx
import pytest

from app.core.config import settings
from app.core.exceptions import EmbeddingError
from app.models.kb_article import EMBEDDING_DIM
from app.services import embeddings


@pytest.fixture(autouse=True)
def _voyage_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "voyage_api_key", "test-key")


def fake_post(
    monkeypatch: pytest.MonkeyPatch, status: int, body: Any, sent: list[dict[str, Any]]
) -> None:
    def post(url: str, **kwargs: Any) -> httpx.Response:
        sent.append({"url": url, **kwargs})
        return httpx.Response(status, json=body, request=httpx.Request("POST", url))

    monkeypatch.setattr(embeddings.httpx, "post", post)


def vector(value: float) -> list[float]:
    return [value] * EMBEDDING_DIM


def test_embed_documents_sends_document_type_and_keeps_input_order(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sent: list[dict[str, Any]] = []
    rows = [{"index": 1, "embedding": vector(0.2)}, {"index": 0, "embedding": vector(0.1)}]
    fake_post(monkeypatch, 200, {"data": rows}, sent)

    result = embeddings.embed_documents(["first", "second"])

    assert result == [vector(0.1), vector(0.2)]
    assert sent[0]["json"] == {
        "input": ["first", "second"],
        "model": settings.embedding_model,
        "input_type": "document",
    }
    assert sent[0]["headers"] == {"Authorization": "Bearer test-key"}


def test_embed_query_sends_query_type(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[dict[str, Any]] = []
    fake_post(monkeypatch, 200, {"data": [{"index": 0, "embedding": vector(0.3)}]}, sent)

    assert embeddings.embed_query("forgot password") == vector(0.3)
    assert sent[0]["json"]["input_type"] == "query"


def test_empty_document_list_makes_no_call(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[dict[str, Any]] = []
    fake_post(monkeypatch, 200, {"data": []}, sent)

    assert embeddings.embed_documents([]) == []
    assert sent == []


def test_missing_key_is_an_embedding_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "voyage_api_key", "")

    with pytest.raises(EmbeddingError):
        embeddings.embed_query("hello")


@pytest.mark.parametrize(
    ("status", "body"),
    [
        (500, {"detail": "server error"}),
        (200, {"unexpected": True}),
        (200, {"data": [{"index": 0}]}),
        (200, {"data": [{"index": 0, "embedding": [0.1, 0.2]}]}),  # wrong size
        (200, {"data": []}),  # wrong count
    ],
)
def test_bad_responses_are_embedding_errors(
    monkeypatch: pytest.MonkeyPatch, status: int, body: Any
) -> None:
    fake_post(monkeypatch, status, body, [])

    with pytest.raises(EmbeddingError):
        embeddings.embed_query("hello")


def test_rate_limit_waits_and_retries(monkeypatch: pytest.MonkeyPatch) -> None:
    url = settings.voyage_api_url
    responses = [
        httpx.Response(429, headers={"retry-after": "5"}, request=httpx.Request("POST", url)),
        httpx.Response(
            200,
            json={"data": [{"index": 0, "embedding": vector(0.4)}]},
            request=httpx.Request("POST", url),
        ),
    ]
    waits: list[float] = []
    monkeypatch.setattr(embeddings.httpx, "post", lambda url, **kwargs: responses.pop(0))
    monkeypatch.setattr(embeddings.time, "sleep", waits.append)

    assert embeddings.embed_query("hello") == vector(0.4)
    assert waits == [5.0]


def test_rate_limit_gives_up_after_the_retries(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[dict[str, Any]] = []
    fake_post(monkeypatch, 429, {"detail": "rate limited"}, sent)
    waits: list[float] = []
    monkeypatch.setattr(embeddings.time, "sleep", waits.append)
    monkeypatch.setattr(settings, "embedding_max_retries", 2)

    with pytest.raises(EmbeddingError):
        embeddings.embed_query("hello")
    assert len(sent) == 3
    assert waits == [embeddings.DEFAULT_RETRY_WAIT_SECONDS] * 2


def test_network_error_is_an_embedding_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def post(url: str, **kwargs: Any) -> httpx.Response:
        raise httpx.ConnectTimeout("timed out")

    monkeypatch.setattr(embeddings.httpx, "post", post)

    with pytest.raises(EmbeddingError):
        embeddings.embed_query("hello")
