"""Ticket endpoints: create, list, get, delete (`/api/tickets`)."""

from typing import Annotated, Any

from fastapi import APIRouter, Query, status

from app.api.deps import DbSession, IdPath, Pagination
from app.models.ticket import Ticket
from app.schemas.common import ErrorResponse, Page
from app.schemas.ticket import TicketCreate, TicketListItemOut, TicketListQuery, TicketOut
from app.services import ticket_service

router = APIRouter()

_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorResponse, "description": "Ticket not found"}
}


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def create_ticket(payload: TicketCreate, db: DbSession) -> Ticket:
    """Create a ticket from the web form.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Returns the new ticket (201) with status NEW.
    """
    return ticket_service.create_ticket(db, payload)


@router.get("", response_model=Page[TicketListItemOut])
def list_tickets(
    db: DbSession,
    pagination: Pagination,
    filters: Annotated[TicketListQuery, Query()],
) -> dict:
    """List tickets with filters, sort and paging.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Query params: status, category, priority, q, sort, order, page, page_size.
    """
    return ticket_service.list_tickets(db, filters, pagination)


@router.get("/{ticket_id}", response_model=TicketOut, responses=_NOT_FOUND)
def get_ticket(ticket_id: IdPath, db: DbSession) -> Ticket:
    """Get one ticket.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Ticket detail, 404 when the id does not exist.
    """
    return ticket_service.get_ticket(db, ticket_id)


@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
def delete_ticket(ticket_id: IdPath, db: DbSession) -> None:
    """Delete one ticket and everything linked to it.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 204 with no body, 404 when the id does not exist.
    """
    ticket_service.delete_ticket(db, ticket_id)
