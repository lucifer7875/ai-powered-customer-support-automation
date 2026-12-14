"""Request and response schemas for the dashboard analytics."""

from datetime import date

from pydantic import BaseModel, Field


class AnalyticsQuery(BaseModel):
    """Optional date range for `GET /api/analytics/summary` (query params `from` and `to`).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description UTC dates, both inclusive; filters by the ticket's creation date.
    """

    # "from" is a Python keyword, so the field has another name and the param keeps "from".
    date_from: date | None = Field(default=None, alias="from", description="First day (UTC)")
    date_to: date | None = Field(default=None, alias="to", description="Last day (UTC)")


class AnalyticsSummaryOut(BaseModel):
    """Every dashboard number, computed on the server (BE-013).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Counts by category / priority / status (every enum key present), percentages
    rounded to 1 decimal, average AI time in seconds; zeros when there is no data.
    """

    total_tickets: int
    by_category: dict[str, int]
    by_priority: dict[str, int]
    by_status: dict[str, int]
    approved_without_edits_pct: float
    escalation_rate_pct: float
    avg_processing_seconds: float
    failed_runs: int
