"""Request and response schemas for tickets."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import (
    AgentName,
    ReviewAction,
    RunStatus,
    Sentiment,
    StepState,
    TicketCategory,
    TicketPriority,
    TicketStatus,
)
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
    @updated 2026-12-22
    @description Fields shown in the list table; category and priority are null until classified.
    `latest_run_status` (null when the AI never ran) lets the list flag failed runs (FE-010).
    """

    id: int
    customer_name: str
    customer_email: str
    subject: str
    status: TicketStatus
    category: TicketCategory | None
    priority: TicketPriority | None
    created_at: datetime
    latest_run_status: RunStatus | None = None


class TicketOut(TicketListItemOut):
    """Full ticket for the detail page.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-22
    @description List fields plus body, the AI classification fields (null until classified)
    and the message emailed on resolve (null when none was written).
    """

    body: str
    sentiment: Sentiment | None
    confidence: float | None
    classification_reasoning: str | None
    resolution_message: str | None
    updated_at: datetime


class RunOut(BaseSchema):
    """Latest AI run of a ticket, as shown on the detail page."""

    id: int
    status: RunStatus
    escalated: bool
    duration_ms: int | None
    error_message: str | None


class ReplyOut(BaseSchema):
    """The AI draft and what the reviewer did with it."""

    id: int
    draft_body: str
    final_body: str | None
    edited: bool
    review_action: ReviewAction | None
    reject_reason: str | None
    reviewed_at: datetime | None


class SourceOut(BaseModel):
    """A KB article the draft cites. `deleted` = the article was removed after the draft."""

    id: int
    title: str | None
    score: float | None
    deleted: bool


class TicketDetailOut(TicketOut):
    """Ticket detail with the latest run, the reply and its sources (BE-009).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Returned by create, get and the review actions. The classification is the
    flat `category` ... `classification_reasoning` fields of TicketOut.
    """

    latest_run: RunOut | None
    reply: ReplyOut | None
    sources: list[SourceOut]


class ApproveRequest(BaseModel):
    """Body of `POST /api/tickets/{id}/approve`: no body = send the draft as it is."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    body: str | None = Field(default=None, min_length=1, max_length=5000)


class RejectRequest(BaseModel):
    """Body of `POST /api/tickets/{id}/reject`."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=5, max_length=500)


class ResolveRequest(BaseModel):
    """Body of `POST /api/tickets/{id}/resolve`: an optional message emailed to the customer.

    No body (or no message) = the customer gets a short "your request is resolved" email.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    message: str | None = Field(default=None, min_length=1, max_length=5000)


class StepStatusOut(BaseSchema):
    """One agent step for the live tracker (no output, to keep polling cheap)."""

    agent: AgentName
    state: StepState
    started_at: datetime | None
    finished_at: datetime | None


class RunStatusOut(BaseSchema):
    """Run part of the status payload."""

    id: int
    status: RunStatus
    started_at: datetime | None
    finished_at: datetime | None
    duration_ms: int | None
    error_message: str | None


class TicketStatusOut(BaseModel):
    """`GET /api/tickets/{id}/status` (BE-010): small payload for polling every 2-3 s.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Steps always in pipeline order; `run` is null for a ticket that never ran.
    """

    ticket_status: TicketStatus
    run: RunStatusOut | None
    steps: list[StepStatusOut]
