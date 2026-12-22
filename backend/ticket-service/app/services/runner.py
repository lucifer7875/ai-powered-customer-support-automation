"""Runs the AI pipeline for a ticket in the background and saves every result (BE-009).

The route creates the run (`start_run`) and schedules `run_pipeline` as a FastAPI background task.
The job opens its own DB session: the request's session is closed once the response is sent.
Kept behind this module so it can move to a real queue later.
"""

import logging
import threading
import time
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.flow import TicketFlowState, run_ticket_flow
from app.core.config import settings
from app.db.session import SessionLocal
from app.models.ai_run import AgentStep, AiRun
from app.models.enums import AgentName, RunStatus, StepState, TicketStatus
from app.models.reply import Reply
from app.models.ticket import Ticket

logger = logging.getLogger(__name__)

# The steps of every run, in pipeline order.
AGENT_ORDER = [AgentName.CLASSIFIER, AgentName.KB_SEARCHER, AgentName.REPLY_WRITER]

RESTART_MESSAGE = "Stopped by a server restart"
TIMEOUT_MESSAGE = "Timed out"
MAX_ERROR_LENGTH = 500


def _now() -> datetime:
    return datetime.now(UTC)


def start_run(db: Session, ticket: Ticket) -> AiRun:
    """Create a QUEUED run with one PENDING step per agent (committed, so the job can load it).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Call before scheduling `run_pipeline(run.id)`.
    """
    run = AiRun(ticket_id=ticket.id, status=RunStatus.QUEUED)
    run.steps = [AgentStep(agent=agent, state=StepState.PENDING) for agent in AGENT_ORDER]
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def _save_step(
    db: Session,
    step: AgentStep,
    state: StepState,
    output: dict[str, Any] | None,
) -> None:
    """Store one step change reported by the Flow and commit it, so status polling sees it."""
    step.state = state
    if state == StepState.RUNNING:
        step.started_at = _now()
    elif state in (StepState.DONE, StepState.FAILED):
        step.finished_at = _now()
        step.output = output
    db.commit()


def _finish(db: Session, run: AiRun, status: RunStatus, started: float) -> None:
    run.status = status
    run.finished_at = _now()
    run.duration_ms = int((time.perf_counter() - started) * 1000)
    db.commit()


def _save_results(db: Session, run: AiRun, ticket: Ticket, state: TicketFlowState) -> None:
    """Write classification, then the draft reply or the escalation, to the ticket."""
    if state.classification is not None:
        ticket.category = state.classification.category
        ticket.priority = state.classification.priority
        ticket.sentiment = state.classification.sentiment
        ticket.confidence = state.classification.confidence
        ticket.classification_reasoning = state.classification.reasoning
    if state.error:
        return  # a failed run leaves the ticket NEW
    if state.escalated:
        ticket.status = TicketStatus.ESCALATED
        run.escalated = True
    elif state.draft is not None:
        db.add(
            Reply(
                ticket_id=ticket.id,
                run_id=run.id,
                draft_body=state.draft.body,
                source_article_ids=state.draft.source_article_ids,
            )
        )
        ticket.status = TicketStatus.AI_DRAFTED


def _fail_open_steps(run: AiRun) -> None:
    """Steps that never finished (PENDING / RUNNING) end as FAILED with the run."""
    for step in run.steps:
        if step.state in (StepState.PENDING, StepState.RUNNING):
            step.state = StepState.FAILED


def _end_run(
    db: Session, run: AiRun, ticket: Ticket, outcome: dict[str, Any], started: float
) -> None:
    """Save what the Flow returned: results + DONE, or FAILED with the Flow's error."""
    state: TicketFlowState = outcome["state"]
    _save_results(db, run, ticket, state)
    if state.error:
        run.error_message = state.error[:MAX_ERROR_LENGTH]
        _finish(db, run, RunStatus.FAILED, started)
    else:
        _finish(db, run, RunStatus.DONE, started)


def _end_failed(db: Session, run: AiRun, message: str, started: float) -> None:
    """End the run as FAILED with `message`; unfinished steps fail with it."""
    db.rollback()
    run.error_message = message
    _fail_open_steps(run)
    _finish(db, run, RunStatus.FAILED, started)


def run_pipeline(run_id: int, request_id: str | None = None) -> None:
    """Background job: run the Flow for a QUEUED run and save every step and result.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-22
    @description Run QUEUED -> RUNNING -> DONE, or FAILED with `error_message` (ticket stays NEW).
    The Flow runs in a worker thread; after RUN_TIMEOUT_SECONDS the run ends as FAILED "Timed out"
    and later step reports of that thread are ignored (BE-014). Logs carry `run_id` and the
    `request_id` of the call that started the run. Never raises: a background task has nobody to
    report an error to except the database.
    """
    with SessionLocal() as db:
        run = db.get(AiRun, run_id)
        if run is None or run.status != RunStatus.QUEUED:
            logger.warning("Run %s not found or not queued, skipped", run_id)
            return
        ticket = run.ticket
        steps = {step.agent: step for step in run.steps}
        started = time.perf_counter()
        run.status = RunStatus.RUNNING
        run.started_at = _now()
        db.commit()

        # The worker thread and this job share one session: the lock keeps them apart, and
        # `stopped` makes a late step report (after a timeout) a no-op.
        lock = threading.Lock()
        stopped = threading.Event()
        outcome: dict[str, Any] = {}

        def on_step(agent: AgentName, state: StepState, output: dict[str, Any] | None) -> None:
            with lock:
                if not stopped.is_set():
                    _save_step(db, steps[agent], state, output)

        def work() -> None:
            try:
                outcome["state"] = run_ticket_flow(
                    ticket.subject,
                    ticket.body,
                    ticket.customer_name,
                    ticket_id=ticket.id,
                    on_step=on_step,
                )
            except Exception as error:  # noqa: BLE001  (reported by the job below)
                outcome["error"] = error

        worker = threading.Thread(target=work, name=f"ai-run-{run_id}", daemon=True)
        worker.start()
        worker.join(settings.run_timeout_seconds)

        with lock:
            stopped.set()
            try:
                if worker.is_alive():
                    logger.error("Run %s timed out (request_id=%s)", run_id, request_id)
                    _end_failed(db, run, TIMEOUT_MESSAGE, started)
                elif "error" in outcome:
                    # Only the error type, no traceback: the message could quote ticket text.
                    name = type(outcome["error"]).__name__
                    logger.error("Run %s crashed: %s (request_id=%s)", run_id, name, request_id)
                    _end_failed(db, run, f"Pipeline error: {name}", started)
                else:
                    _end_run(db, run, ticket, outcome, started)
                    logger.info(
                        "Run %s for ticket %s finished: %s (request_id=%s)",
                        run_id,
                        ticket.id,
                        run.status,
                        request_id,
                    )
            except Exception as error:  # noqa: BLE001  (the job must always end the run)
                logger.error("Run %s could not be saved: %s", run_id, type(error).__name__)
                _end_failed(db, run, f"Pipeline error: {type(error).__name__}", started)


def fail_stale_runs(db: Session) -> int:
    """Mark runs left QUEUED or RUNNING by a restart as FAILED; returns how many.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Called once at startup. Background tasks live in memory, so after a restart no
    job will ever finish these runs. Their unfinished steps are marked FAILED too.
    """
    stale = db.scalars(
        select(AiRun).where(AiRun.status.in_([RunStatus.QUEUED, RunStatus.RUNNING]))
    ).all()
    for run in stale:
        run.status = RunStatus.FAILED
        run.error_message = RESTART_MESSAGE
        run.finished_at = _now()
        _fail_open_steps(run)
    db.commit()
    if stale:
        logger.warning("Marked %s unfinished runs as failed after a restart", len(stale))
    return len(stale)
