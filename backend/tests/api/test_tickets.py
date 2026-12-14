"""Ticket CRUD: POST/GET/DELETE /api/tickets."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AgentStep, AiRun, Reply, Ticket
from app.models.enums import AgentName, TicketCategory, TicketPriority, TicketStatus

SAMPLE_FILE = Path(__file__).resolve().parents[2] / "data" / "sample_tickets.json"

VALID_TICKET = {
    "customer_name": "Asha Rao",
    "customer_email": "asha.rao@example.com",
    "subject": "Cannot log in",
    "body": "I reset my password but the login page still says invalid credentials.",
}


def add_ticket(db: Session, subject: str, **fields) -> Ticket:
    """Insert a ticket straight into the DB (lets tests set category / priority / status)."""
    ticket = Ticket(
        customer_name="Test User",
        customer_email="test.user@example.com",
        subject=subject,
        body=fields.pop("body", "Some ticket body text."),
        **fields,
    )
    db.add(ticket)
    db.commit()
    return ticket


# ---------- create ----------


def test_create_ticket_returns_201_with_status_new(client: TestClient, db: Session):
    response = client.post("/api/tickets", json=VALID_TICKET)

    assert response.status_code == 201
    body = response.json()
    assert body["id"] >= 1
    assert body["status"] == "NEW"
    assert body["category"] is None
    assert body["priority"] is None
    assert db.get(Ticket, body["id"]) is not None


def test_create_ticket_trims_spaces(client: TestClient):
    response = client.post("/api/tickets", json={**VALID_TICKET, "subject": "  Cannot log in  "})

    assert response.status_code == 201
    assert response.json()["subject"] == "Cannot log in"


def test_every_sample_ticket_is_accepted(client: TestClient):
    samples = json.loads(SAMPLE_FILE.read_text())

    for sample in samples:
        payload = {key: sample[key] for key in VALID_TICKET}
        response = client.post("/api/tickets", json=payload)
        assert response.status_code == 201, sample["id"]

    assert client.get("/api/tickets").json()["total"] == len(samples)


def test_create_ticket_invalid_fields_return_422(client: TestClient):
    bad = {"customer_name": "", "customer_email": "not-an-email", "subject": "Hi", "body": "short"}

    response = client.post("/api/tickets", json=bad)

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert set(body["field_errors"]) == {"customer_name", "customer_email", "subject", "body"}


def test_create_ticket_rejects_server_fields(client: TestClient):
    response = client.post("/api/tickets", json={**VALID_TICKET, "status": "RESOLVED"})

    assert response.status_code == 422
    assert "status" in response.json()["field_errors"]


def test_create_ticket_rejects_too_long_body(client: TestClient):
    response = client.post("/api/tickets", json={**VALID_TICKET, "body": "x" * 5001})

    assert response.status_code == 422
    assert "body" in response.json()["field_errors"]


# ---------- list ----------


def test_list_is_empty_on_fresh_db(client: TestClient):
    response = client.get("/api/tickets")

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "page": 1, "page_size": 20}


def test_list_filters_by_status_category_and_priority(client: TestClient, db: Session):
    add_ticket(db, "Refund", category=TicketCategory.BILLING, priority=TicketPriority.HIGH)
    add_ticket(db, "Crash", category=TicketCategory.TECHNICAL, priority=TicketPriority.HIGH)
    add_ticket(db, "Escalated one", status=TicketStatus.ESCALATED)

    by_category = client.get("/api/tickets", params={"category": "BILLING"}).json()
    by_priority = client.get("/api/tickets", params={"priority": "HIGH"}).json()
    by_status = client.get("/api/tickets", params={"status": "ESCALATED"}).json()

    assert [item["subject"] for item in by_category["items"]] == ["Refund"]
    assert by_priority["total"] == 2
    assert [item["subject"] for item in by_status["items"]] == ["Escalated one"]


def test_list_rejects_unknown_filter_value(client: TestClient):
    response = client.get("/api/tickets", params={"status": "DELETED"})

    assert response.status_code == 422
    assert "status" in response.json()["field_errors"]


def test_list_search_matches_subject_and_body(client: TestClient, db: Session):
    add_ticket(db, "Invoice question", body="Where is my invoice?")
    add_ticket(db, "Login issue", body="The INVOICE page will not load.")
    add_ticket(db, "Other", body="Nothing related.")

    response = client.get("/api/tickets", params={"q": "invoice"})

    assert response.json()["total"] == 2


@pytest.mark.parametrize("text", ["%", "_", "' OR 1=1 --"])
def test_list_search_treats_special_characters_as_text(client: TestClient, db: Session, text: str):
    add_ticket(db, "Plain ticket")
    add_ticket(db, "Discount 50% off", body="Code a_b and ' OR 1=1 -- in the body.")

    response = client.get("/api/tickets", params={"q": text})

    assert response.status_code == 200
    assert [item["subject"] for item in response.json()["items"]] == ["Discount 50% off"]


def test_list_sorts_priority_by_rank_not_text(client: TestClient, db: Session):
    mixed_order = [
        TicketPriority.MEDIUM,
        TicketPriority.URGENT,
        TicketPriority.LOW,
        TicketPriority.HIGH,
    ]
    for priority in mixed_order:
        add_ticket(db, priority.value, priority=priority)

    desc = client.get("/api/tickets", params={"sort": "priority", "order": "desc"}).json()
    asc = client.get("/api/tickets", params={"sort": "priority", "order": "asc"}).json()

    assert [item["priority"] for item in desc["items"]] == ["URGENT", "HIGH", "MEDIUM", "LOW"]
    assert [item["priority"] for item in asc["items"]] == ["LOW", "MEDIUM", "HIGH", "URGENT"]


def test_list_default_order_is_newest_first(client: TestClient, db: Session):
    add_ticket(db, "First")
    add_ticket(db, "Second")

    items = client.get("/api/tickets").json()["items"]

    # Same created_at second is possible in tests, so the id tie-break decides.
    assert [item["subject"] for item in items] == ["Second", "First"]


def test_list_rejects_unknown_sort_column(client: TestClient):
    response = client.get("/api/tickets", params={"sort": "customer_email"})

    assert response.status_code == 422
    assert "sort" in response.json()["field_errors"]


def test_list_paging(client: TestClient, db: Session):
    for number in range(5):
        add_ticket(db, f"Ticket {number}")

    page_2 = client.get("/api/tickets", params={"page": 2, "page_size": 2}).json()

    assert page_2["total"] == 5
    assert page_2["page"] == 2
    assert [item["subject"] for item in page_2["items"]] == ["Ticket 2", "Ticket 1"]


@pytest.mark.parametrize("params", [{"page_size": 101}, {"page_size": 0}, {"page": 0}])
def test_list_rejects_bad_paging(client: TestClient, params: dict):
    response = client.get("/api/tickets", params=params)

    assert response.status_code == 422


# ---------- get ----------


def test_get_ticket_returns_detail(client: TestClient, db: Session):
    ticket = add_ticket(db, "Detail me", body="Full body text here.")

    response = client.get(f"/api/tickets/{ticket.id}")

    assert response.status_code == 200
    body = response.json()
    assert body["subject"] == "Detail me"
    assert body["body"] == "Full body text here."
    assert body["sentiment"] is None
    assert body["confidence"] is None


def test_get_missing_ticket_returns_404(client: TestClient):
    response = client.get("/api/tickets/999")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


@pytest.mark.parametrize("ticket_id", ["0", "abc", "2147483648"])
def test_get_ticket_bad_id_returns_422(client: TestClient, ticket_id: str):
    response = client.get(f"/api/tickets/{ticket_id}")

    assert response.status_code == 422
    assert "ticket_id" in response.json()["field_errors"]


# ---------- delete ----------


def test_delete_ticket_removes_runs_steps_and_replies(client: TestClient, db: Session):
    ticket = add_ticket(db, "Delete me")
    run = AiRun(ticket_id=ticket.id)
    db.add(run)
    db.flush()
    db.add(AgentStep(run_id=run.id, agent=AgentName.CLASSIFIER))
    db.add(Reply(ticket_id=ticket.id, run_id=run.id, draft_body="Draft"))
    db.commit()

    response = client.delete(f"/api/tickets/{ticket.id}")

    assert response.status_code == 204
    assert response.content == b""
    db.expire_all()
    for model in (Ticket, AiRun, AgentStep, Reply):
        assert db.scalar(select(func.count()).select_from(model)) == 0


def test_delete_missing_ticket_returns_404(client: TestClient):
    response = client.delete("/api/tickets/999")

    assert response.status_code == 404
