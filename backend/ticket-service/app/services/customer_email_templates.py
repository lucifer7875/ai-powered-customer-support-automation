"""Customer email templates: one branded HTML layout plus a plain-text version of every email.

Same look as the auth service emails (teal header band, white card, muted footer). Every value
that comes from a customer or a reviewer (name, subject, reply, message) is HTML-escaped. Styles
are inline and the layout uses tables, because many email clients ignore <style> and flexbox.
"""

from dataclasses import dataclass
from datetime import UTC, datetime
from html import escape

from app.core.config import settings

# Colours of the web app (app.css): brand teal, slate text, light slate page.
_BRAND = "#0F766E"
_BRAND_SOFT = "#F0FDFA"
_TEXT = "#0F172A"
_MUTED = "#64748B"
_PAGE = "#F1F5F9"
_BORDER = "#E2E8F0"
_FONT = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

# Status pill per email: (label, text colour, background).
_STATUS = {
    "received": ("Received", "#1D4ED8", "#DBEAFE"),
    "answered": ("Answered", "#0F766E", "#CCFBF1"),
    "resolved": ("Resolved", "#15803D", "#DCFCE7"),
}


@dataclass(frozen=True)
class EmailContent:
    """Subject and both bodies of one email."""

    subject: str
    text: str
    html: str


@dataclass(frozen=True)
class TicketInfo:
    """What every customer email shows about the ticket."""

    ticket_id: int
    name: str
    subject: str


def _one_line(text: str) -> str:
    # Subjects must not contain line breaks (they could inject headers).
    return " ".join(text.split())


def _copyright() -> str:
    year = datetime.now(UTC).year
    return f"\N{COPYRIGHT SIGN} {year} {settings.email_brand_name}. All rights reserved."


def _text_footer() -> str:
    return (
        f"\n\n{settings.email_brand_name} Support\n--\n{_copyright()}\n"
        "This is an automatic message, please do not reply.\n"
    )


def _text_ticket(ticket: TicketInfo, status: str) -> str:
    label = _STATUS[status][0]
    return f"Ticket: #{ticket.ticket_id}\nSubject: {_one_line(ticket.subject)}\nStatus: {label}"


def _paragraph(text: str) -> str:
    """One body paragraph; `text` must already be escaped."""
    return f'<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:{_TEXT};">{text}</p>'


def _note(text: str) -> str:
    """Small muted line at the end of the body; `text` must already be escaped."""
    return f'<p style="margin:0;font-size:13px;line-height:20px;color:{_MUTED};">{text}</p>'


def _message_block(text: str) -> str:
    """A reply or message in a quoted box: escaped, line breaks and paragraphs kept."""
    blocks = [block.strip() for block in text.strip().split("\n\n") if block.strip()]
    paragraphs = "".join(
        f'<p style="margin:0 0 12px;font-size:15px;line-height:24px;color:{_TEXT};">'
        f"{escape(block).replace(chr(10), '<br>')}</p>"
        for block in blocks
    )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="margin:0 0 24px;background:{_BRAND_SOFT};border-left:4px solid {_BRAND};'
        f'border-radius:0 8px 8px 0;"><tr><td style="padding:16px 20px 4px;">{paragraphs}'
        "</td></tr></table>"
    )


def _ticket_box(ticket: TicketInfo, status: str) -> str:
    """Ticket number, subject and a coloured status pill in a bordered box."""
    label, colour, background = _STATUS[status]
    row = (
        '<tr><td style="padding:4px 16px 4px 0;font-size:13px;color:{muted};'
        'vertical-align:top;width:80px;">{label}</td>'
        '<td style="padding:4px 0;font-size:15px;color:{text};">{value}</td></tr>'
    )
    pill = (
        f'<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;'
        f'font-weight:600;color:{colour};background:{background};">{label}</span>'
    )
    rows = (
        row.format(muted=_MUTED, text=_TEXT, label="Ticket", value=f"#{ticket.ticket_id}")
        + row.format(muted=_MUTED, text=_TEXT, label="Subject", value=escape(ticket.subject))
        + row.format(muted=_MUTED, text=_TEXT, label="Status", value=pill)
    )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="margin:0 0 20px;background:{_PAGE};border:1px solid {_BORDER};'
        'border-radius:8px;"><tr><td style="padding:12px 20px;">'
        f'<table role="presentation" cellpadding="0" cellspacing="0">{rows}</table>'
        "</td></tr></table>"
    )


def _layout(*, preheader: str, heading: str, body: str) -> str:
    """The branded page: header band, white card with the body, copyright footer.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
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
<span style="font-size:14px;color:#CCFBF1;"> &middot; Support</span>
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


def ticket_received(ticket: TicketInfo) -> EmailContent:
    """After create: we got the request; what happens next."""
    heading = "We received your request"
    intro = (
        "Thank you for contacting us. Your request is now in our queue and our support team "
        "will get back to you by email as soon as possible."
    )
    next_step = "Keep the ticket number above if you contact us again about this request."
    html = _layout(
        preheader=f"Ticket #{ticket.ticket_id}: we will get back to you soon.",
        heading=heading,
        body=_paragraph(f"Hi {escape(ticket.name)},")
        + _paragraph(escape(intro))
        + _ticket_box(ticket, "received")
        + _note(escape(next_step)),
    )
    text = (
        f"{heading}\n\nHi {ticket.name},\n\n{intro}\n\n{_text_ticket(ticket, 'received')}\n\n"
        f"{next_step}{_text_footer()}"
    )
    subject = f"We received your request [#{ticket.ticket_id}]: {_one_line(ticket.subject)}"
    return EmailContent(subject=subject, text=text, html=html)


def reply(ticket: TicketInfo, body: str) -> EmailContent:
    """After approve: the approved reply (it already greets the customer)."""
    heading = "Our answer to your request"
    closing = "If this does not solve your problem, please create a new request and mention it."
    preview = _one_line(body)[:90]
    html = _layout(
        preheader=preview,
        heading=heading,
        body=_message_block(body) + _ticket_box(ticket, "answered") + _note(escape(closing)),
    )
    text = (
        f"{heading}\n\n{body.strip()}\n\n{_text_ticket(ticket, 'answered')}\n\n"
        f"{closing}{_text_footer()}"
    )
    subject = f"Re: {_one_line(ticket.subject)} [#{ticket.ticket_id}]"
    return EmailContent(subject=subject, text=text, html=html)


def resolved(ticket: TicketInfo, message: str | None) -> EmailContent:
    """After resolve: the reviewer's message when there is one, else a short "resolved" note."""
    heading = "Your request is resolved"
    if message:
        intro = "Here is the final update from our support team:"
        middle_html = _paragraph(escape(intro)) + _message_block(message)
        middle_text = f"{intro}\n\n{message.strip()}"
    else:
        intro = "Good news: our support team has resolved your request."
        middle_html = _paragraph(escape(intro))
        middle_text = intro
    closing = "Need more help? Just create a new request and we will be glad to help."
    html = _layout(
        preheader=f"Ticket #{ticket.ticket_id} is resolved.",
        heading=heading,
        body=_paragraph(f"Hi {escape(ticket.name)},")
        + middle_html
        + _ticket_box(ticket, "resolved")
        + _note(escape(closing)),
    )
    text = (
        f"{heading}\n\nHi {ticket.name},\n\n{middle_text}\n\n{_text_ticket(ticket, 'resolved')}"
        f"\n\n{closing}{_text_footer()}"
    )
    subject = f"Your request is resolved [#{ticket.ticket_id}]: {_one_line(ticket.subject)}"
    return EmailContent(subject=subject, text=text, html=html)
