"""Rerun after a failed run, failed-run flag in the list, request body limits (BE-014, FE-010).

`client` runs background tasks before `post()` returns, so a run is finished when a test checks.
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.flow import TicketFlowState
from app.core.config import settings
from app.models import AiRun
from app.models.enums import RunStatus, TicketStatus
from app.services import runner
from tests.api.test_ticket_pipeline import CLASSIFICATION, NEW_TICKET, add_ticket_with_status


def escalating_flow(*args: Any, **kwargs: Any) -> TicketFlowState:
    return TicketFlowState(classification=CLASSIFICATION, escalated=True, escalation_reason="x")


def create_failed_ticket(client: TestClient) -> int:
    # conftest's default fake Flow fails every run.
    return client.post("/api/tickets", json=NEW_TICKET).json()["id"]


# ---------- rerun ----------


def test_rerun_after_a_failed_run_starts_a_new_run(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    ticket_id = create_failed_ticket(client)
    first_run = client.get(f"/api/tickets/{ticket_id}").json()["latest_run"]
    monkeypatch.setattr(runner, "run_ticket_flow", escalating_flow)

    response = client.post(f"/api/tickets/{ticket_id}/rerun")

    assert response.status_code == 202
    assert response.json()["latest_run"]["status"] == "QUEUED"
    assert response.json()["latest_run"]["id"] != first_run["id"]
    detail = client.get(f"/api/tickets/{ticket_id}").json()
    assert detail["latest_run"]["status"] == "DONE"
    assert detail["status"] == "ESCALATED"
    runs = db.scalars(select(AiRun).where(AiRun.ticket_id == ticket_id)).all()
    assert [run.status for run in runs] == [RunStatus.FAILED, RunStatus.DONE]


def test_rerun_refused_when_the_last_run_did_not_fail(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(runner, "run_ticket_flow", escalating_flow)
    ticket_id = client.post("/api/tickets", json=NEW_TICKET).json()["id"]

    response = client.post(f"/api/tickets/{ticket_id}/rerun")

    assert response.status_code == 409
    assert response.json()["code"] == "RERUN_NOT_ALLOWED"


def test_rerun_refused_for_a_ticket_that_never_ran(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.NEW, with_reply=False)

    response = client.post(f"/api/tickets/{ticket.id}/rerun")

    assert response.status_code == 409
    assert response.json()["code"] == "RERUN_NOT_ALLOWED"


def test_rerun_unknown_ticket_is_404(client: TestClient) -> None:
    assert client.post("/api/tickets/9999/rerun").status_code == 404


# ---------- list flag ----------


def test_list_shows_the_status_of_the_latest_run(client: TestClient, db: Session) -> None:
    failed_id = create_failed_ticket(client)
    never_ran = add_ticket_with_status(db, TicketStatus.NEW, with_reply=False)

    items = {item["id"]: item for item in client.get("/api/tickets").json()["items"]}

    assert items[failed_id]["latest_run_status"] == "FAILED"
    assert items[never_ran.id]["latest_run_status"] is None
    detail = client.get(f"/api/tickets/{failed_id}").json()
    assert detail["latest_run_status"] == "FAILED"


# ---------- body limits ----------


def test_a_too_large_body_is_refused_before_it_is_read(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "max_request_body_bytes", 100)

    response = client.post("/api/tickets", json={**NEW_TICKET, "body": "x" * 200})

    assert response.status_code == 413
    assert response.json()["code"] == "PAYLOAD_TOO_LARGE"
    assert response.json()["request_id"]


def test_a_streamed_body_without_length_is_refused(client: TestClient) -> None:
    def chunks():
        yield b'{"customer_name": "A"}'

    response = client.post(
        "/api/tickets", content=chunks(), headers={"content-type": "application/json"}
    )

    assert response.status_code == 411
    assert response.json()["code"] == "LENGTH_REQUIRED"
