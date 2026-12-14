"""GET /api/analytics/summary (BE-013): numbers match a hand-calculated dataset."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import AiRun, Reply, Ticket
from app.models.enums import (
    ReviewAction,
    RunStatus,
    TicketCategory,
    TicketPriority,
    TicketStatus,
)

URL = "/api/analytics/summary"


def add_ticket(db: Session, **fields) -> Ticket:
    ticket = Ticket(
        customer_name="Test User",
        customer_email="test.user@example.com",
        subject="Analytics ticket",
        body="Some ticket body text.",
        **fields,
    )
    db.add(ticket)
    db.flush()
    return ticket


def add_run(db: Session, ticket: Ticket, status: RunStatus, **fields) -> None:
    db.add(AiRun(ticket_id=ticket.id, status=status, **fields))


def add_reply(db: Session, ticket: Ticket, action: ReviewAction, edited: bool = False) -> None:
    db.add(Reply(ticket_id=ticket.id, draft_body="Draft", review_action=action, edited=edited))


def seed_dataset(db: Session) -> None:
    """4 tickets, 4 runs, 4 replies. Expected numbers are worked out in the test below."""
    drafted = add_ticket(
        db,
        category=TicketCategory.BILLING,
        priority=TicketPriority.HIGH,
        status=TicketStatus.AI_DRAFTED,
    )
    escalated = add_ticket(
        db,
        category=TicketCategory.TECHNICAL,
        priority=TicketPriority.URGENT,
        status=TicketStatus.ESCALATED,
    )
    approved = add_ticket(
        db,
        category=TicketCategory.BILLING,
        priority=TicketPriority.LOW,
        status=TicketStatus.APPROVED,
    )
    new = add_ticket(db)  # not classified yet: counted in total and NEW only

    add_run(db, drafted, RunStatus.DONE, duration_ms=4000)
    add_run(db, escalated, RunStatus.DONE, duration_ms=2000, escalated=True)
    add_run(db, approved, RunStatus.DONE, duration_ms=6000)
    add_run(db, new, RunStatus.FAILED)

    add_reply(db, drafted, ReviewAction.APPROVED)
    add_reply(db, approved, ReviewAction.APPROVED, edited=True)
    add_reply(db, approved, ReviewAction.APPROVED)
    add_reply(db, escalated, ReviewAction.REJECTED)
    db.commit()


def test_empty_database_returns_zeros_with_every_key(client: TestClient) -> None:
    response = client.get(URL)

    assert response.status_code == 200
    assert response.json() == {
        "total_tickets": 0,
        "by_category": {"BILLING": 0, "TECHNICAL": 0, "ACCOUNT": 0, "GENERAL": 0},
        "by_priority": {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "URGENT": 0},
        "by_status": {
            "NEW": 0,
            "AI_DRAFTED": 0,
            "ESCALATED": 0,
            "APPROVED": 0,
            "REJECTED": 0,
            "RESOLVED": 0,
        },
        "approved_without_edits_pct": 0.0,
        "escalation_rate_pct": 0.0,
        "avg_processing_seconds": 0.0,
        "failed_runs": 0,
    }


def test_numbers_match_hand_calculation(client: TestClient, db: Session) -> None:
    seed_dataset(db)

    body = client.get(URL).json()

    assert body["total_tickets"] == 4
    assert body["by_category"] == {"BILLING": 2, "TECHNICAL": 1, "ACCOUNT": 0, "GENERAL": 0}
    assert body["by_priority"] == {"LOW": 1, "MEDIUM": 0, "HIGH": 1, "URGENT": 1}
    assert body["by_status"] == {
        "NEW": 1,
        "AI_DRAFTED": 1,
        "ESCALATED": 1,
        "APPROVED": 1,
        "REJECTED": 0,
        "RESOLVED": 0,
    }
    # 2 of 3 approved replies were not edited (the rejected one does not count).
    assert body["approved_without_edits_pct"] == 66.7
    # 1 of 3 finished (DONE) runs was escalated; the failed run is not "finished".
    assert body["escalation_rate_pct"] == 33.3
    # (4000 + 2000 + 6000) / 3 ms = 4.0 s; the failed run has no duration and is left out.
    assert body["avg_processing_seconds"] == 4.0
    assert body["failed_runs"] == 1


def test_date_range_filters_by_ticket_creation_day(client: TestClient, db: Session) -> None:
    old = add_ticket(
        db, category=TicketCategory.ACCOUNT, created_at=datetime(2026, 1, 10, 23, 30, tzinfo=UTC)
    )
    add_run(db, old, RunStatus.FAILED)
    add_ticket(db, created_at=datetime(2026, 1, 11, 0, 0, tzinfo=UTC))
    db.commit()

    same_day = client.get(URL, params={"from": "2026-01-10", "to": "2026-01-10"}).json()
    before = client.get(URL, params={"to": "2026-01-09"}).json()
    after = client.get(URL, params={"from": "2026-01-11"}).json()

    # `to` includes the whole day (23:30 is counted), and the run follows its ticket.
    assert same_day["total_tickets"] == 1
    assert same_day["by_category"]["ACCOUNT"] == 1
    assert same_day["failed_runs"] == 1
    assert before["total_tickets"] == 0
    assert after["total_tickets"] == 1
    assert after["failed_runs"] == 0


def test_from_after_to_returns_422(client: TestClient) -> None:
    response = client.get(URL, params={"from": "2026-02-01", "to": "2026-01-01"})

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"
    assert "to" in response.json()["field_errors"]


def test_bad_date_returns_422(client: TestClient) -> None:
    response = client.get(URL, params={"from": "yesterday"})

    assert response.status_code == 422
    assert "from" in response.json()["field_errors"]
