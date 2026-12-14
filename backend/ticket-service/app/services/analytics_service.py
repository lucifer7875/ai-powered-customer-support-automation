"""Dashboard numbers (BE-013). Every rate is computed here, never in the UI."""

from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from typing import Any

from sqlalchemy import ColumnElement, Select, func, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.core.exceptions import ValidationError
from app.models import AiRun, Reply, Ticket
from app.models.enums import (
    ReviewAction,
    RunStatus,
    TicketCategory,
    TicketPriority,
    TicketStatus,
)
from app.schemas.analytics import AnalyticsQuery, AnalyticsSummaryOut


def _start_of_day(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=UTC)


def _range_conditions(query: AnalyticsQuery) -> list[ColumnElement[bool]]:
    """Conditions on the ticket's creation time; `to` is inclusive (up to the end of that day)."""
    if query.date_from and query.date_to and query.date_from > query.date_to:
        raise ValidationError(
            "The date range is not valid.",
            field_errors={"to": "Must be the same day as 'from' or later."},
        )
    conditions: list[ColumnElement[bool]] = []
    if query.date_from:
        conditions.append(Ticket.created_at >= _start_of_day(query.date_from))
    if query.date_to:
        conditions.append(Ticket.created_at < _start_of_day(query.date_to + timedelta(days=1)))
    return conditions


def _count(db: Session, stmt: Select[Any]) -> int:
    return db.scalar(stmt) or 0


def _percent(part: int, whole: int) -> float:
    # A zero denominator means "no data yet": show 0.0, never an error or NaN.
    if whole == 0:
        return 0.0
    return round(part * 100 / whole, 1)


def _count_tickets_by(
    db: Session,
    column: InstrumentedAttribute[Any],
    enum_class: type[StrEnum],
    conditions: list[ColumnElement[bool]],
) -> dict[str, int]:
    """Ticket count per enum value; every value is present, even with a count of 0."""
    counts = {member.value: 0 for member in enum_class}
    stmt = (
        select(column, func.count(Ticket.id))
        .where(column.is_not(None), *conditions)
        .group_by(column)
    )
    for value, count in db.execute(stmt):
        counts[str(value)] = count
    return counts


def _review_numbers(db: Session, conditions: list[ColumnElement[bool]]) -> float:
    """Approved replies without edits / all approved replies x 100."""
    approved = (
        select(func.count(Reply.id))
        .join(Reply.ticket)
        .where(Reply.review_action == ReviewAction.APPROVED, *conditions)
    )
    approved_total = _count(db, approved)
    approved_unedited = _count(db, approved.where(Reply.edited.is_(False)))
    return _percent(approved_unedited, approved_total)


def _run_numbers(db: Session, conditions: list[ColumnElement[bool]]) -> tuple[float, float, int]:
    """Escalation rate, average processing seconds and failed run count."""
    runs = select(func.count(AiRun.id)).join(AiRun.ticket).where(*conditions)
    done_runs = _count(db, runs.where(AiRun.status == RunStatus.DONE))
    escalated_runs = _count(
        db, runs.where(AiRun.status == RunStatus.DONE, AiRun.escalated.is_(True))
    )
    failed_runs = _count(db, runs.where(AiRun.status == RunStatus.FAILED))

    avg_ms = db.scalar(
        select(func.avg(AiRun.duration_ms))
        .join(AiRun.ticket)
        .where(AiRun.status == RunStatus.DONE, *conditions)
    )
    avg_seconds = round(float(avg_ms) / 1000, 1) if avg_ms is not None else 0.0
    return _percent(escalated_runs, done_runs), avg_seconds, failed_runs


def get_summary(db: Session, query: AnalyticsQuery) -> AnalyticsSummaryOut:
    """All dashboard metrics in one call, for tickets created in the optional date range.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Counts by category / priority / status, % approved without edits, escalation
    rate of finished runs, average AI time of finished runs, failed runs. 422 when from > to.
    """
    conditions = _range_conditions(query)
    escalation_rate, avg_seconds, failed_runs = _run_numbers(db, conditions)
    return AnalyticsSummaryOut(
        total_tickets=_count(db, select(func.count(Ticket.id)).where(*conditions)),
        by_category=_count_tickets_by(db, Ticket.category, TicketCategory, conditions),
        by_priority=_count_tickets_by(db, Ticket.priority, TicketPriority, conditions),
        by_status=_count_tickets_by(db, Ticket.status, TicketStatus, conditions),
        approved_without_edits_pct=_review_numbers(db, conditions),
        escalation_rate_pct=escalation_rate,
        avg_processing_seconds=avg_seconds,
        failed_runs=failed_runs,
    )
