"""Emails to the customer: ticket received, the approved reply, and ticket resolved.

They run as FastAPI background tasks after the change is saved, so an SMTP problem never blocks or
fails the API call: it is logged (ticket id and error type only, never the address or text).
"""

import logging
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage

from app.core.config import settings
from app.services import customer_email_templates
from app.services.customer_email_templates import EmailContent, TicketInfo

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CustomerEmail:
    """Who gets the email and which ticket it is about (plain values, no database objects)."""

    ticket_id: int
    to: str
    name: str
    subject: str


def _connect() -> smtplib.SMTP:
    """Open the SMTP connection the settings ask for (SSL, STARTTLS or plain)."""
    if settings.smtp_use_ssl:
        return smtplib.SMTP_SSL(
            settings.smtp_host, settings.smtp_port, timeout=10, context=ssl.create_default_context()
        )
    smtp = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10)
    if settings.smtp_use_tls:
        smtp.starttls(context=ssl.create_default_context())
    return smtp


def _send(email: CustomerEmail, content: EmailContent) -> None:
    """Send one email (plain text with the HTML version as an alternative); never raises."""
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = email.to
    message["Subject"] = content.subject
    message.set_content(content.text)
    message.add_alternative(content.html, subtype="html")
    try:
        with _connect() as smtp:
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
        logger.info("Customer email sent for ticket %s", email.ticket_id)
    except (OSError, smtplib.SMTPException, ValueError) as error:
        logger.warning(
            "Customer email for ticket %s failed: %s", email.ticket_id, type(error).__name__
        )


def _info(email: CustomerEmail) -> TicketInfo:
    return TicketInfo(ticket_id=email.ticket_id, name=email.name, subject=email.subject)


def send_ticket_received(email: CustomerEmail) -> None:
    """After create: we got the request and the team will answer.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Background task of `POST /api/tickets`.
    """
    _send(email, customer_email_templates.ticket_received(_info(email)))


def send_reply(email: CustomerEmail, body: str) -> None:
    """After approve: the approved reply (as drafted or edited by the reviewer).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Background task of `POST /api/tickets/{id}/approve`.
    """
    _send(email, customer_email_templates.reply(_info(email), body))


def send_resolved(email: CustomerEmail, message: str | None) -> None:
    """After resolve: the reviewer's message when there is one, else a short "resolved" note.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description Background task of `POST /api/tickets/{id}/resolve`.
    """
    _send(email, customer_email_templates.resolved(_info(email), message))
