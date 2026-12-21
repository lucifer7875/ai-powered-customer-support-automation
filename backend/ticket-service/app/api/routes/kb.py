"""Knowledge base endpoints (`/api/kb`)."""

from fastapi import APIRouter, Depends

from app.api.deps import DbSession, require_permission
from app.schemas.common import ErrorResponse
from app.schemas.kb import KbSearchHit, KbSearchRequest
from app.services import kb_service

router = APIRouter()


@router.post(
    "/search",
    response_model=list[KbSearchHit],
    dependencies=[Depends(require_permission("kb.view"))],
    responses={502: {"model": ErrorResponse, "description": "Embedding service failed"}},
)
def search(db: DbSession, body: KbSearchRequest) -> list[KbSearchHit]:
    """Semantic search over the knowledge base, best match first (BE-006).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description The same search the KB Searcher agent uses. Needs `kb.view`.
    502 EMBEDDING_FAILED when Voyage AI fails or VOYAGE_API_KEY is missing.
    """
    return kb_service.search_kb(db, body.query, body.top_k, body.category)
