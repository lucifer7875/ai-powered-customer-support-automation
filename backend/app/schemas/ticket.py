"""Request and response schemas for tickets."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import Sentiment, TicketCategory, TicketPriority, TicketStatus
from app.schemas.common import BaseSchema, SortOrder


class TicketCreate(BaseModel):
    """Body of `POST /api/tickets` (the web form).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Customer fields only; status and AI fields are set by the server.
    """

    # Unknown fields (e.g. "status") are rejected, and spaces around text are trimmed.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    customer_name: str = Field(min_length=1, max_length=120)
    customer_email: EmailStr = Field(max_length=254)
    subject: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=10, max_length=5000)


class TicketSort(StrEnum):
    """Allowed values of the `sort` query param (allowlist, never a raw column name).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description created_at, priority or status.
    """

    CREATED_AT = "created_at"
    PRIORITY = "priority"
    STATUS = "status"


class TicketListQuery(BaseModel):
    """Filters and sort for `GET /api/tickets` (paging comes from `Pagination`).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Optional status / category / priority filters, free-text `q`, sort and order.
    """

    status: TicketStatus | None = None
    category: TicketCategory | None = None
    priority: TicketPriority | None = None
    q: str | None = Field(default=None, max_length=200, description="Search in subject and body")
    sort: TicketSort = TicketSort.CREATED_AT
    order: SortOrder = SortOrder.DESC


class TicketListItemOut(BaseSchema):
    """One row of the ticket list.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Fields shown in the list table; category and priority are null until classified.
    """

    id: int
    customer_name: str
    customer_email: str
    subject: str
    status: TicketStatus
    category: TicketCategory | None
    priority: TicketPriority | None
    created_at: datetime


class TicketOut(TicketListItemOut):
    """Full ticket for the detail page.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description List fields plus body and AI classification (run, reply, sources come in Phase 4).
    """

    body: str
    sentiment: Sentiment | None
    confidence: float | None
    classification_reasoning: str | None
    updated_at: datetime
