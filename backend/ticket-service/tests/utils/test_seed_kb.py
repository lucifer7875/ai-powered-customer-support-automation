"""Seed script run on container start (BE-016): seeds only when it should, never stops the start."""

import pytest
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import KbArticle
from app.models.enums import TicketCategory
from app.models.kb_article import EMBEDDING_DIM
from app.scripts import seed_kb
from app.services.kb_service import SeedResult


def fake_seed(db: Session, articles: list[dict[str, str]]) -> SeedResult:
    return SeedResult(created=len(articles))


def test_if_empty_skips_a_knowledge_base_with_articles(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    db.add(
        KbArticle(
            title="Edited in the UI",
            content="Content changed by a support manager.",
            category=TicketCategory.GENERAL,
            embedding=[0.1] * EMBEDDING_DIM,
        )
    )
    db.commit()
    monkeypatch.setattr(seed_kb, "seed_articles", fake_seed)

    message = seed_kb.run_seed(db, if_empty=True)

    assert message == "KB seed skipped: the knowledge base already has articles"


def test_if_empty_seeds_an_empty_knowledge_base(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "voyage_api_key", "test-key")
    monkeypatch.setattr(seed_kb, "seed_articles", fake_seed)

    message = seed_kb.run_seed(db, if_empty=True)

    assert message == "KB seed: 24 created, 0 updated, 0 unchanged"


def test_missing_voyage_key_skips_instead_of_failing(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "voyage_api_key", "")

    message = seed_kb.run_seed(db, if_empty=True)

    assert message.startswith("KB seed skipped: VOYAGE_API_KEY is not set")
