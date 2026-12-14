"""Dashboard analytics endpoint (`/api/analytics`)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import DbSession, require_permission
from app.schemas.analytics import AnalyticsQuery, AnalyticsSummaryOut
from app.services import analytics_service

router = APIRouter()


@router.get(
    "/summary",
    response_model=AnalyticsSummaryOut,
    dependencies=[Depends(require_permission("dashboard.view"))],
)
def get_summary(
    db: DbSession,
    filters: Annotated[AnalyticsQuery, Query()],
) -> AnalyticsSummaryOut:
    """Every dashboard number in one call.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Optional `from` / `to` UTC dates (inclusive). Needs `dashboard.view`.
    """
    return analytics_service.get_summary(db, filters)
