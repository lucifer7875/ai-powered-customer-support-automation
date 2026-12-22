"""Retries of LLM calls after timeouts, rate limits and server errors (BE-014)."""

import pytest

from app.agents.retry import call_with_retries, is_transient
from app.core.config import settings


class FakeSdkError(Exception):
    """Looks like a provider SDK error carrying an HTTP status."""

    def __init__(self, status_code: int) -> None:
        super().__init__(f"HTTP {status_code}")
        self.status_code = status_code


class RateLimitError(Exception):
    """Same class name as the openai SDK's rate limit error."""


class TextCodeError(Exception):
    def __init__(self) -> None:
        super().__init__("bad key")
        self.code = "invalid_api_key"  # some SDKs use text codes


@pytest.mark.parametrize(
    "error",
    [TimeoutError(), ConnectionError(), FakeSdkError(429), FakeSdkError(503), RateLimitError()],
)
def test_passing_errors_are_transient(error: Exception) -> None:
    assert is_transient(error)


@pytest.mark.parametrize(
    "error", [ValueError("bad output"), FakeSdkError(400), FakeSdkError(401), TextCodeError()]
)
def test_other_errors_are_not_transient(error: Exception) -> None:
    assert not is_transient(error)


def calls_failing(times: int, error: Exception):
    calls = {"count": 0}

    def work() -> str:
        calls["count"] += 1
        if calls["count"] <= times:
            raise error
        return "ok"

    return work, calls


def test_retries_with_exponential_backoff_then_succeeds(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_max_retries", 2)
    monkeypatch.setattr(settings, "llm_retry_base_seconds", 2.0)
    waits: list[float] = []
    work, calls = calls_failing(2, TimeoutError())

    assert call_with_retries(work, "test", sleep=waits.append) == "ok"
    assert calls["count"] == 3
    assert waits == [2.0, 4.0]


def test_gives_up_after_the_last_retry(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_max_retries", 2)
    waits: list[float] = []
    work, calls = calls_failing(5, FakeSdkError(503))

    with pytest.raises(FakeSdkError):
        call_with_retries(work, "test", sleep=waits.append)
    assert calls["count"] == 3
    assert len(waits) == 2


def test_other_errors_are_raised_at_once() -> None:
    waits: list[float] = []
    work, calls = calls_failing(1, ValueError("bad output"))

    with pytest.raises(ValueError):
        call_with_retries(work, "test", sleep=waits.append)
    assert calls["count"] == 1
    assert waits == []
