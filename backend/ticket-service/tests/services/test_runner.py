"""Background pipeline job (BE-009): results, step rows, failures and restart cleanup.

The Flow is replaced by fakes that report steps through `on_step` like the real one.
"""

from typing import Any

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.flow import TicketFlowState
from app.agents.outputs import ClassificationResult, DraftReply
from app.models import AiRun, Reply, Ticket
from app.models.enums import AgentName, RunStatus, StepState, TicketStatus
from app.services import runner

CLASSIFICATION = ClassificationResult(
    category="ACCOUNT",  # type: ignore[arg-type]
    priority="MEDIUM",  # type: ignore[arg-type]
    sentiment="NEUTRAL",  # type: ignore[arg-type]
    confidence=0.9,
    reasoning="Login problem",
)


def add_ticket(db: Session) -> Ticket:
    ticket = Ticket(
        customer_name="Asha Rao",
        customer_email="asha.rao@example.com",
        subject="Cannot log in",
        body="I forgot my password.",
    )
    db.add(ticket)
    db.commit()
    return ticket


def fake_flow(state: TicketFlowState, steps: list[tuple[AgentName, StepState]]):
    def run(*args: Any, on_step: Any = None, **kwargs: Any) -> TicketFlowState:
        for agent, step_state in steps:
            on_step(agent, StepState.RUNNING, None)
            output = {"ok": True} if step_state == StepState.DONE else None
            on_step(agent, step_state, output)
        return state

    return run


ALL_DONE = [
    (AgentName.CLASSIFIER, StepState.DONE),
    (AgentName.KB_SEARCHER, StepState.DONE),
    (AgentName.REPLY_WRITER, StepState.DONE),
]


def run_once(db: Session, monkeypatch: pytest.MonkeyPatch, flow: Any) -> tuple[Ticket, AiRun]:
    ticket = add_ticket(db)
    run = runner.start_run(db, ticket)
    monkeypatch.setattr(runner, "run_ticket_flow", flow)
    runner.run_pipeline(run.id)
    db.expire_all()
    return ticket, run


def test_start_run_creates_queued_run_with_pending_steps(db: Session) -> None:
    run = runner.start_run(db, add_ticket(db))

    assert run.status == RunStatus.QUEUED
    assert [(step.agent, step.state) for step in run.steps] == [
        (AgentName.CLASSIFIER, StepState.PENDING),
        (AgentName.KB_SEARCHER, StepState.PENDING),
        (AgentName.REPLY_WRITER, StepState.PENDING),
    ]


def test_drafted_run_saves_classification_reply_and_steps(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    draft = DraftReply(body="Hi Asha, use Forgot password.", source_article_ids=[3], grounded=True)
    state = TicketFlowState(classification=CLASSIFICATION, draft=draft)

    ticket, run = run_once(db, monkeypatch, fake_flow(state, ALL_DONE))

    assert ticket.status == TicketStatus.AI_DRAFTED
    assert ticket.category == "ACCOUNT"
    assert ticket.confidence == 0.9
    assert run.status == RunStatus.DONE
    assert run.started_at is not None and run.finished_at is not None
    assert run.duration_ms is not None
    assert run.escalated is False
    reply = db.scalars(select(Reply).where(Reply.ticket_id == ticket.id)).one()
    assert (reply.draft_body, reply.source_article_ids, reply.run_id) == (draft.body, [3], run.id)
    for step in run.steps:
        assert step.state == StepState.DONE
        assert step.output == {"ok": True}
        assert step.started_at is not None and step.finished_at is not None


def test_escalated_run_marks_ticket_and_run(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    state = TicketFlowState(classification=CLASSIFICATION, escalated=True)
    steps = [
        (AgentName.CLASSIFIER, StepState.DONE),
        (AgentName.KB_SEARCHER, StepState.SKIPPED),
        (AgentName.REPLY_WRITER, StepState.SKIPPED),
    ]

    ticket, run = run_once(db, monkeypatch, fake_flow(state, steps))

    assert ticket.status == TicketStatus.ESCALATED
    assert run.status == RunStatus.DONE
    assert run.escalated is True
    assert [step.state for step in run.steps] == [
        StepState.DONE,
        StepState.SKIPPED,
        StepState.SKIPPED,
    ]
    assert db.scalars(select(Reply)).all() == []


def test_flow_error_fails_the_run_and_keeps_ticket_new(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    state = TicketFlowState(error="CLASSIFIER failed: ValueError")

    ticket, run = run_once(db, monkeypatch, fake_flow(state, []))

    assert ticket.status == TicketStatus.NEW
    assert run.status == RunStatus.FAILED
    assert run.error_message == "CLASSIFIER failed: ValueError"


def test_crash_fails_the_run_with_error_type(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    def crash(*args: Any, **kwargs: Any) -> TicketFlowState:
        raise RuntimeError("secret ticket text")

    ticket, run = run_once(db, monkeypatch, crash)

    assert ticket.status == TicketStatus.NEW
    assert run.status == RunStatus.FAILED
    assert run.error_message == "Pipeline error: RuntimeError"  # no exception text stored


def test_run_that_is_not_queued_is_skipped(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    run = runner.start_run(db, add_ticket(db))
    run.status = RunStatus.DONE
    db.commit()
    calls: list[int] = []
    monkeypatch.setattr(runner, "run_ticket_flow", lambda *a, **k: calls.append(1))

    runner.run_pipeline(run.id)

    assert calls == []


def test_fail_stale_runs_after_restart(db: Session) -> None:
    ticket = add_ticket(db)
    queued = runner.start_run(db, ticket)
    running = runner.start_run(db, ticket)
    running.status = RunStatus.RUNNING
    running.steps[0].state = StepState.DONE
    running.steps[1].state = StepState.RUNNING
    done = runner.start_run(db, ticket)
    done.status = RunStatus.DONE
    db.commit()

    assert runner.fail_stale_runs(db) == 2

    db.expire_all()
    assert queued.status == RunStatus.FAILED
    assert queued.error_message == runner.RESTART_MESSAGE
    assert running.status == RunStatus.FAILED
    assert [step.state for step in running.steps] == [
        StepState.DONE,
        StepState.FAILED,
        StepState.FAILED,
    ]
    assert done.status == RunStatus.DONE
