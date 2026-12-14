"""Ticket business logic: create, list, get and delete."""

from typing import Any

from sqlalchemy import ColumnElement, case, or_, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.models.enums import TicketPriority, TicketStatus
from app.models.ticket import Ticket
from app.schemas.common import SortOrder
from app.schemas.ticket import TicketCreate, TicketListQuery, TicketSort
from app.utils.db import get_or_404
from app.utils.pagination import PageParams, paginate

# Enum values are stored as text, so sorting by the text would give HIGH < LOW < MEDIUM < URGENT.
# These ranks give the real order. Unclassified tickets (priority NULL) rank 0.
_PRIORITY_RANK = {
    TicketPriority.LOW: 1,
    TicketPriority.MEDIUM: 2,
    TicketPriority.HIGH: 3,
    TicketPriority.URGENT: 4,
}
_STATUS_RANK = {
    TicketStatus.NEW: 1,
    TicketStatus.AI_DRAFTED: 2,
    TicketStatus.ESCALATED: 3,
    TicketStatus.APPROVED: 4,
    TicketStatus.REJECTED: 5,
    TicketStatus.RESOLVED: 6,
}

# Allowlist: the `sort` query param can only pick one of these expressions.
_SORT_COLUMNS: dict[TicketSort, InstrumentedAttribute[Any] | ColumnElement[Any]] = {
    TicketSort.CREATED_AT: Ticket.created_at,
    TicketSort.PRIORITY: case(_PRIORITY_RANK, value=Ticket.priority, else_=0),
    TicketSort.STATUS: case(_STATUS_RANK, value=Ticket.status, else_=0),
}


def create_ticket(db: Session, data: TicketCreate) -> Ticket:
    """Save a new ticket with status NEW.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Stores the customer's ticket; the AI run is started here from Phase 4 (BE-009).
    """
    ticket = Ticket(**data.model_dump())
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


def list_tickets(db: Session, filters: TicketListQuery, pagination: PageParams) -> dict[str, Any]:
    """One page of tickets, filtered and sorted.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Filters by status / category / priority / text, sorts by an allowlisted column.
    """
    stmt = select(Ticket)

    if filters.status:
        stmt = stmt.where(Ticket.status == filters.status)
    if filters.category:
        stmt = stmt.where(Ticket.category == filters.category)
    if filters.priority:
        stmt = stmt.where(Ticket.priority == filters.priority)
    if filters.q:
        # autoescape=True makes "%" and "_" in the search text match literally.
        stmt = stmt.where(
            or_(
                Ticket.subject.icontains(filters.q, autoescape=True),
                Ticket.body.icontains(filters.q, autoescape=True),
            )
        )

    sort_column = _SORT_COLUMNS[filters.sort]
    if filters.order == SortOrder.ASC:
        # id as tie-breaker keeps pages stable when sort values are equal.
        stmt = stmt.order_by(sort_column.asc(), Ticket.id.asc())
    else:
        stmt = stmt.order_by(sort_column.desc(), Ticket.id.desc())

    return paginate(db, stmt, pagination)


def get_ticket(db: Session, ticket_id: int) -> Ticket:
    """Load one ticket or raise NotFoundError (404).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Ticket by id.
    """
    return get_or_404(db, Ticket, ticket_id, name="Ticket")


def delete_ticket(db: Session, ticket_id: int) -> None:
    """Delete a ticket with its runs, steps and replies.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Removes the ticket; the database cascades to ai_runs, agent_steps and replies.
    """
    ticket = get_or_404(db, Ticket, ticket_id, name="Ticket")
    db.delete(ticket)
    db.commit()
