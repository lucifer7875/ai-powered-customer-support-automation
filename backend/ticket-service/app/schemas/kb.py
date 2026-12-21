"""Request and response schemas for the knowledge base search."""

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import TicketCategory

# Upper limit for `top_k`; the pipeline itself uses KB_TOP_K (3).
MAX_TOP_K = 10


class KbSearchRequest(BaseModel):
    """Body of `POST /api/kb/search` (debug search, BE-006).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Search text, how many articles to return and an optional category filter.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    query: str = Field(min_length=2, max_length=1000)
    top_k: int | None = Field(default=None, ge=1, le=MAX_TOP_K, description="Default: KB_TOP_K")
    category: TicketCategory | None = None


class KbSearchHit(BaseModel):
    """One article found by the search, best first.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description `score` = 1 - cosine distance (1 = same meaning, 0 = unrelated).
    """

    id: int
    title: str
    content: str
    category: TicketCategory
    score: float
