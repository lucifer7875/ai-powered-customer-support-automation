"""Application errors.

Raise these from routes or services. The handlers in error_handlers.py turn them into the
standard error response: {code, message, field_errors, request_id}.
"""


class AppError(Exception):
    status_code = 400
    code = "BAD_REQUEST"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        field_errors: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if code:
            self.code = code
        self.field_errors = field_errors or {}


class UnauthorizedError(AppError):
    """No valid login: the access token is missing, invalid or expired."""

    status_code = 401
    code = "UNAUTHENTICATED"


class ForbiddenError(AppError):
    """Logged in, but the user's role does not have the needed right."""

    status_code = 403
    code = "FORBIDDEN"


class NotFoundError(AppError):
    status_code = 404
    code = "NOT_FOUND"


class ConflictError(AppError):
    status_code = 409
    code = "CONFLICT"


class ValidationError(AppError):
    status_code = 422
    code = "VALIDATION_ERROR"


class ServiceUnavailableError(AppError):
    status_code = 503
    code = "SERVICE_UNAVAILABLE"


class EmbeddingError(AppError):
    """The embedding service (Voyage AI) failed or is not configured."""

    status_code = 502
    code = "EMBEDDING_FAILED"


class InvalidStatusTransitionError(ConflictError):
    """The ticket's current status does not allow this action (e.g. approve a NEW ticket)."""

    code = "INVALID_STATUS_TRANSITION"


class DuplicateTitleError(ConflictError):
    """A knowledge base article with this title already exists."""

    code = "DUPLICATE_TITLE"


class RerunNotAllowedError(ConflictError):
    """Only a ticket whose latest AI run failed can be run again (BE-014)."""

    code = "RERUN_NOT_ALLOWED"
