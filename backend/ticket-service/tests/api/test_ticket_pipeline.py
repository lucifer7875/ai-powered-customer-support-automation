"""Ticket pipeline through the API (BE-009, BE-010) and the review actions (BE-011).

`client` runs background tasks before `post()` returns, so the run is finished when a test checks.
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.agents.flow import TicketFlowState
from app.agents.outputs import ClassificationResult, DraftReply
from app.models import AiRun, KbArticle, Reply, Ticket
from app.models.enums import AgentName, RunStatus, StepState, TicketCategory, TicketStatus
from app.models.kb_article import EMBEDDING_DIM
from app.services import runner

NEW_TICKET = {
    "customer_name": "Asha Rao",
    "customer_email": "asha.rao@example.com",
    "subject": "Cannot log in",
    "body": "I forgot my password and cannot log in.",
}
CLASSIFICATION = ClassificationResult(
    category="ACCOUNT",  # type: ignore[arg-type]
    priority="MEDIUM",  # type: ignore[arg-type]
    sentiment="NEUTRAL",  # type: ignore[arg-type]
    confidence=0.9,
    reasoning="Login problem",
)
DRAFT = "Hi Asha, click Forgot password on the login page."


def add_article(db: Session, title: str) -> KbArticle:
    article = KbArticle(
        title=title,
        content="Some article content for tests.",
        category=TicketCategory.ACCOUNT,
        embedding=[0.1] * EMBEDDING_DIM,
    )
    db.add(article)
    db.commit()
    return article


def drafting_flow(source_ids: list[int], scores: dict[int, float]):
    """Fake Flow: all steps DONE, searcher output with scores, a draft citing `source_ids`."""

    def run(*args: Any, on_step: Any = None, **kwargs: Any) -> TicketFlowState:
        articles = [{"id": i, "title": "t", "score": s, "reason": ""} for i, s in scores.items()]
        on_step(AgentName.CLASSIFIER, StepState.RUNNING, None)
        on_step(AgentName.CLASSIFIER, StepState.DONE, CLASSIFICATION.model_dump(mode="json"))
        on_step(AgentName.KB_SEARCHER, StepState.RUNNING, None)
        on_step(AgentName.KB_SEARCHER, StepState.DONE, {"articles": articles})
        on_step(AgentName.REPLY_WRITER, StepState.RUNNING, None)
        on_step(AgentName.REPLY_WRITER, StepState.DONE, {"body": DRAFT})
        draft = DraftReply(body=DRAFT, source_article_ids=source_ids, grounded=True)
        return TicketFlowState(classification=CLASSIFICATION, draft=draft)

    return run


def add_ticket_with_status(db: Session, status: TicketStatus, with_reply: bool) -> Ticket:
    ticket = Ticket(**NEW_TICKET, status=status)
    db.add(ticket)
    db.flush()
    if with_reply:
        db.add(Reply(ticket_id=ticket.id, draft_body=DRAFT, source_article_ids=[]))
    db.commit()
    return ticket


# ---------- BE-009: create runs the pipeline ----------


def test_create_returns_queued_run_then_background_drafts(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    reset = add_article(db, "Resetting your password")
    gone = add_article(db, "Old article")
    monkeypatch.setattr(
        runner, "run_ticket_flow", drafting_flow([reset.id, gone.id], {reset.id: 0.69})
    )
    db.delete(gone)  # deleted after the draft cited it
    db.commit()

    created = client.post("/api/tickets", json=NEW_TICKET)

    assert created.status_code == 201
    body = created.json()
    assert body["status"] == "NEW"
    assert body["latest_run"]["status"] == "QUEUED"
    assert body["reply"] is None

    detail = client.get(f"/api/tickets/{body['id']}").json()
    assert detail["status"] == "AI_DRAFTED"
    assert detail["category"] == "ACCOUNT"
    assert detail["confidence"] == 0.9
    assert detail["latest_run"]["status"] == "DONE"
    assert detail["latest_run"]["duration_ms"] is not None
    assert detail["reply"]["draft_body"] == DRAFT
    assert detail["reply"]["final_body"] is None
    assert detail["sources"] == [
        {"id": reset.id, "title": "Resetting your password", "score": 0.69, "deleted": False},
        {"id": gone.id, "title": None, "score": None, "deleted": True},
    ]


def test_ai_trace_explains_the_finished_run(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    reset = add_article(db, "Resetting your password")
    monkeypatch.setattr(runner, "run_ticket_flow", drafting_flow([reset.id], {reset.id: 0.69}))
    ticket_id = client.post("/api/tickets", json=NEW_TICKET).json()["id"]

    response = client.get(f"/api/tickets/{ticket_id}/ai-trace")

    assert response.status_code == 200
    trace = response.json()
    assert trace["decision"]["outcome"] == "DRAFTED"
    assert [step["agent"] for step in trace["steps"]] == [
        "CLASSIFIER",
        "KB_SEARCHER",
        "REPLY_WRITER",
    ]
    assert trace["classification"]["category"] == "ACCOUNT"
    assert trace["articles"][0]["score"] == 0.69
    assert trace["confidence_threshold"] == 0.6


def test_ai_trace_of_unknown_ticket_is_404(client: TestClient) -> None:
    response = client.get("/api/tickets/9999/ai-trace")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


def test_failed_run_is_shown_on_the_ticket(client: TestClient) -> None:
    # conftest's default fake Flow fails every run ("No LLM in tests").
    ticket_id = client.post("/api/tickets", json=NEW_TICKET).json()["id"]

    detail = client.get(f"/api/tickets/{ticket_id}").json()

    assert detail["status"] == "NEW"
    assert detail["latest_run"]["status"] == "FAILED"
    assert detail["latest_run"]["error_message"] == "No LLM in tests"


# ---------- BE-010: status for polling ----------


def test_status_lists_steps_in_pipeline_order(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.NEW, with_reply=False)
    run = runner.start_run(db, ticket)
    run.status = RunStatus.RUNNING
    run.steps[0].state = StepState.DONE
    run.steps[1].state = StepState.RUNNING
    run.steps[0].output = {"big": "x" * 1000}
    db.commit()

    response = client.get(f"/api/tickets/{ticket.id}/status")

    assert response.status_code == 200
    body = response.json()
    assert body["ticket_status"] == "NEW"
    assert body["run"]["id"] == run.id
    assert body["run"]["status"] == "RUNNING"
    assert [(s["agent"], s["state"]) for s in body["steps"]] == [
        ("CLASSIFIER", "DONE"),
        ("KB_SEARCHER", "RUNNING"),
        ("REPLY_WRITER", "PENDING"),
    ]
    assert "output" not in body["steps"][0]  # kept small for polling


def test_status_uses_the_latest_run(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.NEW, with_reply=False)
    runner.start_run(db, ticket).status = RunStatus.FAILED
    latest = runner.start_run(db, ticket)

    assert client.get(f"/api/tickets/{ticket.id}/status").json()["run"]["id"] == latest.id


def test_status_without_run(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.NEW, with_reply=False)

    body = client.get(f"/api/tickets/{ticket.id}/status").json()

    assert body == {"ticket_status": "NEW", "run": None, "steps": []}


def test_status_of_unknown_ticket_is_404(client: TestClient) -> None:
    response = client.get("/api/tickets/999/status")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


# ---------- BE-011: review actions ----------


def test_approve_as_is(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    response = client.post(f"/api/tickets/{ticket.id}/approve")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "APPROVED"
    assert body["reply"]["final_body"] == DRAFT
    assert body["reply"]["edited"] is False
    assert body["reply"]["review_action"] == "APPROVED"
    assert body["reply"]["reviewed_at"] is not None


def test_approve_with_the_same_text_is_not_edited(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    body = client.post(f"/api/tickets/{ticket.id}/approve", json={"body": f"  {DRAFT} "}).json()

    assert body["reply"]["edited"] is False


def test_approve_edited(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    body = client.post(f"/api/tickets/{ticket.id}/approve", json={"body": "Hi Asha, fixed."}).json()

    assert body["reply"]["final_body"] == "Hi Asha, fixed."
    assert body["reply"]["edited"] is True
    assert body["reply"]["draft_body"] == DRAFT


@pytest.mark.parametrize("bad_body", [{"body": "   "}, {"body": "x" * 5001}, {"other": "x"}])
def test_approve_validates_the_body(client: TestClient, db: Session, bad_body: dict) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    response = client.post(f"/api/tickets/{ticket.id}/approve", json=bad_body)

    assert response.status_code == 422


def test_reject_stores_the_reason(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    body = client.post(
        f"/api/tickets/{ticket.id}/reject", json={"reason": "Wrong refund policy"}
    ).json()

    assert body["status"] == "REJECTED"
    assert body["reply"]["review_action"] == "REJECTED"
    assert body["reply"]["reject_reason"] == "Wrong refund policy"


@pytest.mark.parametrize("bad_body", [{}, {"reason": "no"}, {"reason": "x" * 501}])
def test_reject_needs_a_reason(client: TestClient, db: Session, bad_body: dict) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)

    response = client.post(f"/api/tickets/{ticket.id}/reject", json=bad_body)

    assert response.status_code == 422
    assert "reason" in response.json()["field_errors"]


@pytest.mark.parametrize(
    "status",
    [TicketStatus.NEW, TicketStatus.ESCALATED, TicketStatus.APPROVED, TicketStatus.RESOLVED],
)
@pytest.mark.parametrize("action", ["approve", "reject"])
def test_approve_and_reject_only_from_ai_drafted(
    client: TestClient, db: Session, status: TicketStatus, action: str
) -> None:
    ticket = add_ticket_with_status(db, status, with_reply=True)

    body = {"reason": "Not good"} if action == "reject" else None
    response = client.post(f"/api/tickets/{ticket.id}/{action}", json=body)

    assert response.status_code == 409
    assert response.json()["code"] == "INVALID_STATUS_TRANSITION"
    db.expire_all()
    assert db.get(Ticket, ticket.id).status == status  # type: ignore[union-attr]


@pytest.mark.parametrize(
    "status", [TicketStatus.APPROVED, TicketStatus.REJECTED, TicketStatus.ESCALATED]
)
def test_resolve_from_the_allowed_statuses(
    client: TestClient, db: Session, status: TicketStatus
) -> None:
    ticket = add_ticket_with_status(db, status, with_reply=False)

    response = client.post(f"/api/tickets/{ticket.id}/resolve")

    assert response.status_code == 200
    assert response.json()["status"] == "RESOLVED"


@pytest.mark.parametrize(
    "status", [TicketStatus.NEW, TicketStatus.AI_DRAFTED, TicketStatus.RESOLVED]
)
def test_resolve_refused_elsewhere(client: TestClient, db: Session, status: TicketStatus) -> None:
    ticket = add_ticket_with_status(db, status, with_reply=False)

    response = client.post(f"/api/tickets/{ticket.id}/resolve")

    assert response.status_code == 409


def test_review_unknown_ticket_is_404(client: TestClient) -> None:
    assert client.post("/api/tickets/999/approve").status_code == 404


def test_delete_ticket_removes_runs_and_replies(client: TestClient, db: Session) -> None:
    ticket = add_ticket_with_status(db, TicketStatus.AI_DRAFTED, with_reply=True)
    runner.start_run(db, ticket)

    assert client.delete(f"/api/tickets/{ticket.id}").status_code == 204
    db.expire_all()
    assert db.query(AiRun).count() == 0
    assert db.query(Reply).count() == 0
