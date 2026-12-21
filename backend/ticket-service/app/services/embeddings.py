"""Text embeddings from Voyage AI, used to store and search knowledge base articles."""

import logging
import time
from typing import Literal

import httpx

from app.core.config import settings
from app.core.exceptions import EmbeddingError
from app.models.kb_article import EMBEDDING_DIM

logger = logging.getLogger(__name__)

# "document" for texts we store, "query" for search text: Voyage tunes the vector for each use.
InputType = Literal["document", "query"]

TOO_MANY_REQUESTS = 429
# Wait used when a 429 has no usable Retry-After header, and the longest wait we accept.
DEFAULT_RETRY_WAIT_SECONDS = 20.0
MAX_RETRY_WAIT_SECONDS = 60.0


def _retry_wait(response: httpx.Response) -> float:
    """Seconds to wait before retrying a 429, from the Retry-After header when it is a number."""
    try:
        wait = float(response.headers.get("retry-after", DEFAULT_RETRY_WAIT_SECONDS))
    except ValueError:
        wait = DEFAULT_RETRY_WAIT_SECONDS
    return min(max(wait, 1.0), MAX_RETRY_WAIT_SECONDS)


def _post_with_retry(texts: list[str], input_type: InputType) -> httpx.Response:
    """POST to Voyage; on 429 (rate limit) wait and try again, up to EMBEDDING_MAX_RETRIES times.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Voyage accounts without a payment method allow only a few requests per minute,
    so a short wait is better than failing the ticket. Other errors are not retried.
    """
    attempt = 0
    while True:
        response = httpx.post(
            settings.voyage_api_url,
            headers={"Authorization": f"Bearer {settings.voyage_api_key}"},
            json={"input": texts, "model": settings.embedding_model, "input_type": input_type},
            timeout=settings.embedding_timeout_seconds,
        )
        if response.status_code != TOO_MANY_REQUESTS or attempt >= settings.embedding_max_retries:
            return response
        attempt += 1
        wait = _retry_wait(response)
        logger.warning("Voyage rate limit hit, retry %s in %.0fs", attempt, wait)
        time.sleep(wait)


def _request_embeddings(texts: list[str], input_type: InputType) -> list[list[float]]:
    """One call to the Voyage embeddings API; vectors come back in the order of `texts`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Raises EmbeddingError (502 EMBEDDING_FAILED) when the key is missing, the call
    fails or a vector has the wrong size. The text itself is never logged.
    """
    if not settings.voyage_api_key:
        raise EmbeddingError("Search is not set up: VOYAGE_API_KEY is missing.")
    try:
        response = _post_with_retry(texts, input_type)
        response.raise_for_status()
        rows = response.json()["data"]
        # Each row carries its input position; sort so vector i belongs to text i.
        vectors = [row["embedding"] for row in sorted(rows, key=lambda row: row["index"])]
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as exc:
        # Error type only: the response body could echo the input text.
        logger.error("Voyage embeddings call failed: %s", type(exc).__name__)
        raise EmbeddingError("Could not create embeddings. Try again in a moment.") from exc

    if len(vectors) != len(texts) or any(len(vector) != EMBEDDING_DIM for vector in vectors):
        raise EmbeddingError("The embedding service returned an unexpected result.")
    return vectors


def embed_documents(texts: list[str]) -> list[list[float]]:
    """Vectors for texts that are stored (knowledge base articles)."""
    if not texts:
        return []
    return _request_embeddings(texts, "document")


def embed_query(text: str) -> list[float]:
    """Vector for a search text (a ticket or a question)."""
    return _request_embeddings([text], "query")[0]
