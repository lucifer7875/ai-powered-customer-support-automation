"""AI pipeline run and its per-agent steps."""

from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.db.types import json_type, str_enum
from app.models.enums import AgentName, RunStatus, StepState

if TYPE_CHECKING:
    from app.models.ticket import Ticket


class AiRun(Base, TimestampMixin):
    """One run of the AI pipeline (classify, search, write) for a ticket.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Run status, timing and error; a ticket can have several runs (rerun after failure).
    """

    __tablename__ = "ai_runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id", ondelete="CASCADE"), index=True)
    status: Mapped[RunStatus] = mapped_column(str_enum(RunStatus), default=RunStatus.QUEUED)
    error_message: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    duration_ms: Mapped[int | None]
    escalated: Mapped[bool] = mapped_column(default=False)

    ticket: Mapped["Ticket"] = relationship(back_populates="runs")
    steps: Mapped[list["AgentStep"]] = relationship(
        back_populates="run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="AgentStep.id",
    )


class AgentStep(Base, TimestampMixin):
    """Progress and output of one agent inside a run.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description One row per agent (CLASSIFIER, KB_SEARCHER, REPLY_WRITER) for the live tracker.
    """

    __tablename__ = "agent_steps"

    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("ai_runs.id", ondelete="CASCADE"), index=True)
    agent: Mapped[AgentName] = mapped_column(str_enum(AgentName))
    state: Mapped[StepState] = mapped_column(str_enum(StepState), default=StepState.PENDING)
    output: Mapped[dict[str, Any] | None] = mapped_column(json_type())
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    run: Mapped[AiRun] = relationship(back_populates="steps")
