"""Sends emails over SMTP (locally Mailpit catches them on port 1025; Gmail uses SSL on 465)."""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import settings
from app.services import email_templates
from app.services.email_templates import EmailContent

logger = logging.getLogger(__name__)


def _connect() -> smtplib.SMTP:
    """Open the SMTP connection the settings ask for (SSL, STARTTLS or plain)."""
    if settings.smtp_use_ssl:
        # Port 465: the connection is encrypted from the first byte.
        return smtplib.SMTP_SSL(
            settings.smtp_host,
            settings.smtp_port,
            timeout=10,
            context=ssl.create_default_context(),
        )
    smtp = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10)
    if settings.smtp_use_tls:
        # Port 587: start plain, then upgrade to TLS.
        smtp.starttls(context=ssl.create_default_context())
    return smtp


def send_email(to: str, content: EmailContent) -> None:
    """Send one email; failures are logged (without the address) and never raised.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Runs as a background task, so the API response never waits for SMTP. Sends the
    plain-text body with the HTML version as an alternative.
    """
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to
    message["Subject"] = content.subject
    message.set_content(content.text)
    message.add_alternative(content.html, subtype="html")
    try:
        with _connect() as smtp:
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        logger.exception("Could not send email %r", content.subject)


def send_reset_email(to: str, name: str, link: str) -> None:
    """The "reset your password" email with a single-use link."""
    send_email(to, email_templates.reset_link(name, link, settings.reset_token_minutes))


def send_account_created_email(to: str, name: str, password: str) -> None:
    """Login details (email + temporary password) for a new user."""
    send_email(to, email_templates.account_created(name, to, password))


def send_admin_reset_email(to: str, name: str, password: str) -> None:
    """The new temporary password after a Super Admin reset it."""
    send_email(to, email_templates.password_reset_by_admin(name, to, password))


def send_welcome_email(to: str, name: str) -> None:
    """Welcome, sent once after the user chose their own password."""
    send_email(to, email_templates.welcome(name))
