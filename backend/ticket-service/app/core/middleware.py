"""HTTP middleware: request id, request body size limit and access log."""

import logging
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.utils.errors import error_response
from app.utils.request import REQUEST_ID_HEADER, new_request_id

logger = logging.getLogger("app.request")


def body_too_large(request: Request) -> JSONResponse | None:
    """413 / 411 answer for a body we will not read, else None (BE-014).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Checked from the headers, before the body is read: Content-Length above
    MAX_REQUEST_BODY_BYTES -> 413; a streamed body without Content-Length -> 411 (browsers always
    send the length, so only odd clients see it).
    """
    length = request.headers.get("content-length")
    if length is None:
        if "chunked" in request.headers.get("transfer-encoding", "").lower():
            return error_response(
                request,
                status_code=411,
                code="LENGTH_REQUIRED",
                message="Send the request body with a Content-Length header.",
            )
        return None
    if not length.isdigit() or int(length) > settings.max_request_body_bytes:
        return error_response(
            request,
            status_code=413,
            code="PAYLOAD_TOO_LARGE",
            message="The request body is too large.",
        )
    return None


def register_middleware(app: FastAPI) -> None:
    @app.middleware("http")
    async def request_id_and_log(request: Request, call_next):
        # Reuse the caller's id if it sent one, so logs can be matched across services
        request_id = request.headers.get(REQUEST_ID_HEADER) or new_request_id()
        request.state.request_id = request_id

        start = time.perf_counter()
        response = body_too_large(request) or await call_next(request)
        duration_ms = (time.perf_counter() - start) * 1000

        response.headers[REQUEST_ID_HEADER] = request_id
        logger.info(
            "%s %s -> %s (%.1f ms) request_id=%s",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
            request_id,
        )
        return response
