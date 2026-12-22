"""The "How the AI decided" trace: outputs per agent and the decision reason (read only)."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models import AiRun, Ticket
from app.models.ai_run import AgentStep
from app.models.enums import AgentName, RunStatus, StepState
from app.schemas.ai_trace import TraceOutcome
from app.services.ai_trace_service import get_ai_trace

START = datetime(2026, 12, 22, 7, 0, tzinfo=UTC)
ARTICLES = {
    "articles": [
        {"id": 3, "title": "Resetting your password", "score": 0.82, "reason": "Reset steps"},
        {"id": 5, "title": "Email not arriving", "score": 0.71, "reason": "Spam folder"},
    ]
}


def classification(priority: str = "MEDIUM", confidence: float = 0.9) -> dict[str, Any]:
    return {
        "category": "ACCOUNT",
        "priority": priority,
        "sentiment": "NEUTRAL",
        "confidence": confidence,
        "reasoning": "Login problem",
    }


def draft(grounded: bool = True) -> dict[str, Any]:
    return {"body": "Hi, click Forgot password.", "source_article_ids": [3], "grounded": grounded}


def add_run(
    db: Session,
    steps: dict[AgentName, tuple[StepState, dict[str, Any] | None]],
    status: RunStatus = RunStatus.DONE,
    escalated: bool = False,
    error_message: str | None = None,
) -> Ticket:
    """A ticket with one run; each step lasts 2 s."""
    ticket = Ticket(
        customer_name="Asha Rao",
        customer_email="asha.rao@example.com",
        subject="Cannot log in",
        body="I forgot my password.",
    )
    db.add(ticket)
    db.flush()
    run = AiRun(
        ticket_id=ticket.id,
        status=status,
        escalated=escalated,
        error_message=error_message,
        duration_ms=6000,
    )
    for agent, (state, output) in steps.items():
        run.steps.append(
            AgentStep(
                agent=agent,
                state=state,
                output=output,
                started_at=START,
                finished_at=START + timedelta(seconds=2),
            )
        )
    db.add(run)
    db.commit()
    return ticket


def test_drafted_run_lists_outputs_and_explains_the_draft(db: Session) -> None:
    ticket = add_run(
        db,
        {
            AgentName.CLASSIFIER: (StepState.DONE, classification()),
            AgentName.KB_SEARCHER: (StepState.DONE, ARTICLES),
            AgentName.REPLY_WRITER: (StepState.DONE, draft()),
        },
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert trace.decision.outcome == TraceOutcome.DRAFTED
    assert "90%" in trace.decision.reason
    assert "2 article(s) found" in trace.decision.reason
    assert "citing 1 of them" in trace.decision.reason
    assert [step.agent for step in trace.steps] == [
        AgentName.CLASSIFIER,
        AgentName.KB_SEARCHER,
        AgentName.REPLY_WRITER,
    ]
    assert trace.steps[0].duration_ms == 2000
    assert trace.classification is not None and trace.classification.confidence == 0.9
    assert [article.id for article in trace.articles] == [3, 5]
    assert trace.draft is not None and trace.draft.source_article_ids == [3]
    assert trace.confidence_threshold == 0.6


def test_urgent_ticket_is_explained(db: Session) -> None:
    ticket = add_run(
        db,
        {
            AgentName.CLASSIFIER: (StepState.DONE, classification(priority="URGENT")),
            AgentName.KB_SEARCHER: (StepState.SKIPPED, None),
            AgentName.REPLY_WRITER: (StepState.SKIPPED, None),
        },
        escalated=True,
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert trace.decision.outcome == TraceOutcome.ESCALATED
    assert "Urgent" in trace.decision.reason
    assert trace.articles == [] and trace.draft is None


def test_low_confidence_names_the_confidence_and_threshold(db: Session) -> None:
    ticket = add_run(
        db,
        {AgentName.CLASSIFIER: (StepState.DONE, classification(confidence=0.5))},
        escalated=True,
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert "(50%) is below the 60% threshold" in trace.decision.reason


def test_unreadable_classifier_answer_is_explained(db: Session) -> None:
    ticket = add_run(
        db,
        {AgentName.CLASSIFIER: (StepState.FAILED, {"error": "AgentOutputError"})},
        escalated=True,
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert "did not fit the allowed labels" in trace.decision.reason
    assert trace.steps[0].error == "AgentOutputError"
    assert trace.classification is None


def test_ungrounded_draft_is_explained_and_still_shown(db: Session) -> None:
    ticket = add_run(
        db,
        {
            AgentName.CLASSIFIER: (StepState.DONE, classification()),
            AgentName.KB_SEARCHER: (StepState.DONE, ARTICLES),
            AgentName.REPLY_WRITER: (StepState.DONE, draft(grounded=False)),
        },
        escalated=True,
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert "did not cite an article" in trace.decision.reason
    assert trace.draft is not None and trace.draft.grounded is False


def test_failed_run_shows_the_error(db: Session) -> None:
    ticket = add_run(
        db,
        {AgentName.CLASSIFIER: (StepState.FAILED, {"error": "ServerError"})},
        status=RunStatus.FAILED,
        error_message="CLASSIFIER failed: ServerError",
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert trace.decision.outcome == TraceOutcome.FAILED
    assert "CLASSIFIER failed: ServerError" in trace.decision.reason


def test_running_run_has_no_decision_yet(db: Session) -> None:
    ticket = add_run(
        db, {AgentName.CLASSIFIER: (StepState.RUNNING, None)}, status=RunStatus.RUNNING
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.decision is not None
    assert trace.decision.outcome == TraceOutcome.RUNNING
    assert trace.steps[0].duration_ms == 2000


def test_damaged_output_is_left_out(db: Session) -> None:
    ticket = add_run(
        db,
        {AgentName.CLASSIFIER: (StepState.DONE, {"category": "NOT_A_CATEGORY"})},
        escalated=True,
    )

    trace = get_ai_trace(db, ticket.id)

    assert trace.classification is None


def test_ticket_without_run_gives_an_empty_trace(db: Session) -> None:
    ticket = Ticket(
        customer_name="Asha Rao",
        customer_email="asha.rao@example.com",
        subject="Cannot log in",
        body="I forgot my password.",
    )
    db.add(ticket)
    db.commit()

    trace = get_ai_trace(db, ticket.id)

    assert trace.run is None and trace.decision is None and trace.steps == []


def test_unknown_ticket_is_404(db: Session) -> None:
    with pytest.raises(NotFoundError):
        get_ai_trace(db, 9999)
