from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.api.deps import DbSession
from app.schemas.common import HealthResponse
from app.utils.db import is_database_up

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "Database is not reachable"}},
)
def health(db: DbSession):
    if is_database_up(db):
        return HealthResponse(status="ok", db="ok")
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=HealthResponse(status="error", db="error").model_dump(),
    )
