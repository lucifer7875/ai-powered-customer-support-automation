"""Explains the latest AI run of a ticket: each agent's output and the routing decision.

Read only. Everything comes from the saved run and its step outputs, so it also works for runs
made before this endpoint existed. The decision rules are the Flow's (`app/agents/flow.py`).
"""

from datetime import datetime
from typing import Any

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.outputs import ClassificationResult, FoundArticle
from app.core.config import settings
from app.core.exceptions import NotFoundError
from app.models.ai_run import AgentStep, AiRun
from app.models.enums import AgentName, RunStatus, StepState, TicketPriority
from app.models.ticket import Ticket
from app.schemas.ai_trace import (
    AiTraceOut,
    TraceDecisionOut,
    TraceDraftOut,
    TraceOutcome,
    TraceRunOut,
    TraceStepOut,
)
from app.services.runner import AGENT_ORDER


def _duration_ms(started: datetime | None, finished: datetime | None) -> int | None:
    if started is None or finished is None:
        return None
    return int((finished - started).total_seconds() * 1000)


def _step_out(step: AgentStep) -> TraceStepOut:
    # A FAILED step saves {"error": "<error type>"}; other states have no error.
    error = None
    if step.state == StepState.FAILED and step.output:
        error = str(step.output.get("error") or "") or None
    return TraceStepOut(
        agent=step.agent,
        state=step.state,
        started_at=step.started_at,
        finished_at=step.finished_at,
        duration_ms=_duration_ms(step.started_at, step.finished_at),
        error=error,
    )


def _done_output(step: AgentStep | None) -> dict[str, Any] | None:
    """The saved output of a finished step, or None."""
    if step is None or step.state != StepState.DONE or not step.output:
        return None
    return step.output


def _classification(step: AgentStep | None) -> ClassificationResult | None:
    output = _done_output(step)
    if output is None:
        return None
    try:
        return ClassificationResult.model_validate(output)
    except ValidationError:
        return None  # an old or damaged row: show the trace without it


def _articles(step: AgentStep | None) -> list[FoundArticle]:
    output = _done_output(step)
    if output is None:
        return []
    try:
        return [FoundArticle.model_validate(item) for item in output.get("articles", [])]
    except ValidationError:
        return []


def _draft(step: AgentStep | None) -> TraceDraftOut | None:
    output = _done_output(step)
    if output is None:
        return None
    try:
        return TraceDraftOut.model_validate(output)
    except ValidationError:
        return None


def _percent(value: float) -> str:
    return f"{value:.0%}"


def _escalation_reason(
    classification: ClassificationResult | None, draft: TraceDraftOut | None
) -> str:
    """Why a finished run went to a person, in the same order the Flow checks it."""
    if classification is None:
        return (
            "The Classifier's answer did not fit the allowed labels, so the AI did not guess. "
            "A person takes over."
        )
    if classification.priority == TicketPriority.URGENT:
        return (
            "The Classifier rated the ticket Urgent. Urgent tickets always go to a person, "
            "so the AI did not search the knowledge base or write a draft."
        )
    threshold = settings.confidence_threshold
    if classification.confidence < threshold:
        return (
            f"The Classifier's confidence ({_percent(classification.confidence)}) is below the "
            f"{_percent(threshold)} threshold, so the AI did not guess. A person takes over."
        )
    if draft is not None and not draft.grounded:
        return (
            "The Reply Writer's draft did not cite an article from the search results, so it "
            "was not used. A person takes over."
        )
    return "The run was escalated to a person."


def _drafted_reason(
    classification: ClassificationResult | None,
    articles: list[FoundArticle],
    draft: TraceDraftOut | None,
) -> str:
    confidence = _percent(classification.confidence) if classification else "unknown"
    cited = len(draft.source_article_ids) if draft else 0
    return (
        f"The Classifier's confidence ({confidence}) meets the "
        f"{_percent(settings.confidence_threshold)} threshold and the priority is not Urgent, so "
        f"the AI searched the knowledge base ({len(articles)} article(s) found) and wrote a draft "
        f"citing {cited} of them. A person reviews it before anything is sent."
    )


def _decision(
    run: AiRun,
    classification: ClassificationResult | None,
    articles: list[FoundArticle],
    draft: TraceDraftOut | None,
) -> TraceDecisionOut:
    """Outcome + explanation of the run (QUEUED / RUNNING, FAILED, escalated or drafted)."""
    if run.status in (RunStatus.QUEUED, RunStatus.RUNNING):
        return TraceDecisionOut(
            outcome=TraceOutcome.RUNNING, reason="The AI is still working on this ticket."
        )
    if run.status == RunStatus.FAILED:
        error = run.error_message or "unknown error"
        return TraceDecisionOut(
            outcome=TraceOutcome.FAILED,
            reason=f"The run stopped with an error ({error}). Nothing was saved; "
            "Retry AI starts a new run.",
        )
    if run.escalated:
        return TraceDecisionOut(
            outcome=TraceOutcome.ESCALATED, reason=_escalation_reason(classification, draft)
        )
    return TraceDecisionOut(
        outcome=TraceOutcome.DRAFTED, reason=_drafted_reason(classification, articles, draft)
    )


def get_ai_trace(db: Session, ticket_id: int) -> AiTraceOut:
    """How the AI handled the ticket's latest run, or an empty trace when it never ran.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Steps in pipeline order with timing and error type; the Classifier, KB
    Searcher and Reply Writer outputs; and the decision with a plain-language reason. The
    reason uses the current CONFIDENCE_THRESHOLD. 404 for an unknown ticket.
    """
    if db.scalar(select(Ticket.id).where(Ticket.id == ticket_id)) is None:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    run = db.scalars(
        select(AiRun).where(AiRun.ticket_id == ticket_id).order_by(AiRun.id.desc()).limit(1)
    ).first()
    threshold = settings.confidence_threshold
    if run is None:
        return AiTraceOut(
            run=None,
            decision=None,
            confidence_threshold=threshold,
            steps=[],
            classification=None,
            articles=[],
            draft=None,
        )

    by_agent = {step.agent: step for step in run.steps}
    classification = _classification(by_agent.get(AgentName.CLASSIFIER))
    articles = _articles(by_agent.get(AgentName.KB_SEARCHER))
    draft = _draft(by_agent.get(AgentName.REPLY_WRITER))
    return AiTraceOut(
        run=TraceRunOut.model_validate(run),
        decision=_decision(run, classification, articles, draft),
        confidence_threshold=threshold,
        steps=[_step_out(by_agent[agent]) for agent in AGENT_ORDER if agent in by_agent],
        classification=classification,
        articles=articles,
        draft=draft,
    )
