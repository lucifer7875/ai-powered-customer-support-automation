"""Knowledge base endpoints (`/api/kb`): semantic search and article CRUD."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import DbSession, IdPath, Pagination, require_permission
from app.models.kb_article import KbArticle
from app.schemas.common import ErrorResponse, Page
from app.schemas.kb import (
    KbArticleIn,
    KbArticleListQuery,
    KbArticleOut,
    KbSearchHit,
    KbSearchRequest,
)
from app.services import kb_service

router = APIRouter()

_EMBEDDING_ERROR: dict[int | str, dict[str, Any]] = {
    502: {"model": ErrorResponse, "description": "Embedding service failed"}
}
_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorResponse, "description": "Article not found"}
}
_SAVE_ERRORS: dict[int | str, dict[str, Any]] = {
    **_EMBEDDING_ERROR,
    409: {"model": ErrorResponse, "description": "Title already used (DUPLICATE_TITLE)"},
}


@router.post(
    "/search",
    response_model=list[KbSearchHit],
    dependencies=[Depends(require_permission("kb.view"))],
    responses=_EMBEDDING_ERROR,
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


@router.get(
    "/articles",
    response_model=Page[KbArticleOut],
    dependencies=[Depends(require_permission("kb.view"))],
)
def list_articles(
    db: DbSession,
    pagination: Pagination,
    filters: Annotated[KbArticleListQuery, Query()],
) -> dict[str, Any]:
    """List articles, newest change first (BE-012).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Query params: q, category, page, page_size. Needs `kb.view`.
    """
    return kb_service.list_articles(db, filters, pagination)


@router.get(
    "/articles/{article_id}",
    response_model=KbArticleOut,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("kb.view"))],
)
def get_article(article_id: IdPath, db: DbSession) -> KbArticle:
    """Get one article (BE-012). Needs `kb.view`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description 404 when the id does not exist.
    """
    return kb_service.get_article(db, article_id)


@router.post(
    "/articles",
    response_model=KbArticleOut,
    status_code=status.HTTP_201_CREATED,
    responses=_SAVE_ERRORS,
    dependencies=[Depends(require_permission("kb.create"))],
)
def create_article(payload: KbArticleIn, db: DbSession) -> KbArticle:
    """Create an article and its embedding (BE-012). Needs `kb.create`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description 409 DUPLICATE_TITLE, 502 EMBEDDING_FAILED (nothing saved).
    """
    return kb_service.create_article(db, payload)


@router.put(
    "/articles/{article_id}",
    response_model=KbArticleOut,
    responses={**_SAVE_ERRORS, **_NOT_FOUND},
    dependencies=[Depends(require_permission("kb.edit"))],
)
def update_article(article_id: IdPath, payload: KbArticleIn, db: DbSession) -> KbArticle:
    """Replace an article; re-embeds when title or content changed (BE-012). Needs `kb.edit`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description Same errors as create, plus 404.
    """
    return kb_service.update_article(db, article_id, payload)


@router.delete(
    "/articles/{article_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_NOT_FOUND,
    dependencies=[Depends(require_permission("kb.delete"))],
)
def delete_article(article_id: IdPath, db: DbSession) -> None:
    """Delete an article (BE-012). Needs `kb.delete`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description 204. Drafts that cited it keep the id and show it as deleted.
    """
    kb_service.delete_article(db, article_id)
