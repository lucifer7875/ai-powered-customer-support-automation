"""Customer emails: received on create, the reply on approve, resolved (or a message) on resolve.

`client` runs background tasks before the call returns, so the email is in `sent_emails` at once.
"""

from email.message import EmailMessage

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Reply, Ticket
from app.models.enums import TicketStatus
from app.services import customer_email
from app.services.customer_email import CustomerEmail

NEW_TICKET = {
    "customer_name": "Khushi Patel",
    "customer_email": "khushi@example.com",
    "subject": "Password reset email not arriving",
    "body": "I requested a reset three times but no email arrives.",
}
DRAFT = "Hi Khushi, please check the spam folder and request a new link."


def add_ticket(db: Session, status: TicketStatus, with_reply: bool = False) -> Ticket:
    ticket = Ticket(**NEW_TICKET, status=status)
    db.add(ticket)
    db.flush()
    if with_reply:
        db.add(Reply(ticket_id=ticket.id, draft_body=DRAFT, source_article_ids=[]))
    db.commit()
    return ticket


def text_of(message: EmailMessage) -> str:
    part = message.get_body(preferencelist=("plain",))
    assert part is not None
    return part.get_content()


def test_create_emails_that_the_request_was_received(
    client: TestClient, sent_emails: list[EmailMessage]
) -> None:
    ticket_id = client.post("/api/tickets", json=NEW_TICKET).json()["id"]

    assert len(sent_emails) == 1
    email = sent_emails[0]
    assert email["To"] == "khushi@example.com"
    assert email["Subject"] == f"We received your request [#{ticket_id}]: {NEW_TICKET['subject']}"
    assert "Hi Khushi Patel" in text_of(email)
    assert f"Ticket: #{ticket_id}" in text_of(email)
    assert "Status: Received" in text_of(email)


def test_approve_emails_the_draft(
    client: TestClient, db: Session, sent_emails: list[EmailMessage]
) -> None:
    ticket = add_ticket(db, TicketStatus.AI_DRAFTED, with_reply=True)

    client.post(f"/api/tickets/{ticket.id}/approve")

    assert len(sent_emails) == 1
    assert sent_emails[0]["Subject"] == f"Re: {NEW_TICKET['subject']} [#{ticket.id}]"
    assert DRAFT in text_of(sent_emails[0])


def test_approve_emails_the_edited_reply(
    client: TestClient, db: Session, sent_emails: list[EmailMessage]
) -> None:
    ticket = add_ticket(db, TicketStatus.AI_DRAFTED, with_reply=True)

    client.post(f"/api/tickets/{ticket.id}/approve", json={"body": "Edited answer for Khushi."})

    assert "Edited answer for Khushi." in text_of(sent_emails[0])
    assert DRAFT not in text_of(sent_emails[0])


def test_refused_approve_sends_nothing(
    client: TestClient, db: Session, sent_emails: list[EmailMessage]
) -> None:
    ticket = add_ticket(db, TicketStatus.ESCALATED)

    response = client.post(f"/api/tickets/{ticket.id}/approve")

    assert response.status_code == 409
    assert sent_emails == []


def test_resolve_without_message_sends_the_resolved_note(
    client: TestClient, db: Session, sent_emails: list[EmailMessage]
) -> None:
    ticket = add_ticket(db, TicketStatus.APPROVED)

    response = client.post(f"/api/tickets/{ticket.id}/resolve")

    assert response.status_code == 200
    assert response.json()["resolution_message"] is None
    assert sent_emails[0]["Subject"].startswith(f"Your request is resolved [#{ticket.id}]")
    assert "has resolved your request" in text_of(sent_emails[0])


def test_resolve_with_message_stores_and_emails_it(
    client: TestClient, db: Session, sent_emails: list[EmailMessage]
) -> None:
    ticket = add_ticket(db, TicketStatus.ESCALATED)

    response = client.post(
        f"/api/tickets/{ticket.id}/resolve", json={"message": "  We fixed your account.  "}
    )

    assert response.status_code == 200
    assert response.json()["resolution_message"] == "We fixed your account."
    assert sent_emails[0]["Subject"].startswith(f"Your request is resolved [#{ticket.id}]")
    assert "We fixed your account." in text_of(sent_emails[0])
    assert "Here is the final update from our support team:" in text_of(sent_emails[0])


def test_resolve_message_is_validated(client: TestClient, db: Session) -> None:
    ticket = add_ticket(db, TicketStatus.REJECTED)

    too_long = client.post(f"/api/tickets/{ticket.id}/resolve", json={"message": "x" * 5001})
    extra = client.post(f"/api/tickets/{ticket.id}/resolve", json={"message": "Hi", "cc": "x"})

    assert too_long.status_code == 422
    assert extra.status_code == 422


def test_html_part_escapes_customer_text(sent_emails: list[EmailMessage]) -> None:
    email = CustomerEmail(ticket_id=7, to="a@example.com", name="<b>Eve</b>", subject="Hi")

    customer_email.send_ticket_received(email)

    html_part = sent_emails[0].get_body(preferencelist=("html",))
    assert html_part is not None
    assert "&lt;b&gt;Eve&lt;/b&gt;" in html_part.get_content()


def test_subject_line_breaks_are_removed(sent_emails: list[EmailMessage]) -> None:
    email = CustomerEmail(ticket_id=7, to="a@example.com", name="Eve", subject="Hi\nBcc: x@y.z")

    customer_email.send_reply(email, "Answer")

    assert "\n" not in sent_emails[0]["Subject"]


def test_smtp_failure_is_logged_not_raised(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def broken() -> None:
        raise OSError("connection refused")

    monkeypatch.setattr(customer_email, "_connect", broken)
    email = CustomerEmail(ticket_id=7, to="a@example.com", name="Eve", subject="Hi")

    customer_email.send_ticket_received(email)

    assert "Customer email for ticket 7 failed: OSError" in caplog.text
    assert "a@example.com" not in caplog.text


def html_of(message: EmailMessage) -> str:
    part = message.get_body(preferencelist=("html",))
    assert part is not None
    return part.get_content()


def test_html_has_the_branded_layout_and_ticket_box(sent_emails: list[EmailMessage]) -> None:
    email = CustomerEmail(ticket_id=7, to="a@example.com", name="Eve", subject="Login fails")

    customer_email.send_reply(email, "Hi Eve,\n\nPlease reset your password.\nThanks!")

    html = html_of(sent_emails[0])
    assert "Our answer to your request" in html
    assert "#7" in html and "Login fails" in html and "Answered" in html
    # Paragraphs and line breaks of the reply are kept.
    assert "<p" in html and "Please reset your password.<br>Thanks!" in html
    assert "Status: Answered" in text_of(sent_emails[0])
