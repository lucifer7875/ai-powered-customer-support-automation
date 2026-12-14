from datetime import timedelta
from urllib.parse import parse_qs, urlparse

from sqlalchemy import select

from app.core.security import hash_token
from app.models.token import PasswordResetToken, RefreshToken
from app.models.user import User
from app.utils.time import utc_now
from tests.api.helpers import post_with_refresh
from tests.conftest import (
    OTHER_PASSWORD,
    STRONG_PASSWORD,
    SUPER_EMAIL,
    WEAK_PASSWORD,
    WRONG_PASSWORD,
)


def _token_from(email: dict[str, str]) -> str:
    return parse_qs(urlparse(email["link"]).query)["token"][0]


def _forgot(client, email=SUPER_EMAIL):
    return client.post("/api/auth/forgot-password", json={"email": email})


def _reset(client, token, password=OTHER_PASSWORD):
    return client.post("/api/auth/reset-password", json={"token": token, "new_password": password})


# ---------- Change password ----------


def test_change_password_keeps_this_session_and_ends_the_others(login, seeded, client):
    other_browser = login()
    other_refresh = other_browser.cookies.get("refresh_token")
    client.cookies.clear()
    login()
    this_refresh = client.cookies.get("refresh_token")

    response = client.post(
        "/api/auth/change-password",
        json={"current_password": STRONG_PASSWORD, "new_password": OTHER_PASSWORD},
    )

    assert response.status_code == 204
    admin = seeded.scalar(select(User).where(User.email == SUPER_EMAIL))
    assert admin.password_changed_at is not None
    live = seeded.scalars(select(RefreshToken).where(RefreshToken.revoked_at.is_(None))).all()
    assert [token.token_hash for token in live] == [hash_token(this_refresh)]
    assert hash_token(other_refresh) != hash_token(this_refresh)
    login(password=OTHER_PASSWORD)


def test_change_password_with_wrong_current_password(login):
    client = login()

    response = client.post(
        "/api/auth/change-password",
        json={"current_password": WRONG_PASSWORD, "new_password": OTHER_PASSWORD},
    )

    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "INVALID_CURRENT_PASSWORD"
    assert "current_password" in body["field_errors"]


def test_change_password_must_differ_and_follow_the_policy(login):
    client = login()

    same = client.post(
        "/api/auth/change-password",
        json={"current_password": STRONG_PASSWORD, "new_password": STRONG_PASSWORD},
    )
    weak = client.post(
        "/api/auth/change-password",
        json={"current_password": STRONG_PASSWORD, "new_password": WEAK_PASSWORD},
    )

    assert same.status_code == 422
    assert "new_password" in same.json()["field_errors"]
    assert weak.status_code == 422
    assert weak.json()["field_errors"]["new_password"] == (
        "Password needs an uppercase letter, a number, a special character"
    )


def test_change_password_needs_login(client, seeded):
    response = client.post(
        "/api/auth/change-password",
        json={"current_password": STRONG_PASSWORD, "new_password": OTHER_PASSWORD},
    )

    assert response.status_code == 401


# ---------- Forgot password ----------


def test_forgot_password_same_answer_for_known_and_unknown_email(client, seeded, sent_emails):
    known = _forgot(client)
    unknown = _forgot(client, "nobody@example.com")

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert len(sent_emails) == 1
    assert sent_emails[0]["to"] == SUPER_EMAIL
    assert sent_emails[0]["link"].startswith("http://localhost:5173/reset-password?token=")


def test_forgot_password_sends_nothing_to_inactive_users(client, make_user, sent_emails):
    make_user("gone@example.com", "Viewer", is_active=False)

    assert _forgot(client, "gone@example.com").status_code == 202
    assert sent_emails == []


def test_forgot_password_stores_only_the_token_hash(client, seeded, sent_emails):
    _forgot(client)
    token = _token_from(sent_emails[0])

    stored = seeded.scalars(select(PasswordResetToken)).one()

    assert stored.token_hash != token and len(stored.token_hash) == 64


def test_forgot_password_sends_at_most_three_emails_an_hour(client, seeded, sent_emails):
    for _ in range(5):
        assert _forgot(client).status_code == 202

    assert len(sent_emails) == 3


# ---------- Reset password ----------


def test_reset_link_works_once_and_ends_every_session(login, client, seeded, sent_emails):
    login()
    old_refresh = client.cookies.get("refresh_token")
    _forgot(client)
    token = _token_from(sent_emails[0])

    first = _reset(client, token)
    second = _reset(client, token, "An0ther!Pass")

    assert first.status_code == 204
    assert second.status_code == 400
    assert second.json()["code"] == "INVALID_RESET_TOKEN"
    assert post_with_refresh(client, "/api/auth/refresh", old_refresh).status_code == 401
    live = seeded.scalars(select(RefreshToken).where(RefreshToken.revoked_at.is_(None))).all()
    assert live == []
    login(password=OTHER_PASSWORD)


def test_only_the_newest_reset_link_works(client, seeded, sent_emails):
    _forgot(client)
    _forgot(client)

    assert _reset(client, _token_from(sent_emails[0])).status_code == 400
    assert _reset(client, _token_from(sent_emails[1])).status_code == 204


def test_expired_or_unknown_reset_token_is_rejected(client, seeded, sent_emails):
    _forgot(client)
    stored = seeded.scalars(select(PasswordResetToken)).one()
    stored.expires_at = utc_now() - timedelta(seconds=1)
    seeded.commit()

    assert _reset(client, _token_from(sent_emails[0])).json()["code"] == "INVALID_RESET_TOKEN"
    assert _reset(client, "made-up-token").status_code == 400


def test_reset_clears_the_lockout(client, seeded, sent_emails):
    for _ in range(5):
        client.post("/api/auth/login", json={"email": SUPER_EMAIL, "password": WRONG_PASSWORD})
    _forgot(client)

    assert _reset(client, _token_from(sent_emails[0])).status_code == 204
    response = client.post(
        "/api/auth/login", json={"email": SUPER_EMAIL, "password": OTHER_PASSWORD}
    )
    assert response.status_code == 200


def test_reset_password_follows_the_policy(client, seeded, sent_emails):
    _forgot(client)

    response = _reset(client, _token_from(sent_emails[0]), "short")

    assert response.status_code == 422
    assert "8-15 characters" in response.json()["field_errors"]["new_password"]
