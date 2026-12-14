"""Helpers for the request id that is attached to every request and error response."""

import uuid

from fastapi import Request

REQUEST_ID_HEADER = "X-Request-ID"


def new_request_id() -> str:
    return uuid.uuid4().hex


def get_request_id(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)
