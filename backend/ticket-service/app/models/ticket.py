"""Ticket model: a customer request plus its AI classification."""

from typing import TYPE_CHECKING

from sqlalchemy import Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.db.types import str_enum
from app.models.enums import Sentiment, TicketCategory, TicketPriority, TicketStatus

# Imports only for type hints; at runtime SQLAlchemy resolves the class names itself.
if TYPE_CHECKING:
    from app.models.ai_run import AiRun
    from app.models.reply import Reply


class Ticket(Base, TimestampMixin):
    """A support ticket created from the web form.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Customer message, lifecycle status and AI classification (null until the run ends).
    """

    __tablename__ = "tickets"
    # created_at is used for the default list sort.
    __table_args__ = (Index(None, "created_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_email: Mapped[str] = mapped_column(String(254))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[TicketStatus] = mapped_column(
        str_enum(TicketStatus), default=TicketStatus.NEW, index=True
    )

    # Set by the Classifier agent.
    category: Mapped[TicketCategory | None] = mapped_column(str_enum(TicketCategory), index=True)
    priority: Mapped[TicketPriority | None] = mapped_column(str_enum(TicketPriority), index=True)
    sentiment: Mapped[Sentiment | None] = mapped_column(str_enum(Sentiment))
    confidence: Mapped[float | None]
    classification_reasoning: Mapped[str | None] = mapped_column(Text)
    # What the reviewer wrote to the customer when resolving (emailed); null = the plain note.
    resolution_message: Mapped[str | None] = mapped_column(Text)

    runs: Mapped[list["AiRun"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", passive_deletes=True
    )
    replies: Mapped[list["Reply"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", passive_deletes=True
    )
