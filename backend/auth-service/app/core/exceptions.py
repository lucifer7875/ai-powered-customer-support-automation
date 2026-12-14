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


class UnauthorizedError(AppError):
    """No valid login (missing, invalid or expired token, or wrong credentials)."""

    status_code = 401
    code = "UNAUTHENTICATED"


class ForbiddenError(AppError):
    """Logged in, but the user's role does not have the needed right."""

    status_code = 403
    code = "FORBIDDEN"


class LockedError(AppError):
    """Too many failed logins: the account is locked for a while."""

    status_code = 423
    code = "ACCOUNT_LOCKED"
