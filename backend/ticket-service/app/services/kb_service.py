"""Knowledge base: semantic search (pgvector), the idempotent seed and article CRUD."""

import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import DuplicateTitleError
from app.models.enums import TicketCategory
from app.models.kb_article import KbArticle
from app.schemas.kb import KbArticleIn, KbArticleListQuery, KbSearchHit
from app.services.embeddings import embed_documents, embed_query
from app.utils.db import get_or_404
from app.utils.pagination import PageParams, paginate

logger = logging.getLogger(__name__)


def search_by_vector(
    db: Session,
    vector: list[float],
    top_k: int,
    category: TicketCategory | None = None,
) -> list[KbSearchHit]:
    """The `top_k` articles closest in meaning to `vector`, best first.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Cosine distance (`<=>`, HNSW index). PostgreSQL only: SQLite has no vector search.
    """
    distance = KbArticle.embedding.cosine_distance(vector).label("distance")
    stmt = select(KbArticle, distance)
    if category is not None:
        stmt = stmt.where(KbArticle.category == category)
    # id breaks ties, so the order is stable.
    stmt = stmt.order_by(distance, KbArticle.id).limit(top_k)
    return [
        KbSearchHit(
            id=article.id,
            title=article.title,
            content=article.content,
            category=article.category,
            score=round(1 - float(dist), 4),
        )
        for article, dist in db.execute(stmt).all()
    ]


def search_kb(
    db: Session,
    query: str,
    top_k: int | None = None,
    category: TicketCategory | None = None,
) -> list[KbSearchHit]:
    """Search the knowledge base with free text (BE-006).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Embeds `query` as a search text, then `search_by_vector`. `top_k` defaults to
    KB_TOP_K. Raises EmbeddingError (502) when Voyage fails.
    """
    vector = embed_query(query)
    return search_by_vector(db, vector, top_k or settings.kb_top_k, category)


@dataclass
class SeedResult:
    created: int = 0
    updated: int = 0
    unchanged: int = 0


def _embedding_text(title: str, content: str) -> str:
    # Title and content together: the title alone is too short, the content may not name the topic.
    return f"{title}\n\n{content}"


def seed_articles(
    db: Session,
    articles: list[dict[str, str]],
    embed: Callable[[list[str]], list[list[float]]] = embed_documents,
) -> SeedResult:
    """Insert or update articles by title; only new or changed articles are embedded.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Idempotent: running it twice changes nothing the second time. `embed` is
    replaceable in tests. One Voyage call for all articles that need a vector.
    """
    existing = {article.title: article for article in db.scalars(select(KbArticle))}
    result = SeedResult()
    to_embed: list[tuple[KbArticle, str]] = []

    for item in articles:
        title, content = item["title"], item["content"]
        category = TicketCategory(item["category"])
        article = existing.get(title)
        if article is None:
            article = KbArticle(title=title, content=content, category=category)
            db.add(article)
            result.created += 1
        elif article.content == content and article.category == category:
            result.unchanged += 1
            continue
        else:
            article.content = content
            article.category = category
            result.updated += 1
        to_embed.append((article, _embedding_text(title, content)))

    if to_embed:
        vectors = embed([text for _, text in to_embed])
        for (article, _), vector in zip(to_embed, vectors, strict=True):
            article.embedding = vector
    db.commit()
    logger.info(
        "KB seed: %s created, %s updated, %s unchanged",
        result.created,
        result.updated,
        result.unchanged,
    )
    return result


DUPLICATE_TITLE_MESSAGE = "An article with this title already exists."


def _duplicate_title() -> DuplicateTitleError:
    return DuplicateTitleError(
        DUPLICATE_TITLE_MESSAGE, field_errors={"title": DUPLICATE_TITLE_MESSAGE}
    )


def _check_title_free(db: Session, title: str, own_id: int | None = None) -> None:
    """409 DUPLICATE_TITLE when another article already has this title (case ignored)."""
    stmt = select(KbArticle.id).where(func.lower(KbArticle.title) == title.lower())
    for article_id in db.scalars(stmt):
        if article_id != own_id:
            raise _duplicate_title()


def _commit_article(db: Session) -> None:
    # The unique index still catches two saves of the same title at the same moment.
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise _duplicate_title() from error


def _embed_one(title: str, content: str) -> list[float]:
    # Raises EmbeddingError (502) before anything is saved: no article without an embedding.
    return embed_documents([_embedding_text(title, content)])[0]


def list_articles(
    db: Session, filters: KbArticleListQuery, pagination: PageParams
) -> dict[str, Any]:
    """One page of articles, newest first, optional text and category filters (BE-012).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description `q` matches title or content (case ignored, `%` / `_` literal).
    """
    stmt = select(KbArticle)
    if filters.category:
        stmt = stmt.where(KbArticle.category == filters.category)
    if filters.q:
        stmt = stmt.where(
            or_(
                KbArticle.title.icontains(filters.q, autoescape=True),
                KbArticle.content.icontains(filters.q, autoescape=True),
            )
        )
    stmt = stmt.order_by(KbArticle.updated_at.desc(), KbArticle.id.desc())
    return paginate(db, stmt, pagination)


def get_article(db: Session, article_id: int) -> KbArticle:
    """One article or 404."""
    return get_or_404(db, KbArticle, article_id, name="Article")


def create_article(db: Session, data: KbArticleIn) -> KbArticle:
    """Create and embed an article (BE-012).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description 409 DUPLICATE_TITLE, 502 EMBEDDING_FAILED (nothing is saved then).
    """
    _check_title_free(db, data.title)
    article = KbArticle(
        title=data.title,
        content=data.content,
        category=data.category,
        embedding=_embed_one(data.title, data.content),
    )
    db.add(article)
    _commit_article(db)
    db.refresh(article)
    return article


def update_article(db: Session, article_id: int, data: KbArticleIn) -> KbArticle:
    """Replace an article; re-embed only when the title or content changed (BE-012).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description A category-only change costs no Voyage call. Same errors as create, plus 404.
    """
    article = get_article(db, article_id)
    _check_title_free(db, data.title, own_id=article.id)
    if data.title != article.title or data.content != article.content:
        article.embedding = _embed_one(data.title, data.content)
    article.title = data.title
    article.content = data.content
    article.category = data.category
    _commit_article(db)
    db.refresh(article)
    return article


def delete_article(db: Session, article_id: int) -> None:
    """Delete an article. Replies that cite it keep the id and show it as deleted."""
    article = get_article(db, article_id)
    db.delete(article)
    db.commit()
