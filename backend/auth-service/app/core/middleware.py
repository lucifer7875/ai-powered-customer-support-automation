"""HTTP middleware: request id and access log."""

import logging
import time

from fastapi import FastAPI, Request

from app.utils.request import REQUEST_ID_HEADER, new_request_id

logger = logging.getLogger("app.request")


def register_middleware(app: FastAPI) -> None:
    @app.middleware("http")
    async def request_id_and_log(request: Request, call_next):
        # Reuse the caller's id if it sent one, so logs can be matched across services
        request_id = request.headers.get(REQUEST_ID_HEADER) or new_request_id()
        request.state.request_id = request_id

        start = time.perf_counter()
        response = await call_next(request)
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
