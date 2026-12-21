"""Knowledge base seed (idempotent upsert by title) and pgvector ranking (BE-006).

The ranking test needs PostgreSQL with pgvector: set TEST_DATABASE_URL to a migrated database
(for example the Docker one) to run it. It only adds rows inside a transaction it rolls back.
"""

import json
import os
from collections.abc import Generator
from pathlib import Path

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models.enums import TicketCategory
from app.models.kb_article import EMBEDDING_DIM, KbArticle
from app.services.kb_service import search_by_vector, seed_articles

KB_FILE = Path(__file__).resolve().parents[2] / "data" / "kb_articles.json"


class FakeEmbedder:
    """Counts the texts it embeds; every vector is the same."""

    def __init__(self) -> None:
        self.texts: list[str] = []

    def __call__(self, texts: list[str]) -> list[list[float]]:
        self.texts.extend(texts)
        return [[0.1] * EMBEDDING_DIM for _ in texts]


ARTICLES = [
    {"title": "Resetting your password", "category": "ACCOUNT", "content": "Use Forgot password."},
    {"title": "Refunds", "category": "BILLING", "content": "Refunds within 14 days."},
]


def test_seed_creates_articles_with_embeddings(db: Session) -> None:
    embed = FakeEmbedder()

    result = seed_articles(db, ARTICLES, embed=embed)

    assert (result.created, result.updated, result.unchanged) == (2, 0, 0)
    assert embed.texts[0] == "Resetting your password\n\nUse Forgot password."
    articles = db.scalars(select(KbArticle)).all()
    assert len(articles) == 2
    assert all(article.embedding is not None for article in articles)


def test_seed_twice_changes_nothing(db: Session) -> None:
    seed_articles(db, ARTICLES, embed=FakeEmbedder())
    embed = FakeEmbedder()

    result = seed_articles(db, ARTICLES, embed=embed)

    assert (result.created, result.updated, result.unchanged) == (0, 0, 2)
    assert embed.texts == []  # no paid API call for unchanged articles
    assert len(db.scalars(select(KbArticle)).all()) == 2


def test_seed_updates_and_re_embeds_a_changed_article(db: Session) -> None:
    seed_articles(db, ARTICLES, embed=FakeEmbedder())
    changed = [{**ARTICLES[0], "content": "New steps."}, ARTICLES[1]]
    embed = FakeEmbedder()

    result = seed_articles(db, changed, embed=embed)

    assert (result.created, result.updated, result.unchanged) == (0, 1, 1)
    assert embed.texts == ["Resetting your password\n\nNew steps."]
    article = db.scalars(select(KbArticle).where(KbArticle.title == ARTICLES[0]["title"])).one()
    assert article.content == "New steps."


def test_kb_file_is_valid_seed_data() -> None:
    articles = json.loads(KB_FILE.read_text(encoding="utf-8"))

    assert 20 <= len(articles) <= 30
    titles = [article["title"] for article in articles]
    assert len(set(titles)) == len(titles)
    for article in articles:
        TicketCategory(article["category"])
        assert article["content"].strip()
    assert "Resetting your password" in titles


@pytest.fixture
def pg_db() -> Generator[Session, None, None]:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("TEST_DATABASE_URL not set (needs PostgreSQL with pgvector)")
    engine = create_engine(url)
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()  # leaves the database as it was
        connection.close()
        engine.dispose()


def one_hot(position: int) -> list[float]:
    vector = [0.0] * EMBEDDING_DIM
    vector[position] = 1.0
    return vector


def test_search_by_vector_ranks_the_closest_article_first(pg_db: Session) -> None:
    near = KbArticle(
        title="zz test near", content="a", category=TicketCategory.ACCOUNT, embedding=one_hot(0)
    )
    far = KbArticle(
        title="zz test far", content="b", category=TicketCategory.ACCOUNT, embedding=one_hot(1)
    )
    pg_db.add_all([near, far])
    pg_db.flush()

    query = [0.0] * EMBEDDING_DIM
    query[0], query[1] = 0.9, 0.1
    hits = search_by_vector(pg_db, query, top_k=2, category=TicketCategory.ACCOUNT)

    assert hits[0].id == near.id
    assert hits[0].score > 0.98
