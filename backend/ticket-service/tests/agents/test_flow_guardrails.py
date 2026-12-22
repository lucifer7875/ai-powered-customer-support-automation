"""Flow guardrails (BE-014): retries, unreadable classifier answer, ungrounded draft."""

from typing import Any

import pytest
from pydantic import ValidationError

import app.agents  # noqa: F401  (telemetry off before crewai is imported)
from app.agents.crew import AgentOutputError
from app.agents.flow import NOT_GROUNDED, UNREADABLE_CLASSIFICATION, TicketFlow, TicketFlowState
from app.agents.outputs import ClassificationResult, DraftReply, FoundArticle
from app.core.config import settings
from app.models.enums import AgentName, StepState, TicketCategory
from app.schemas.kb import KbSearchHit

GOOD = ClassificationResult(
    category=TicketCategory.ACCOUNT,
    priority="MEDIUM",  # type: ignore[arg-type]
    sentiment="NEUTRAL",  # type: ignore[arg-type]
    confidence=0.9,
    reasoning="test",
)


@pytest.fixture(autouse=True)
def _no_retry_wait(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_retry_base_seconds", 0.0)


def run_flow(classify: Any, draft: DraftReply | None = None) -> tuple[TicketFlowState, list]:
    steps: list[tuple[str, str]] = []

    def on_step(agent: AgentName, state: StepState, output: dict[str, Any] | None) -> None:
        steps.append((agent.value, state.value))

    def search(*args: Any) -> tuple[list[FoundArticle], list[KbSearchHit]]:
        return [FoundArticle(id=1, title="Reset", score=0.9)], []

    def write(*args: Any) -> DraftReply:
        return draft or DraftReply(body="Hi", source_article_ids=[1], grounded=True)

    flow = TicketFlow(on_step=on_step, classify_fn=classify, search_fn=search, write_fn=write)
    flow.kickoff(inputs={"subject": "Login", "body": "Help", "customer_name": "Asha"})
    return flow.state, steps


def failing_then(times: int, error: Exception):
    calls = {"count": 0}

    def classify(subject: str, body: str) -> ClassificationResult:
        calls["count"] += 1
        if calls["count"] <= times:
            raise error
        return GOOD

    return classify, calls


def test_a_timeout_is_retried_and_the_run_goes_on() -> None:
    classify, calls = failing_then(1, TimeoutError())

    state, steps = run_flow(classify)

    assert calls["count"] == 2
    assert state.error is None
    assert state.draft is not None
    # One RUNNING / DONE pair: retries stay inside the step.
    assert steps[:2] == [("CLASSIFIER", "RUNNING"), ("CLASSIFIER", "DONE")]


def test_a_timeout_that_keeps_happening_fails_the_run(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_max_retries", 2)
    classify, calls = failing_then(99, TimeoutError())

    state, _ = run_flow(classify)

    assert calls["count"] == 3
    assert state.error == "CLASSIFIER failed: TimeoutError"
    assert state.escalated is False


def unreadable_answers() -> list[Exception]:
    try:
        ClassificationResult.model_validate({"category": "SPAM"})
    except ValidationError as error:
        return [AgentOutputError("no valid output"), error]
    raise AssertionError("validation should fail")


@pytest.mark.parametrize("error", unreadable_answers())
def test_an_unreadable_classification_is_escalated_not_guessed(error: Exception) -> None:
    classify, calls = failing_then(99, error)

    state, steps = run_flow(classify)

    assert calls["count"] == 1  # bad output is not retried
    assert state.error is None
    assert state.escalated is True
    assert state.escalation_reason == UNREADABLE_CLASSIFICATION
    assert state.classification is None
    assert steps == [
        ("CLASSIFIER", "RUNNING"),
        ("CLASSIFIER", "FAILED"),
        ("KB_SEARCHER", "SKIPPED"),
        ("REPLY_WRITER", "SKIPPED"),
    ]


def test_an_ungrounded_draft_is_escalated() -> None:
    draft = DraftReply(body="Someone will follow up.", source_article_ids=[], grounded=False)

    state, steps = run_flow(lambda subject, body: GOOD, draft)

    assert state.escalated is True
    assert state.escalation_reason == NOT_GROUNDED
    assert state.error is None
    assert steps[-1] == ("REPLY_WRITER", "DONE")
