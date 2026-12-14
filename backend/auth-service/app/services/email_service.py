"""Sends emails over SMTP (locally Mailpit catches them on port 1025)."""

import logging
import smtplib
from email.message import EmailMessage
from html import escape

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_email(to: str, subject: str, text: str, html: str) -> None:
    """Send one email; failures are logged (without the address) and never raised.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Runs as a background task, so the API response never waits for SMTP.
    """
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(text)
    message.add_alternative(html, subtype="html")
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        logger.exception("Could not send email %r", subject)


def send_reset_email(to: str, name: str, link: str) -> None:
    """The "reset your password" email with a single-use link."""
    minutes = settings.reset_token_minutes
    text = (
        f"Hi {name},\n\n"
        f"Use this link to set a new password. It works once and expires in {minutes} minutes:\n"
        f"{link}\n\n"
        "If you did not ask for this, you can ignore this email.\n"
    )
    html = (
        f"<p>Hi {escape(name)},</p>"
        "<p>Use this link to set a new password. "
        f"It works once and expires in {minutes} minutes:</p>"
        f'<p><a href="{escape(link)}">Reset your password</a></p>'
        "<p>If you did not ask for this, you can ignore this email.</p>"
    )
    send_email(to, "Reset your SupportDesk password", text, html)
