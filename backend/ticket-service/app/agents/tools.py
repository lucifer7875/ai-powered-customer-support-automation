"""CrewAI tool the KB Searcher agent calls to search the knowledge base."""

import json
from collections.abc import Callable

from crewai.tools import BaseTool
from pydantic import BaseModel, Field

from app.core.config import settings
from app.db.session import SessionLocal
from app.schemas.kb import MAX_TOP_K, KbSearchHit
from app.services.kb_service import search_kb

# The agent sees this much of each article; enough to judge it, small enough to keep prompts short.
PREVIEW_CHARS = 600

SearchFn = Callable[[str, int], list[KbSearchHit]]


def search_with_own_session(query: str, top_k: int) -> list[KbSearchHit]:
    # The Flow runs outside a request, so the tool opens (and closes) its own DB session.
    with SessionLocal() as db:
        return search_kb(db, query, top_k)


class KBSearchInput(BaseModel):
    query: str = Field(description="Short description of the customer's problem")
    top_k: int = Field(
        default=settings.kb_top_k, ge=1, le=MAX_TOP_K, description="How many articles"
    )


class KBSearchTool(BaseTool):
    """Semantic search over the help center articles (BE-006).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Returns a compact JSON list (id, title, category, score, preview). Every hit is
    kept in `found`, so the code can check that the agents only cite articles the search
    really returned. `search_fn` is replaceable in tests.
    """

    name: str = "knowledge_base_search"
    description: str = (
        "Search the help center articles by meaning. Input: a short query describing the "
        "customer's problem. Returns the best matching articles as JSON, best first."
    )
    args_schema: type[BaseModel] = KBSearchInput
    search_fn: SearchFn = search_with_own_session
    found: dict[int, KbSearchHit] = Field(default_factory=dict)

    def _run(self, query: str, top_k: int = settings.kb_top_k) -> str:
        hits = self.search_fn(query, top_k)
        compact = []
        for hit in hits:
            self.found[hit.id] = hit
            compact.append(
                {
                    "id": hit.id,
                    "title": hit.title,
                    "category": hit.category,
                    "score": hit.score,
                    "preview": hit.content[:PREVIEW_CHARS],
                }
            )
        return json.dumps(compact, ensure_ascii=False)
