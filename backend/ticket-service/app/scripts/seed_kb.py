"""Load data/kb_articles.json into the knowledge base: `python -m app.scripts.seed_kb`."""

import json
import logging
from pathlib import Path

from app.core.logging import setup_logging
from app.db.session import SessionLocal
from app.services.kb_service import seed_articles

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "kb_articles.json"


def main() -> None:
    """Seed the knowledge base (BE-006); safe to run again, unchanged articles are skipped.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Needs VOYAGE_API_KEY and a migrated database.
    """
    setup_logging()
    articles = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    with SessionLocal() as db:
        result = seed_articles(db, articles)
    logging.getLogger(__name__).info("Done: %s articles in the file", len(articles))
    print(
        f"KB seed: {result.created} created, {result.updated} updated, {result.unchanged} unchanged"
    )


if __name__ == "__main__":
    main()
