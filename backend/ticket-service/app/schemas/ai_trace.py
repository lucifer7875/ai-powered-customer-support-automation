"""Response of `GET /api/tickets/{id}/ai-trace`: what each agent produced and why the run ended
the way it did. Read only; built from the saved run and its step outputs."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel

from app.agents.outputs import ClassificationResult, FoundArticle
from app.models.enums import AgentName, RunStatus, StepState
from app.schemas.common import BaseSchema


class TraceOutcome(StrEnum):
    """How the latest run ended, in words the reviewer understands."""

    RUNNING = "RUNNING"  # queued or still working
    DRAFTED = "DRAFTED"  # a grounded draft waits for review
    ESCALATED = "ESCALATED"  # a person must answer
    FAILED = "FAILED"  # the run stopped with an error; Retry AI starts a new one


class TraceDecisionOut(BaseModel):
    """The routing decision and the server's explanation of it."""

    outcome: TraceOutcome
    reason: str


class TraceStepOut(BaseSchema):
    """One agent step: state, timing and the error type when it failed."""

    agent: AgentName
    state: StepState
    started_at: datetime | None
    finished_at: datetime | None
    duration_ms: int | None
    error: str | None


class TraceRunOut(BaseSchema):
    """The run the trace describes (always the ticket's latest run)."""

    id: int
    status: RunStatus
    started_at: datetime | None
    finished_at: datetime | None
    duration_ms: int | None
    error_message: str | None


class TraceDraftOut(BaseModel):
    """What the Reply Writer produced, also when the draft was not used (not grounded)."""

    body: str
    source_article_ids: list[int]
    grounded: bool


class AiTraceOut(BaseModel):
    """How the AI handled the ticket's latest run (the "How the AI decided" panel).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description `run` is null for a ticket that never ran; the other fields are then empty.
    `confidence_threshold` is the current `CONFIDENCE_THRESHOLD` setting.
    """

    run: TraceRunOut | None
    decision: TraceDecisionOut | None
    confidence_threshold: float
    steps: list[TraceStepOut]
    classification: ClassificationResult | None
    articles: list[FoundArticle]
    draft: TraceDraftOut | None
