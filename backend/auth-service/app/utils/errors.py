"""Helpers to build the standard error response: {code, message, field_errors, request_id}."""

from collections.abc import Sequence
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse

from app.utils.request import REQUEST_ID_HEADER, get_request_id

# Request parts that FastAPI puts first in an error location, e.g. ("body", "email")
_LOCATION_PREFIXES = {"body", "query", "path", "header", "cookie"}


def error_response(
    request: Request,
    *,
    status_code: int,
    code: str,
    message: str,
    field_errors: dict[str, str] | None = None,
) -> JSONResponse:
    request_id = get_request_id(request)
    headers = {REQUEST_ID_HEADER: request_id} if request_id else None
    return JSONResponse(
        status_code=status_code,
        content={
            "code": code,
            "message": message,
            "field_errors": field_errors or {},
            "request_id": request_id,
        },
        headers=headers,
    )


def validation_errors_to_dict(errors: Sequence[Any]) -> dict[str, str]:
    """Convert FastAPI / Pydantic errors into {"field": "message"}.

    ("body", "email") -> "email", ("body", "items", 0, "name") -> "items.0.name".
    Only the first message per field is kept.
    """
    field_errors: dict[str, str] = {}
    for error in errors:
        location = list(error.get("loc", []))
        if location and location[0] in _LOCATION_PREFIXES:
            location = location[1:]
        field = ".".join(str(part) for part in location) or "__root__"
        field_errors.setdefault(field, error.get("msg", "Invalid value"))
    return field_errors
