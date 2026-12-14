"""Pagination helpers for list endpoints.

Usage in a route:
    @router.get("", response_model=Page[TicketOut])
    def list_tickets(db: DbSession, pagination: Pagination):
        stmt = select(Ticket).order_by(Ticket.created_at.desc())
        return paginate(db, stmt, pagination)
"""

from dataclasses import dataclass
from typing import Any

from fastapi import Query
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


@dataclass
class PageParams:
    page: int
    page_size: int

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def get_page_params(
    page: int = Query(1, ge=1, description="Page number, starts at 1"),
    page_size: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE, description="Items per page"),
) -> PageParams:
    return PageParams(page=page, page_size=page_size)


def paginate(db: Session, stmt: Select, params: PageParams) -> dict[str, Any]:
    """Run `stmt` for one page and return the data for a `Page[...]` response."""
    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = db.scalar(count_stmt) or 0
    items = db.scalars(stmt.offset(params.offset).limit(params.page_size)).all()
    return {
        "items": items,
        "total": total,
        "page": params.page,
        "page_size": params.page_size,
    }
