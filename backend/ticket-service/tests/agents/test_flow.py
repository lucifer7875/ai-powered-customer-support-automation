"""TicketFlow routing and step reports, with the agents replaced by stubs (BE-008)."""

from typing import Any

import pytest

import app.agents  # noqa: F401  (telemetry off before crewai is imported)
from app.agents.flow import TicketFlow, TicketFlowState, escalation_reason
from app.agents.outputs import ClassificationResult, DraftReply, FoundArticle
from app.core.config import settings
from app.models.enums import AgentName, StepState, TicketCategory, TicketPriority
from app.schemas.kb import KbSearchHit

Step = tuple[str, str]


def classification(priority: str = "MEDIUM", confidence: float = 0.9) -> ClassificationResult:
    return ClassificationResult(
        category=TicketCategory.ACCOUNT,
        priority=TicketPriority(priority),
        sentiment="NEUTRAL",  # type: ignore[arg-type]
        confidence=confidence,
        reasoning="test",
    )


def run_flow(result: ClassificationResult | Exception) -> tuple[TicketFlowState, list[Step]]:
    steps: list[Step] = []
    outputs: dict[str, Any] = {}

    def on_step(agent: AgentName, state: StepState, output: dict[str, Any] | None) -> None:
        steps.append((agent.value, state.value))
        if output is not None:
            outputs[agent.value] = output

    def classify(subject: str, body: str) -> ClassificationResult:
        if isinstance(result, Exception):
            raise result
        return result

    def search(
        subject: str, body: str, category: TicketCategory
    ) -> tuple[list[FoundArticle], list[KbSearchHit]]:
        return [FoundArticle(id=1, title="Reset", score=0.9)], []

    def write(subject: str, body: str, name: str, hits: list[KbSearchHit]) -> DraftReply:
        return DraftReply(body=f"Hi {name}", source_article_ids=[1], grounded=True)

    flow = TicketFlow(on_step=on_step, classify_fn=classify, search_fn=search, write_fn=write)
    flow.kickoff(inputs={"subject": "Login", "body": "Help", "customer_name": "Asha"})
    flow.state.durations  # noqa: B018  (exists for every run)
    return flow.state, steps


def test_normal_ticket_gets_a_draft() -> None:
    state, steps = run_flow(classification())

    assert steps == [
        ("CLASSIFIER", "RUNNING"),
        ("CLASSIFIER", "DONE"),
        ("KB_SEARCHER", "RUNNING"),
        ("KB_SEARCHER", "DONE"),
        ("REPLY_WRITER", "RUNNING"),
        ("REPLY_WRITER", "DONE"),
    ]
    assert state.escalated is False
    assert state.draft is not None and state.draft.body == "Hi Asha"
    assert [article.id for article in state.articles] == [1]
    assert set(state.durations) == {"CLASSIFIER", "KB_SEARCHER", "REPLY_WRITER"}
    assert state.error is None


def test_urgent_ticket_is_escalated_and_later_steps_skipped() -> None:
    state, steps = run_flow(classification(priority="URGENT"))

    assert steps == [
        ("CLASSIFIER", "RUNNING"),
        ("CLASSIFIER", "DONE"),
        ("KB_SEARCHER", "SKIPPED"),
        ("REPLY_WRITER", "SKIPPED"),
    ]
    assert state.escalated is True
    assert state.escalation_reason == "Urgent ticket"
    assert state.draft is None


def test_low_confidence_ticket_is_escalated() -> None:
    state, _ = run_flow(classification(confidence=settings.confidence_threshold - 0.01))

    assert state.escalated is True
    assert state.escalation_reason.startswith("Low confidence")


def test_confidence_at_the_threshold_is_drafted() -> None:
    assert escalation_reason(classification(confidence=settings.confidence_threshold)) == ""


def test_failed_classifier_ends_the_run_without_raising() -> None:
    state, steps = run_flow(ValueError("bad output"))

    assert steps == [
        ("CLASSIFIER", "RUNNING"),
        ("CLASSIFIER", "FAILED"),
        ("KB_SEARCHER", "SKIPPED"),
        ("REPLY_WRITER", "SKIPPED"),
    ]
    assert state.error == "CLASSIFIER failed: ValueError"
    assert state.escalated is False
    assert state.draft is None


@pytest.mark.parametrize("priority", ["LOW", "MEDIUM", "HIGH"])
def test_non_urgent_confident_tickets_are_drafted(priority: str) -> None:
    assert escalation_reason(classification(priority=priority)) == ""
