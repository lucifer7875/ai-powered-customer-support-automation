"""Retries for LLM calls that failed for a passing reason: timeout, rate limit or server error."""

import logging
import time
from collections.abc import Callable

from app.core.config import settings

logger = logging.getLogger(__name__)

# HTTP codes worth another try: request timeout, rate limit, server errors.
TRANSIENT_STATUS = {408, 429, 500, 502, 503, 504}
# Error class names used by the provider SDKs (openai, google-genai, httpx) for the same cases.
TRANSIENT_NAMES = ("Timeout", "RateLimit", "ServiceUnavailable", "InternalServer", "APIConnection")


def is_transient(error: Exception) -> bool:
    """True when the same LLM call may work a moment later.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Looks at the HTTP status the SDK error carries (`status_code` or `code`) and at
    the error class name, so it works for every provider without importing their SDKs.
    """
    if isinstance(error, TimeoutError | ConnectionError):
        return True
    for attribute in ("status_code", "code"):
        value = getattr(error, attribute, None)
        # Some SDKs use `code` for text ("invalid_api_key"): only whole numbers are HTTP codes.
        if isinstance(value, int) and value in TRANSIENT_STATUS:
            return True
    name = type(error).__name__
    return any(part in name for part in TRANSIENT_NAMES)


def call_with_retries[T](
    work: Callable[[], T],
    label: str,
    sleep: Callable[[float], None] = time.sleep,
) -> T:
    """Run `work`; after a transient error wait 2 s, 4 s, ... and try again (BE-014).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description At most LLM_MAX_RETRIES extra tries, waits LLM_RETRY_BASE_SECONDS * 2^n. Other
    errors (bad output, missing key) are raised at once. `sleep` is replaceable in tests.
    """
    attempt = 0
    while True:
        try:
            return work()
        except Exception as error:
            if attempt >= settings.llm_max_retries or not is_transient(error):
                raise
            wait = settings.llm_retry_base_seconds * (2**attempt)
            attempt += 1
            # Only the error type: SDK messages can quote the prompt (ticket text).
            logger.warning(
                "%s: %s, retry %s/%s in %.0f s",
                label,
                type(error).__name__,
                attempt,
                settings.llm_max_retries,
                wait,
            )
            sleep(wait)
