"""Background job guardrails (BE-014): whole-run timeout, escalated runs, logs with ids."""

import logging
import threading
from typing import Any

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.flow import NOT_GROUNDED, TicketFlowState
from app.core.config import settings
from app.models import Reply
from app.models.enums import AgentName, RunStatus, StepState, TicketStatus
from app.services import runner
from tests.services.test_runner import CLASSIFICATION, add_ticket


def test_a_run_longer_than_the_limit_fails_as_timed_out(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "run_timeout_seconds", 0.2)
    release = threading.Event()
    finished = threading.Event()

    def slow_flow(*args: Any, on_step: Any = None, **kwargs: Any) -> TicketFlowState:
        on_step(AgentName.CLASSIFIER, StepState.RUNNING, None)
        release.wait(5)  # stuck LLM call
        # Reported after the timeout: must not change the finished run.
        on_step(AgentName.CLASSIFIER, StepState.DONE, {"late": True})
        finished.set()
        return TicketFlowState(classification=CLASSIFICATION)

    monkeypatch.setattr(runner, "run_ticket_flow", slow_flow)
    ticket = add_ticket(db)
    run = runner.start_run(db, ticket)

    runner.run_pipeline(run.id)
    release.set()
    assert finished.wait(5)
    db.expire_all()

    assert run.status == RunStatus.FAILED
    assert run.error_message == runner.TIMEOUT_MESSAGE
    assert [step.state for step in run.steps] == [StepState.FAILED] * 3
    assert all(step.output is None for step in run.steps)
    assert ticket.status == TicketStatus.NEW


def test_an_escalated_run_stores_no_reply(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    state = TicketFlowState(
        classification=CLASSIFICATION, escalated=True, escalation_reason=NOT_GROUNDED
    )
    monkeypatch.setattr(runner, "run_ticket_flow", lambda *args, **kwargs: state)
    ticket = add_ticket(db)
    run = runner.start_run(db, ticket)

    runner.run_pipeline(run.id)
    db.expire_all()

    assert run.status == RunStatus.DONE
    assert run.escalated is True
    assert ticket.status == TicketStatus.ESCALATED
    assert db.scalars(select(Reply).where(Reply.ticket_id == ticket.id)).all() == []


def test_logs_carry_run_and_request_id(
    db: Session, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def crashing_flow(*args: Any, **kwargs: Any) -> TicketFlowState:
        raise RuntimeError("secret ticket text")

    monkeypatch.setattr(runner, "run_ticket_flow", crashing_flow)
    run = runner.start_run(db, add_ticket(db))

    with caplog.at_level(logging.ERROR, logger="app.services.runner"):
        runner.run_pipeline(run.id, "req-42")
    db.expire_all()

    assert run.error_message == "Pipeline error: RuntimeError"
    assert f"Run {run.id} crashed: RuntimeError (request_id=req-42)" in caplog.text
    assert "secret ticket text" not in caplog.text
