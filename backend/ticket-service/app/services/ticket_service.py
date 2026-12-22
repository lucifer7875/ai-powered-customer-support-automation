"""Ticket business logic: create, list, get, delete, live status and the review actions."""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import ColumnElement, case, or_, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.core.exceptions import ConflictError, NotFoundError, RerunNotAllowedError
from app.models.ai_run import AgentStep, AiRun
from app.models.enums import AgentName, ReviewAction, RunStatus, TicketPriority, TicketStatus
from app.models.kb_article import KbArticle
from app.models.reply import Reply
from app.models.ticket import Ticket
from app.schemas.common import SortOrder
from app.schemas.ticket import (
    ApproveRequest,
    RejectRequest,
    ReplyOut,
    ResolveRequest,
    RunOut,
    RunStatusOut,
    SourceOut,
    StepStatusOut,
    TicketCreate,
    TicketDetailOut,
    TicketListItemOut,
    TicketListQuery,
    TicketOut,
    TicketSort,
    TicketStatusOut,
)
from app.services import runner
from app.services.runner import AGENT_ORDER
from app.services.ticket_status import ReviewStep, next_status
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
    @description Stores the customer's ticket. The route then starts the AI run (runner.py).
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
    @updated 2026-12-22
    @description Filters by status / category / priority / text, sorts by an allowlisted column.
    Each row also gets the status of its latest AI run (one extra query per page, FE-010).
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

    page = paginate(db, stmt, pagination)
    run_status = _latest_run_status(db, [ticket.id for ticket in page["items"]])
    rows = []
    for ticket in page["items"]:
        row = TicketListItemOut.model_validate(ticket)
        row.latest_run_status = run_status.get(ticket.id)
        rows.append(row)
    page["items"] = rows
    return page


def _latest_run_status(db: Session, ticket_ids: list[int]) -> dict[int, RunStatus]:
    """Ticket id -> status of its newest run, for the tickets of one list page."""
    if not ticket_ids:
        return {}
    stmt = (
        select(AiRun.ticket_id, AiRun.status)
        .where(AiRun.ticket_id.in_(ticket_ids))
        .order_by(AiRun.id)
    )
    latest: dict[int, RunStatus] = {}
    for ticket_id, status in db.execute(stmt):
        latest[ticket_id] = status  # ordered by id, so the newest run is written last
    return latest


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


def _latest_run(db: Session, ticket_id: int) -> AiRun | None:
    stmt = select(AiRun).where(AiRun.ticket_id == ticket_id).order_by(AiRun.id.desc()).limit(1)
    return db.scalars(stmt).first()


def _latest_reply(db: Session, ticket_id: int) -> Reply | None:
    stmt = select(Reply).where(Reply.ticket_id == ticket_id).order_by(Reply.id.desc()).limit(1)
    return db.scalars(stmt).first()


def _search_scores(db: Session, run_id: int | None) -> dict[int, float]:
    """Article id -> score, from the KB Searcher step output of the run that wrote the draft."""
    if run_id is None:
        return {}
    step = db.scalars(
        select(AgentStep).where(
            AgentStep.run_id == run_id, AgentStep.agent == AgentName.KB_SEARCHER
        )
    ).first()
    scores: dict[int, float] = {}
    if step is None or not step.output:
        return scores
    for article in step.output.get("articles", []):
        scores[int(article["id"])] = float(article["score"])
    return scores


def _sources(db: Session, reply: Reply | None) -> list[SourceOut]:
    """The cited articles with their current title; deleted articles keep their id."""
    if reply is None or not reply.source_article_ids:
        return []
    ids = list(reply.source_article_ids)
    rows = db.execute(select(KbArticle.id, KbArticle.title).where(KbArticle.id.in_(ids)))
    titles = {row.id: row.title for row in rows}
    scores = _search_scores(db, reply.run_id)
    return [
        SourceOut(
            id=article_id,
            title=titles.get(article_id),
            score=scores.get(article_id),
            deleted=article_id not in titles,
        )
        for article_id in ids
    ]


def build_detail(db: Session, ticket: Ticket) -> TicketDetailOut:
    """Ticket + latest run + reply + sources, the shape of every ticket detail response.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-22
    @description Used by create, get, rerun and the review actions (BE-009, BE-011, BE-014).
    """
    run = _latest_run(db, ticket.id)
    reply = _latest_reply(db, ticket.id)
    base = TicketOut.model_validate(ticket).model_dump()
    base["latest_run_status"] = run.status if run else None
    return TicketDetailOut(
        **base,
        latest_run=RunOut.model_validate(run) if run else None,
        reply=ReplyOut.model_validate(reply) if reply else None,
        sources=_sources(db, reply),
    )


def get_ticket_detail(db: Session, ticket_id: int) -> TicketDetailOut:
    """Ticket detail or 404."""
    return build_detail(db, get_ticket(db, ticket_id))


def get_status(db: Session, ticket_id: int) -> TicketStatusOut:
    """Live progress of the latest run, without step outputs (BE-010).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Three small queries: ticket status, latest run, its steps (only the columns
    the tracker needs). Steps in pipeline order. 404 for an unknown ticket.
    """
    ticket_status = db.scalar(select(Ticket.status).where(Ticket.id == ticket_id))
    if ticket_status is None:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    run = _latest_run(db, ticket_id)
    if run is None:
        return TicketStatusOut(ticket_status=ticket_status, run=None, steps=[])

    rows = db.execute(
        select(AgentStep.agent, AgentStep.state, AgentStep.started_at, AgentStep.finished_at).where(
            AgentStep.run_id == run.id
        )
    ).all()
    by_agent = {row.agent: row for row in rows}
    steps = [
        StepStatusOut.model_validate(by_agent[agent]) for agent in AGENT_ORDER if agent in by_agent
    ]
    return TicketStatusOut(
        ticket_status=ticket_status,
        run=RunStatusOut.model_validate(run),
        steps=steps,
    )


def _ticket_for_review(db: Session, ticket_id: int) -> Ticket:
    # Row lock (PostgreSQL), so two reviewers cannot act on the same ticket at the same time.
    ticket = db.get(Ticket, ticket_id, with_for_update=True)
    if ticket is None:
        return get_ticket(db, ticket_id)  # raises the standard 404
    return ticket


def _reply_for_review(db: Session, ticket: Ticket) -> Reply:
    reply = _latest_reply(db, ticket.id)
    if reply is None:
        raise ConflictError("This ticket has no draft reply.")
    return reply


def approve(db: Session, ticket_id: int, data: ApproveRequest) -> TicketDetailOut:
    """Approve the draft, as it is or edited (BE-011).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description No body, or a body equal to the draft: final = draft, edited = false.
    A different body: final = body, edited = true. Only from AI_DRAFTED (else 409).
    """
    ticket = _ticket_for_review(db, ticket_id)
    new_status = next_status(ticket.status, ReviewStep.APPROVE)
    reply = _reply_for_review(db, ticket)
    if data.body is None or data.body == reply.draft_body.strip():
        reply.final_body = reply.draft_body
        reply.edited = False
    else:
        reply.final_body = data.body
        reply.edited = True
    reply.review_action = ReviewAction.APPROVED
    reply.reviewed_at = datetime.now(UTC)
    ticket.status = new_status
    db.commit()
    return build_detail(db, ticket)


def reject(db: Session, ticket_id: int, data: RejectRequest) -> TicketDetailOut:
    """Reject the draft with a reason (BE-011). Only from AI_DRAFTED (else 409).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Stores the reason on the reply; the ticket becomes REJECTED.
    """
    ticket = _ticket_for_review(db, ticket_id)
    new_status = next_status(ticket.status, ReviewStep.REJECT)
    reply = _reply_for_review(db, ticket)
    reply.review_action = ReviewAction.REJECTED
    reply.reject_reason = data.reason
    reply.reviewed_at = datetime.now(UTC)
    ticket.status = new_status
    db.commit()
    return build_detail(db, ticket)


def resolve(db: Session, ticket_id: int, data: ResolveRequest) -> TicketDetailOut:
    """Close a ticket (BE-011). Only from APPROVED, REJECTED or ESCALATED (else 409).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-22
    @description The ticket becomes RESOLVED; the optional message is stored as
    `resolution_message` (the route emails it to the customer).
    """
    ticket = _ticket_for_review(db, ticket_id)
    ticket.status = next_status(ticket.status, ReviewStep.RESOLVE)
    ticket.resolution_message = data.message
    db.commit()
    return build_detail(db, ticket)


def rerun(db: Session, ticket_id: int) -> AiRun:
    """Start a new AI run for a ticket whose latest run failed (BE-014).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description 409 RERUN_NOT_ALLOWED unless the latest run is FAILED (a ticket that never ran,
    or whose run is queued, running or done, is refused). The ticket row is locked, so two clicks
    cannot start two runs. The caller schedules `runner.run_pipeline(run.id)`.
    """
    ticket = _ticket_for_review(db, ticket_id)
    latest = _latest_run(db, ticket.id)
    if latest is None or latest.status != RunStatus.FAILED:
        raise RerunNotAllowedError("Only a ticket whose last AI run failed can be run again.")
    return runner.start_run(db, ticket)
