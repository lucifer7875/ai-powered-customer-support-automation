"""First password (typed or generated), forced change at first login, Super Admin reset, emails."""

import re

from sqlalchemy import select

from app.models.role import Role
from app.models.token import RefreshToken
from app.models.user import User
from tests.conftest import OTHER_PASSWORD, STRONG_PASSWORD, SUPER_EMAIL

NEW_EMAIL = "new@example.com"
# Test-only password that passes the policy.
THIRD_PASSWORD = "Th1rd!Pass"  # pragma: allowlist secret


def _role_id(db, name):
    return db.scalar(select(Role.id).where(Role.name == name))


def _user(db, email):
    return db.scalar(select(User).where(User.email == email))


def _password_in(email: dict[str, str]) -> str:
    """The temporary password from the plain-text body of a login-details email."""
    match = re.search(r"Temporary password: (\S+)", email["text"])
    assert match is not None
    return match.group(1)


def _create(client, db, **password_choice):
    body = {"name": "New User", "email": NEW_EMAIL, "role_id": _role_id(db, "Support Agent")}
    return client.post("/api/users", json={**body, **password_choice})


def _change(client, current, new):
    return client.post(
        "/api/auth/change-password", json={"current_password": current, "new_password": new}
    )


# ---------- Create: typed or generated password, emailed ----------


def test_create_with_a_generated_password_emails_the_login_details(login, seeded, outbox):
    response = _create(login(), seeded, generate_password=True)

    assert response.status_code == 201
    assert response.json()["must_change_password"] is True
    assert len(outbox) == 1
    assert outbox[0]["to"] == NEW_EMAIL
    assert outbox[0]["subject"] == "Your SupportDesk account is ready"
    assert NEW_EMAIL in outbox[0]["text"]
    # The emailed password is the one that works.
    login(NEW_EMAIL, _password_in(outbox[0]))


def test_create_with_a_typed_password_emails_that_password(login, seeded, outbox):
    response = _create(login(), seeded, password=OTHER_PASSWORD)

    assert response.status_code == 201
    assert _password_in(outbox[0]) == OTHER_PASSWORD


def test_create_needs_exactly_one_password_choice(login, seeded, outbox):
    client = login()

    neither = _create(client, seeded)
    both = _create(client, seeded, password=OTHER_PASSWORD, generate_password=True)

    assert neither.status_code == 422 and "password" in neither.json()["field_errors"]
    assert both.status_code == 422 and "password" in both.json()["field_errors"]
    assert outbox == []
    assert _user(seeded, NEW_EMAIL) is None


# ---------- First login: forced change, then welcome ----------


def test_first_login_has_no_rights_until_the_password_is_changed(client, login, seeded, outbox):
    _create(login(), seeded, password=OTHER_PASSWORD)
    client.cookies.clear()
    login(NEW_EMAIL, OTHER_PASSWORD)

    me = client.get("/api/auth/me").json()
    assert me["must_change_password"] is True
    assert me["permissions"] == []
    assert client.get("/api/roles").status_code == 403

    assert _change(client, OTHER_PASSWORD, THIRD_PASSWORD).status_code == 204

    me = client.get("/api/auth/me").json()
    assert me["must_change_password"] is False
    assert "tickets.view" in me["permissions"]
    welcome = outbox[-1]
    assert welcome["to"] == NEW_EMAIL
    assert welcome["subject"] == "Welcome to SupportDesk"
    login(NEW_EMAIL, THIRD_PASSWORD)


def test_later_password_changes_send_no_welcome_email(login, outbox):
    client = login()

    assert _change(client, STRONG_PASSWORD, OTHER_PASSWORD).status_code == 204
    assert outbox == []


def test_reset_link_also_ends_the_forced_change(client, login, seeded, sent_emails):
    _create(login(), seeded, password=OTHER_PASSWORD)
    client.post("/api/auth/forgot-password", json={"email": NEW_EMAIL})
    token = sent_emails[0]["link"].split("token=")[1]

    response = client.post(
        "/api/auth/reset-password", json={"token": token, "new_password": THIRD_PASSWORD}
    )

    assert response.status_code == 204
    assert _user(seeded, NEW_EMAIL).must_change_password is False


# ---------- Super Admin reset ----------


def _reset(client, user_id, **password_choice):
    return client.post(f"/api/users/{user_id}/reset-password", json=password_choice)


def test_super_admin_reset_emails_a_new_password_and_ends_sessions(
    client, login, seeded, make_user, outbox
):
    agent = make_user("agent@example.com", "Support Agent")
    agent.locked_until = None
    agent.failed_login_count = 3
    seeded.commit()
    login("agent@example.com")
    client.cookies.clear()

    response = _reset(login(), agent.id, generate_password=True)

    assert response.status_code == 204
    seeded.refresh(agent)
    assert agent.must_change_password is True
    assert agent.failed_login_count == 0
    live = seeded.scalars(
        select(RefreshToken).where(
            RefreshToken.user_id == agent.id, RefreshToken.revoked_at.is_(None)
        )
    ).all()
    assert live == []
    assert outbox[-1]["to"] == "agent@example.com"
    assert outbox[-1]["subject"] == "Your SupportDesk password was reset"

    new_password = _password_in(outbox[-1])
    client.cookies.clear()
    login("agent@example.com", new_password)
    assert client.get("/api/auth/me").json()["must_change_password"] is True
    # Changing it after a reset is not the first change of a new account: no welcome email.
    assert _change(client, new_password, THIRD_PASSWORD).status_code == 204
    assert outbox[-1]["subject"] == "Your SupportDesk password was reset"


def test_reset_with_a_typed_password(login, make_user, outbox):
    agent = make_user("agent@example.com", "Support Agent")

    assert _reset(login(), agent.id, password=OTHER_PASSWORD).status_code == 204
    assert _password_in(outbox[-1]) == OTHER_PASSWORD
    login("agent@example.com", OTHER_PASSWORD)


def test_only_a_super_admin_can_reset_a_password(login, seeded, make_user, outbox):
    # The manager gets every right (users.edit included) but is not a Super Admin.
    manager_role = seeded.scalar(select(Role).where(Role.name == "Support Manager"))
    manager_role.permissions = seeded.scalar(
        select(Role).where(Role.is_system.is_(True))
    ).permissions
    seeded.commit()
    make_user("manager@example.com", "Support Manager")
    agent = make_user("agent@example.com", "Support Agent")

    response = _reset(login("manager@example.com"), agent.id, generate_password=True)

    assert response.status_code == 403
    assert outbox == []


def test_reset_refusals(login, seeded, make_user, outbox):
    client = login()
    admin = _user(seeded, SUPER_EMAIL)
    inactive = make_user("off@example.com", "Viewer", is_active=False)
    agent = make_user("agent@example.com", "Support Agent")

    myself = _reset(client, admin.id, generate_password=True)
    off = _reset(client, inactive.id, generate_password=True)
    missing = _reset(client, 999, generate_password=True)
    no_choice = _reset(client, agent.id)

    assert myself.status_code == 409 and myself.json()["code"] == "CANNOT_CHANGE_SELF"
    assert off.status_code == 409 and off.json()["code"] == "USER_INACTIVE"
    assert missing.status_code == 404
    assert no_choice.status_code == 422
    assert outbox == []


def test_reset_cancels_open_reset_links(client, login, make_user, sent_emails):
    agent = make_user("agent@example.com", "Support Agent")
    client.post("/api/auth/forgot-password", json={"email": "agent@example.com"})
    token = sent_emails[0]["link"].split("token=")[1]

    _reset(login(), agent.id, generate_password=True)
    response = client.post(
        "/api/auth/reset-password", json={"token": token, "new_password": THIRD_PASSWORD}
    )

    assert response.json()["code"] == "INVALID_RESET_TOKEN"
