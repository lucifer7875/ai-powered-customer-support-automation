from datetime import timedelta

from sqlalchemy import select

from app.models.token import RefreshToken
from app.models.user import User
from app.utils.time import utc_now
from tests.api.helpers import post_with_refresh
from tests.conftest import STRONG_PASSWORD, SUPER_EMAIL, WRONG_PASSWORD


def _login(client, email=SUPER_EMAIL, password=STRONG_PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_login_sets_httponly_cookies_and_returns_me(client, seeded):
    response = _login(client, email="ROOT@Example.com")  # email is case-insensitive

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == SUPER_EMAIL
    assert body["role"]["name"] == "Super Admin" and body["role"]["is_system"]
    assert "users.delete" in body["permissions"]
    assert "password_hash" not in body

    set_cookies = response.headers.get_list("set-cookie")
    access = next(c for c in set_cookies if c.startswith("access_token="))
    refresh = next(c for c in set_cookies if c.startswith("refresh_token="))
    assert "HttpOnly" in access and "samesite=lax" in access.lower() and "Path=/" in access
    assert "HttpOnly" in refresh and "Path=/api/auth" in refresh

    admin = seeded.scalar(select(User).where(User.email == SUPER_EMAIL))
    assert admin.last_login_at is not None


def test_wrong_password_and_unknown_email_look_the_same(client, seeded):
    wrong_password = _login(client, password=WRONG_PASSWORD)
    unknown_email = _login(client, email="nobody@example.com")

    assert wrong_password.status_code == unknown_email.status_code == 401
    first, second = wrong_password.json(), unknown_email.json()
    assert first["code"] == second["code"] == "INVALID_CREDENTIALS"
    assert first["message"] == second["message"]
    assert "access_token" not in wrong_password.headers.get("set-cookie", "")


def test_five_failures_lock_the_account(client, seeded):
    for _ in range(5):
        assert _login(client, password=WRONG_PASSWORD).status_code == 401

    locked = _login(client)  # even the right password is refused while locked

    assert locked.status_code == 423
    assert locked.json()["code"] == "ACCOUNT_LOCKED"


def test_lock_expires_and_success_resets_the_counter(client, seeded):
    for _ in range(5):
        _login(client, password=WRONG_PASSWORD)
    admin = seeded.scalar(select(User).where(User.email == SUPER_EMAIL))
    admin.locked_until = utc_now() - timedelta(seconds=1)
    admin.failed_login_count = 3
    seeded.commit()

    assert _login(client).status_code == 200
    assert admin.failed_login_count == 0
    assert admin.locked_until is None


def test_inactive_user_with_right_password_gets_403(client, make_user):
    make_user("gone@example.com", "Viewer", is_active=False)

    response = _login(client, email="gone@example.com")

    assert response.status_code == 403
    assert response.json()["code"] == "ACCOUNT_DISABLED"


def test_login_rejects_unknown_fields_and_bad_email(client, seeded):
    response = client.post(
        "/api/auth/login", json={"email": "not-an-email", "password": "x", "role": "admin"}
    )

    assert response.status_code == 422
    assert set(response.json()["field_errors"]) == {"email", "role"}


def test_me_needs_a_valid_access_token(client, seeded):
    assert client.get("/api/auth/me").json()["code"] == "UNAUTHENTICATED"

    client.cookies.set("access_token", "garbage")
    assert client.get("/api/auth/me").status_code == 401


def test_me_returns_the_logged_in_user(login, make_user):
    make_user("agent@example.com", "Support Agent")
    client = login("agent@example.com")

    body = client.get("/api/auth/me").json()

    assert body["email"] == "agent@example.com"
    assert body["permissions"] == [
        "tickets.view",
        "tickets.create",
        "tickets.review",
        "kb.view",
        "dashboard.view",
    ]


def test_deactivated_user_is_rejected_at_once(login, seeded, make_user):
    user = make_user("agent@example.com", "Support Agent")
    client = login("agent@example.com")
    user.is_active = False
    seeded.commit()

    assert client.get("/api/auth/me").status_code == 401


def test_refresh_rotates_the_token(login, seeded):
    client = login()
    old_refresh = client.cookies.get("refresh_token")

    response = client.post("/api/auth/refresh")

    assert response.status_code == 200
    assert response.json()["email"] == SUPER_EMAIL
    new_refresh = client.cookies.get("refresh_token")
    assert new_refresh and new_refresh != old_refresh


def test_replaying_an_old_refresh_token_revokes_every_session(login, seeded):
    client = login()
    old_refresh = client.cookies.get("refresh_token")
    client.post("/api/auth/refresh")
    new_refresh = client.cookies.get("refresh_token")

    replay = post_with_refresh(client, "/api/auth/refresh", old_refresh)
    after = post_with_refresh(client, "/api/auth/refresh", new_refresh)

    assert replay.status_code == 401
    assert after.status_code == 401  # the stolen chain is dead too
    live = seeded.scalars(select(RefreshToken).where(RefreshToken.revoked_at.is_(None))).all()
    assert live == []


def test_refresh_fails_without_or_with_expired_token(login, seeded):
    client = login()
    token = client.cookies.get("refresh_token")
    for stored in seeded.scalars(select(RefreshToken)):
        stored.expires_at = utc_now() - timedelta(seconds=1)
    seeded.commit()

    assert post_with_refresh(client, "/api/auth/refresh", token).status_code == 401
    assert post_with_refresh(client, "/api/auth/refresh", "unknown").status_code == 401
    client.cookies.clear()
    assert client.post("/api/auth/refresh").status_code == 401


def test_logout_clears_cookies_and_revokes_the_refresh_token(login, seeded):
    client = login()
    token = client.cookies.get("refresh_token")

    response = client.post("/api/auth/logout")

    assert response.status_code == 204
    cleared = response.headers.get_list("set-cookie")
    assert any(c.startswith('access_token=""') or c.startswith("access_token=;") for c in cleared)
    assert client.cookies.get("access_token") is None
    assert post_with_refresh(client, "/api/auth/refresh", token).status_code == 401


def test_logout_without_a_session_still_succeeds(client, seeded):
    assert client.post("/api/auth/logout").status_code == 204
