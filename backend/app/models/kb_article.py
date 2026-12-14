"""Knowledge base article model with its vector embedding."""

from sqlalchemy import Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin
from app.db.types import str_enum, vector_type
from app.models.enums import TicketCategory

# Size of a voyage-3.5-lite embedding.
# Changing it needs a new migration and re-embedding every article.
EMBEDDING_DIM = 1024


class KbArticle(Base, TimestampMixin):
    """An FAQ article the AI may answer from.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Title, content, category and the embedding used for semantic search.
    """

    __tablename__ = "kb_articles"
    __table_args__ = (
        # HNSW index for fast cosine-distance search (pgvector). Ignored on SQLite.
        Index(
            None,
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), unique=True)
    content: Mapped[str] = mapped_column(Text)
    category: Mapped[TicketCategory] = mapped_column(str_enum(TicketCategory), index=True)
    # Required: an article without an embedding could never be found by search.
    embedding: Mapped[list[float]] = mapped_column(vector_type(EMBEDDING_DIM))
