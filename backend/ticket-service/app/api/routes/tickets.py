"""Ticket endpoints (`/api/tickets`): CRUD, live status and review actions. Each needs a right."""

from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, status

from app.api.deps import DbSession, IdPath, Pagination, require_permission
from app.schemas.ai_trace import AiTraceOut
from app.schemas.common import ErrorResponse, Page
from app.schemas.ticket import (
    ApproveRequest,
    RejectRequest,
    ResolveRequest,
    TicketCreate,
    TicketDetailOut,
    TicketListItemOut,
    TicketListQuery,
    TicketStatusOut,
)
from app.services import ai_trace_service, customer_email, runner, ticket_service
from app.services.customer_email import CustomerEmail
from app.utils.request import get_request_id

router = APIRouter()

_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorResponse, "description": "Ticket not found"}
}
_REVIEW_ERRORS: dict[int | str, dict[str, Any]] = {
    **_NOT_FOUND,
    409: {"model": ErrorResponse, "description": "Not allowed in the ticket's current status"},
}


def _customer(ticket: TicketDetailOut) -> CustomerEmail:
    """Plain values for a customer email (the background task runs after the session closes)."""
    return CustomerEmail(
        ticket_id=ticket.id,
        to=ticket.customer_email,
        name=ticket.customer_name,
        subject=ticket.subject,
    )


@router.post(
    "",
    response_model=TicketDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("tickets.create"))],
)
def create_ticket(
    payload: TicketCreate, db: DbSession, background_tasks: BackgroundTasks, request: Request
) -> TicketDetailOut:
    """Create a ticket from the web form and start the AI pipeline in the background.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-22
    @description Returns at once (201): ticket NEW with a QUEUED run. Poll
    `GET /api/tickets/{id}/status` for progress. Needs `tickets.create`. The request id goes to
    the job, so its log lines can be matched with this call. The customer is emailed that the
    request was received.
    """
    ticket = ticket_service.create_ticket(db, payload)
    run = runner.start_run(db, ticket)
    detail = ticket_service.build_detail(db, ticket)
    background_tasks.add_task(customer_email.send_ticket_received, _customer(detail))
    background_tasks.add_task(runner.run_pipeline, run.id, get_request_id(request))
    return detail


@router.get(
    "",
    response_model=Page[TicketListItemOut],
    dependencies=[Depends(require_permission("tickets.view"))],
)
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
    Needs `tickets.view`.
    """
    return ticket_service.list_tickets(db, filters, pagination)


@router.get(
    "/{ticket_id}",
    response_model=TicketDetailOut,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("tickets.view"))],
)
def get_ticket(ticket_id: IdPath, db: DbSession) -> TicketDetailOut:
    """Get one ticket with its latest run, reply and sources.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-21
    @description 404 when the id does not exist. Needs `tickets.view`.
    """
    return ticket_service.get_ticket_detail(db, ticket_id)


@router.get(
    "/{ticket_id}/status",
    response_model=TicketStatusOut,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("tickets.view"))],
)
def get_ticket_status(ticket_id: IdPath, db: DbSession) -> TicketStatusOut:
    """Live progress of the AI run, for polling every 2-3 s (BE-010).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Ticket status, latest run and its steps (no outputs). Needs `tickets.view`.
    """
    return ticket_service.get_status(db, ticket_id)


@router.get(
    "/{ticket_id}/ai-trace",
    response_model=AiTraceOut,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("tickets.view"))],
)
def get_ai_trace(ticket_id: IdPath, db: DbSession) -> AiTraceOut:
    """How the AI handled the latest run: agent outputs and the routing decision.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Read only, for the "How the AI decided" panel. Needs `tickets.view`.
    """
    return ai_trace_service.get_ai_trace(db, ticket_id)


@router.post(
    "/{ticket_id}/approve",
    response_model=TicketDetailOut,
    responses=_REVIEW_ERRORS,
    dependencies=[Depends(require_permission("tickets.review"))],
)
def approve_ticket(
    ticket_id: IdPath,
    db: DbSession,
    background_tasks: BackgroundTasks,
    payload: ApproveRequest | None = None,
) -> TicketDetailOut:
    """Approve the AI draft, optionally edited (BE-011), and email it to the customer.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-22
    @description Body `{body?}`; a changed body sets `edited=true`. Only from AI_DRAFTED (409).
    The final reply is emailed to the customer after the save. Needs `tickets.review`.
    """
    detail = ticket_service.approve(db, ticket_id, payload or ApproveRequest())
    if detail.reply is not None and detail.reply.final_body:
        background_tasks.add_task(
            customer_email.send_reply, _customer(detail), detail.reply.final_body
        )
    return detail


@router.post(
    "/{ticket_id}/reject",
    response_model=TicketDetailOut,
    responses=_REVIEW_ERRORS,
    dependencies=[Depends(require_permission("tickets.review"))],
)
def reject_ticket(ticket_id: IdPath, db: DbSession, payload: RejectRequest) -> TicketDetailOut:
    """Reject the AI draft with a reason of 5-500 characters (BE-011).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Only from AI_DRAFTED (409). Needs `tickets.review`.
    """
    return ticket_service.reject(db, ticket_id, payload)


@router.post(
    "/{ticket_id}/resolve",
    response_model=TicketDetailOut,
    responses=_REVIEW_ERRORS,
    dependencies=[Depends(require_permission("tickets.review"))],
)
def resolve_ticket(
    ticket_id: IdPath,
    db: DbSession,
    background_tasks: BackgroundTasks,
    payload: ResolveRequest | None = None,
) -> TicketDetailOut:
    """Close the ticket (BE-011) and email the customer.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-22
    @description Body `{message?}`. Only from APPROVED, REJECTED or ESCALATED (409). The customer
    gets the message when one is written, else a short "resolved" email. Needs `tickets.review`.
    """
    detail = ticket_service.resolve(db, ticket_id, payload or ResolveRequest())
    background_tasks.add_task(
        customer_email.send_resolved, _customer(detail), detail.resolution_message
    )
    return detail


@router.post(
    "/{ticket_id}/rerun",
    response_model=TicketDetailOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses=_REVIEW_ERRORS,
    dependencies=[Depends(require_permission("tickets.review"))],
)
def rerun_ticket(
    ticket_id: IdPath, db: DbSession, background_tasks: BackgroundTasks, request: Request
) -> TicketDetailOut:
    """Run the AI pipeline again after a failed run (BE-014).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description 202 with the ticket and its new QUEUED run; poll `/status` as after create.
    Only when the latest run is FAILED (409 RERUN_NOT_ALLOWED). Needs `tickets.review`.
    """
    run = ticket_service.rerun(db, ticket_id)
    background_tasks.add_task(runner.run_pipeline, run.id, get_request_id(request))
    return ticket_service.get_ticket_detail(db, ticket_id)


@router.delete(
    "/{ticket_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("tickets.delete"))],
)
def delete_ticket(ticket_id: IdPath, db: DbSession) -> None:
    """Delete one ticket and everything linked to it.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 204 with no body, 404 when the id does not exist. Needs `tickets.delete`.
    """
    ticket_service.delete_ticket(db, ticket_id)
