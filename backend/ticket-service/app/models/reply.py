"""AI draft reply and the human review of it."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.db.types import json_type, str_enum
from app.models.enums import ReviewAction

if TYPE_CHECKING:
    from app.models.ticket import Ticket


class Reply(Base, TimestampMixin):
    """Draft reply written by the AI, plus what the reviewer did with it.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Draft text, cited KB article ids, final text, edited flag and review result.
    """

    __tablename__ = "replies"

    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id", ondelete="CASCADE"), index=True)
    # Kept when a run is deleted, so the reviewed reply stays.
    run_id: Mapped[int | None] = mapped_column(ForeignKey("ai_runs.id", ondelete="SET NULL"))
    draft_body: Mapped[str] = mapped_column(Text)
    final_body: Mapped[str | None] = mapped_column(Text)
    # Plain list of ids (no foreign key): deleting a KB article keeps old citations.
    source_article_ids: Mapped[list[int]] = mapped_column(json_type(), default=list)
    edited: Mapped[bool] = mapped_column(default=False)
    review_action: Mapped[ReviewAction | None] = mapped_column(str_enum(ReviewAction))
    reject_reason: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    ticket: Mapped["Ticket"] = relationship(back_populates="replies")
