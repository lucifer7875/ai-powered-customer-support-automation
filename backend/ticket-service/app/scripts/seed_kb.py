"""Load data/kb_articles.json into the knowledge base.

Run: `python -m app.scripts.seed_kb [--if-empty]`.
"""

import argparse
import json
import logging
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import setup_logging
from app.db.session import SessionLocal
from app.models.kb_article import KbArticle
from app.services.kb_service import seed_articles

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "kb_articles.json"

logger = logging.getLogger(__name__)


def kb_is_empty(db: Session) -> bool:
    return (db.scalar(select(func.count()).select_from(KbArticle)) or 0) == 0


def run_seed(db: Session, if_empty: bool) -> str:
    """Seed and return a one-line summary; skips (never fails) when there is nothing to do.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description `if_empty` (used on container start, BE-016): only an empty knowledge base is
    seeded, so articles changed or deleted in the KB page are not brought back by a restart.
    Without VOYAGE_API_KEY the seed is skipped with a message, so the stack still starts.
    """
    if if_empty and not kb_is_empty(db):
        return "KB seed skipped: the knowledge base already has articles"
    if not settings.voyage_api_key:
        return "KB seed skipped: VOYAGE_API_KEY is not set (add it to backend/ticket-service/.env)"
    articles = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    result = seed_articles(db, articles)
    return (
        f"KB seed: {result.created} created, {result.updated} updated, {result.unchanged} unchanged"
    )


def main() -> None:
    """Seed the knowledge base (BE-006, BE-016); safe to run again, unchanged articles are skipped.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-22
    @description Needs a migrated database. By hand (no flag) it adds new file articles and resets
    changed ones to the file text; `--if-empty` seeds only an empty knowledge base.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--if-empty", action="store_true", help="Only seed when the knowledge base has no articles"
    )
    args = parser.parse_args()
    setup_logging()
    with SessionLocal() as db:
        message = run_seed(db, args.if_empty)
    logger.info(message)
    print(message)


if __name__ == "__main__":
    main()
