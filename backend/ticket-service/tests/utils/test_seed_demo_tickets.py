"""Demo ticket seed: valid data file, create + run, skip existing, no-AI mode, summary lines."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AiRun, Ticket
from app.models.enums import RunStatus
from app.schemas.ticket import TicketCreate
from app.scripts.seed_demo_tickets import load_demo_tickets, outcome_of, seed_one

ITEM = {
    "customer_name": "Meera Iyer",
    "customer_email": "hardik.rajput@yopmail.com",
    "subject": "Refund after switching to monthly",
    "body": "Do I get a refund for the unused months of the annual plan?",
    "shows": "Billing draft",
}


def finish_run(db: Session) -> object:
    """Fake pipeline: marks the run DONE in 2.5 s (the real one runs the agents)."""

    def run(run_id: int) -> None:
        run = db.get(AiRun, run_id)
        assert run is not None
        run.status = RunStatus.DONE
        run.duration_ms = 2500
        db.commit()

    return run


def test_every_demo_ticket_is_valid_and_unique() -> None:
    items = load_demo_tickets()

    assert 10 <= len(items) <= 15
    for item in items:
        TicketCreate(**{key: item[key] for key in TicketCreate.model_fields})
        assert item["shows"]
    keys = {(item["customer_email"], item["subject"]) for item in items}
    assert len(keys) == len(items)


def test_seed_one_creates_and_runs(db: Session) -> None:
    line = seed_one(db, ITEM, run_ai=True, run_fn=finish_run(db))  # type: ignore[arg-type]

    assert "DRAFTED in 2.5 s" in line
    assert "check: Billing draft" in line
    assert db.scalar(select(func.count()).select_from(Ticket)) == 1


def test_seed_one_skips_an_existing_ticket(db: Session) -> None:
    seed_one(db, ITEM, run_ai=False)

    line = seed_one(db, ITEM, run_ai=False)

    assert line.startswith("skipped")
    assert db.scalar(select(func.count()).select_from(Ticket)) == 1


def test_seed_one_without_ai_starts_no_run(db: Session) -> None:
    line = seed_one(db, ITEM, run_ai=False)

    assert "created without AI" in line
    assert db.scalar(select(func.count()).select_from(AiRun)) == 0


def test_outcome_of_names_failed_and_escalated_runs() -> None:
    failed = AiRun(status=RunStatus.FAILED, error_message="Timed out", duration_ms=120000)
    escalated = AiRun(status=RunStatus.DONE, escalated=True, duration_ms=6700)

    assert outcome_of(failed) == "FAILED (Timed out) in 120.0 s"
    assert outcome_of(escalated) == "ESCALATED in 6.7 s"
    assert outcome_of(None) == "no AI run"
