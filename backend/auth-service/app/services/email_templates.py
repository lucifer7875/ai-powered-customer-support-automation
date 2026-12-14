"""Email templates: one branded HTML layout plus a plain-text version of every email.

Every value that comes from a user (name, email, password, link) is HTML-escaped. Styles are inline
and the layout uses tables, because many email clients ignore <style> blocks and flexbox.
"""

from dataclasses import dataclass
from html import escape

from app.core.config import settings
from app.utils.time import utc_now

# Colours of the web app (app.css): brand teal, slate text, light slate page.
_BRAND = "#0F766E"
_TEXT = "#0F172A"
_MUTED = "#64748B"
_PAGE = "#F1F5F9"
_BORDER = "#E2E8F0"
_FONT = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
_MONO = "'Geist Mono', SFMono-Regular, Menlo, Consolas, monospace"


@dataclass
class EmailContent:
    """Subject and both bodies of one email."""

    subject: str
    text: str
    html: str


def login_url() -> str:
    return f"{settings.frontend_url.rstrip('/')}/login"


def _copyright() -> str:
    return f"\N{COPYRIGHT SIGN} {utc_now().year} {settings.email_brand_name}. All rights reserved."


def _text_footer() -> str:
    return f"\n--\n{_copyright()}\nThis is an automatic message, please do not reply.\n"


def _paragraph(text: str) -> str:
    """One body paragraph; `text` must already be escaped."""
    return f'<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:{_TEXT};">{text}</p>'


def _button(label: str, url: str) -> str:
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">'
        f'<tr><td style="border-radius:8px;background:{_BRAND};">'
        f'<a href="{escape(url)}" style="display:inline-block;padding:12px 24px;font-size:15px;'
        f'font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">'
        f"{escape(label)}</a></td></tr></table>"
    )


def _credentials_box(email: str, password: str) -> str:
    """Email + temporary password in a bordered box, the password in a monospace font."""
    row = (
        '<tr><td style="padding:4px 0;font-size:13px;color:{muted};width:140px;">{label}</td>'
        '<td style="padding:4px 0;font-size:15px;color:{text};{extra}">{value}</td></tr>'
    )
    rows = row.format(
        muted=_MUTED, text=_TEXT, label="Email", extra="", value=escape(email)
    ) + row.format(
        muted=_MUTED,
        text=_TEXT,
        label="Temporary password",
        extra=f"font-family:{_MONO};font-weight:600;letter-spacing:0.5px;",
        value=escape(password),
    )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="margin:0 0 20px;background:{_PAGE};border:1px solid {_BORDER};'
        'border-radius:8px;"><tr><td style="padding:16px 20px;">'
        f'<table role="presentation" cellpadding="0" cellspacing="0">{rows}</table>'
        "</td></tr></table>"
    )


def _note(text: str) -> str:
    """Small muted line at the end of the body; `text` must already be escaped."""
    return f'<p style="margin:0;font-size:13px;line-height:20px;color:{_MUTED};">{text}</p>'


def _layout(*, preheader: str, heading: str, body: str) -> str:
    """The branded page: header band, white card with the body, copyright footer.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description `preheader` is the hidden preview line inbox lists show; `body` is ready HTML.
    """
    brand = escape(settings.email_brand_name)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(heading)}</title>
</head>
<body style="margin:0;padding:0;background:{_PAGE};font-family:{_FONT};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_PAGE};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td style="background:{_BRAND};border-radius:12px 12px 0 0;padding:24px 32px;">
<span style="font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.2px;">{brand}</span>
</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid {_BORDER};border-top:0;
border-radius:0 0 12px 12px;padding:32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:{_TEXT};">{escape(heading)}</h1>
{body}
</td></tr>
<tr><td align="center" style="padding:24px 16px 0;font-size:12px;line-height:18px;color:{_MUTED};">
{escape(_copyright())}<br>This is an automatic message, please do not reply.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""


def account_created(name: str, email: str, password: str) -> EmailContent:
    """Login details for a new user; they must choose their own password at the first login."""
    brand = settings.email_brand_name
    url = login_url()
    text = (
        f"Hi {name},\n\n"
        f"An account was created for you on {brand}.\n\n"
        f"Email: {email}\n"
        f"Temporary password: {password}\n\n"
        f"Log in here: {url}\n\n"
        "At your first login you will be asked to choose your own password.\n"
        "If you did not expect this email, please contact your administrator."
        f"{_text_footer()}"
    )
    body = (
        _paragraph(f"Hi {escape(name)},")
        + _paragraph(f"An account was created for you on {escape(brand)}. Here are your details:")
        + _credentials_box(email, password)
        + _button("Log in", url)
        + _note(
            "At your first login you will be asked to choose your own password. "
            "If you did not expect this email, please contact your administrator."
        )
    )
    html = _layout(
        preheader="Your login details are inside.", heading="Your account is ready", body=body
    )
    return EmailContent(subject=f"Your {brand} account is ready", text=text, html=html)


def password_reset_by_admin(name: str, email: str, password: str) -> EmailContent:
    """New temporary password set by a Super Admin; the user must change it at the next login."""
    brand = settings.email_brand_name
    url = login_url()
    text = (
        f"Hi {name},\n\n"
        f"An administrator has reset your {brand} password.\n\n"
        f"Email: {email}\n"
        f"Temporary password: {password}\n\n"
        f"Log in here: {url}\n\n"
        "You will be asked to choose a new password right after you log in.\n"
        "If you did not ask for this, please contact your administrator."
        f"{_text_footer()}"
    )
    body = (
        _paragraph(f"Hi {escape(name)},")
        + _paragraph(f"An administrator has reset your {escape(brand)} password.")
        + _credentials_box(email, password)
        + _button("Log in", url)
        + _note(
            "You will be asked to choose a new password right after you log in. "
            "If you did not ask for this, please contact your administrator."
        )
    )
    html = _layout(
        preheader="Your new temporary password is inside.",
        heading="Your password was reset",
        body=body,
    )
    return EmailContent(subject=f"Your {brand} password was reset", text=text, html=html)


def welcome(name: str) -> EmailContent:
    """Sent once, after the user chose their own password at the first login."""
    brand = settings.email_brand_name
    url = login_url()
    text = (
        f"Hi {name},\n\n"
        f"Welcome to {brand}! Your password is set and your account is ready to use.\n\n"
        f"Log in here: {url}\n\n"
        "If you did not change your password, reset it from the login page at once."
        f"{_text_footer()}"
    )
    body = (
        _paragraph(f"Hi {escape(name)},")
        + _paragraph(
            f"Welcome to {escape(brand)}! Your password is set and your account is ready to use."
        )
        + _button(f"Go to {brand}", url)
        + _note("If you did not change your password, reset it from the login page at once.")
    )
    html = _layout(
        preheader="Your account is ready to use.", heading=f"Welcome to {brand}", body=body
    )
    return EmailContent(subject=f"Welcome to {brand}", text=text, html=html)


def reset_link(name: str, link: str, minutes: int) -> EmailContent:
    """The "forgot password" email with a single-use link."""
    brand = settings.email_brand_name
    text = (
        f"Hi {name},\n\n"
        f"Use this link to set a new password. It works once and expires in {minutes} minutes:\n"
        f"{link}\n\n"
        "If you did not ask for this, you can ignore this email."
        f"{_text_footer()}"
    )
    body = (
        _paragraph(f"Hi {escape(name)},")
        + _paragraph(
            "Use the button below to set a new password. "
            f"The link works once and expires in {minutes} minutes."
        )
        + _button("Reset your password", link)
        + _note("If you did not ask for this, you can ignore this email.")
    )
    html = _layout(
        preheader=f"This link expires in {minutes} minutes.",
        heading="Reset your password",
        body=body,
    )
    return EmailContent(subject=f"Reset your {brand} password", text=text, html=html)
