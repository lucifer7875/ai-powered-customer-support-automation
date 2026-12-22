"""Create the demo tickets of data/demo_tickets.json and run the real AI on each one.

Run: `python -m app.scripts.seed_demo_tickets [--no-ai] [--pause SECONDS]`
(in Docker: `docker compose exec ticket-service python -m app.scripts.seed_demo_tickets`).

The tickets are saved through the service layer, not the API, so no "we received your request"
email is sent. A ticket that already exists (same customer email and subject) is skipped, so the
script can run again. Runs are one at a time with a pause, to stay under the LLM's per-minute limit.
"""

import argparse
import json
import logging
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import setup_logging
from app.db.session import SessionLocal
from app.models import AiRun, Ticket
from app.models.enums import RunStatus
from app.schemas.ticket import TicketCreate
from app.services import runner, ticket_service

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "demo_tickets.json"

logger = logging.getLogger(__name__)


def load_demo_tickets(path: Path = DATA_FILE) -> list[dict[str, Any]]:
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def ticket_exists(db: Session, email: str, subject: str) -> bool:
    stmt = select(Ticket.id).where(Ticket.customer_email == email, Ticket.subject == subject)
    return db.scalar(stmt) is not None


def outcome_of(run: AiRun | None) -> str:
    """Short result of a finished run for the summary line."""
    if run is None:
        return "no AI run"
    seconds = f"{run.duration_ms / 1000:.1f} s" if run.duration_ms is not None else "-"
    if run.status == RunStatus.FAILED:
        return f"FAILED ({run.error_message}) in {seconds}"
    if run.escalated:
        return f"ESCALATED in {seconds}"
    return f"DRAFTED in {seconds}"


def seed_one(
    db: Session,
    item: dict[str, Any],
    run_ai: bool,
    run_fn: Callable[[int], None] = runner.run_pipeline,
) -> str:
    """Create one demo ticket (and run the AI on it); returns its summary line.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Skips a ticket that already exists. The fields are checked by `TicketCreate`,
    like the web form. `run_fn` runs the AI pipeline (replaced in tests).
    """
    subject = item["subject"]
    if ticket_exists(db, item["customer_email"], subject):
        return f"skipped (already exists): {subject}"
    data = TicketCreate(
        customer_name=item["customer_name"],
        customer_email=item["customer_email"],
        subject=subject,
        body=item["body"],
    )
    ticket = ticket_service.create_ticket(db, data)
    if not run_ai:
        return f"#{ticket.id} {subject}: created without AI"
    run = runner.start_run(db, ticket)
    run_fn(run.id)
    db.expire_all()  # the pipeline saved the result in its own session
    finished = db.get(AiRun, run.id)
    return f"#{ticket.id} {subject}: {outcome_of(finished)} | check: {item.get('shows', '')}"


def main() -> None:
    parser = argparse.ArgumentParser(description="Create demo tickets and run the AI on them.")
    parser.add_argument("--no-ai", action="store_true", help="only create the tickets")
    parser.add_argument("--pause", type=float, default=5.0, help="seconds between AI runs")
    args = parser.parse_args()
    setup_logging()
    run_ai = not args.no_ai
    if run_ai and not settings.llm_api_key:
        print("LLM_API_KEY is not set: creating the tickets without AI (use Retry AI later).")
        run_ai = False

    items = load_demo_tickets()
    with SessionLocal() as db:
        for index, item in enumerate(items, start=1):
            line = seed_one(db, item, run_ai)
            print(f"[{index}/{len(items)}] {line}", flush=True)
            if run_ai and index < len(items) and not line.startswith("skipped"):
                time.sleep(args.pause)


if __name__ == "__main__":
    main()
