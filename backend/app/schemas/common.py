"""Schemas shared by every feature."""

from pydantic import BaseModel, ConfigDict


class BaseSchema(BaseModel):
    """Base for response schemas, allows building them from SQLAlchemy objects."""

    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseSchema):
    """Standard list response. Build it with app.utils.pagination.paginate()."""

    items: list[T]
    total: int
    page: int
    page_size: int


class ErrorResponse(BaseModel):
    """Shape of every error response (used for OpenAPI docs)."""

    code: str
    message: str
    field_errors: dict[str, str] = {}
    request_id: str | None = None


class HealthResponse(BaseModel):
    status: str
    db: str
