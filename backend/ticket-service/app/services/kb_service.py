"""Knowledge base: semantic search (pgvector) and the idempotent article seed."""

import logging
from collections.abc import Callable
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.enums import TicketCategory
from app.models.kb_article import KbArticle
from app.schemas.kb import KbSearchHit
from app.services.embeddings import embed_documents, embed_query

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
