"""Email templates (escaping, copyright) and the SMTP connection modes."""

import smtplib
from unittest.mock import MagicMock

import pytest

from app.core.config import settings
from app.services import email_templates

# Taken at import time: the autouse `outbox` fixture replaces send_email during every test.
from app.services.email_service import send_email as real_send_email
from app.utils.time import utc_now


def test_templates_escape_user_values_and_carry_the_copyright():
    content = email_templates.account_created('<b>Eve</b>"', "eve@example.com", "Ab1!<x>&y")

    assert "<b>Eve</b>" not in content.html
    assert "&lt;b&gt;Eve&lt;/b&gt;" in content.html
    assert "Ab1!&lt;x&gt;&amp;y" in content.html
    assert f"\N{COPYRIGHT SIGN} {utc_now().year} SupportDesk. All rights reserved." in content.html
    assert "All rights reserved." in content.text
    assert "Temporary password: Ab1!<x>&y" in content.text


@pytest.mark.parametrize(
    "build",
    [
        lambda: email_templates.password_reset_by_admin("Ann", "ann@example.com", "Ab1!abcd"),
        lambda: email_templates.welcome("Ann"),
        lambda: email_templates.reset_link("Ann", "http://localhost:5173/reset?token=x", 30),
    ],
)
def test_every_template_has_a_login_or_reset_link(build):
    content = build()

    assert content.subject
    assert "http://localhost:5173/" in content.html
    assert "All rights reserved." in content.html


def _fake_smtp(monkeypatch, name):
    """Replace smtplib.SMTP or smtplib.SMTP_SSL; returns (class mock, connection mock)."""
    connection = MagicMock()
    connection.__enter__.return_value = connection
    factory = MagicMock(return_value=connection)
    monkeypatch.setattr(smtplib, name, factory)
    return factory, connection


def test_ssl_mode_connects_with_smtp_ssl_and_logs_in(monkeypatch):
    monkeypatch.setattr(settings, "smtp_use_ssl", True)
    monkeypatch.setattr(settings, "smtp_port", 465)
    monkeypatch.setattr(settings, "smtp_user", "sender@example.com")
    monkeypatch.setattr(settings, "smtp_password", "app-password")  # pragma: allowlist secret
    ssl_factory, connection = _fake_smtp(monkeypatch, "SMTP_SSL")
    plain_factory, _ = _fake_smtp(monkeypatch, "SMTP")

    real_send_email("ann@example.com", email_templates.welcome("Ann"))

    assert ssl_factory.call_args.args[1] == 465
    assert plain_factory.call_count == 0
    connection.login.assert_called_once_with("sender@example.com", "app-password")
    message = connection.send_message.call_args.args[0]
    assert message["To"] == "ann@example.com"
    assert message["Subject"] == "Welcome to SupportDesk"


def test_plain_mode_with_starttls(monkeypatch):
    monkeypatch.setattr(settings, "smtp_use_ssl", False)
    monkeypatch.setattr(settings, "smtp_use_tls", True)
    monkeypatch.setattr(settings, "smtp_user", "")
    _, connection = _fake_smtp(monkeypatch, "SMTP")

    real_send_email("ann@example.com", email_templates.welcome("Ann"))

    connection.starttls.assert_called_once()
    connection.login.assert_not_called()
    connection.send_message.assert_called_once()


def test_smtp_failure_is_logged_not_raised(monkeypatch, caplog):
    monkeypatch.setattr(settings, "smtp_use_ssl", False)
    monkeypatch.setattr(settings, "smtp_use_tls", False)
    factory, _ = _fake_smtp(monkeypatch, "SMTP")
    factory.side_effect = OSError("connection refused")

    real_send_email("ann@example.com", email_templates.welcome("Ann"))

    assert "Could not send email" in caplog.text
    assert "ann@example.com" not in caplog.text
