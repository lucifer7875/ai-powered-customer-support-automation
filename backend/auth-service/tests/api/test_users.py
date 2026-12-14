from sqlalchemy import select

from app.models.role import Role
from app.models.token import RefreshToken
from app.models.user import User
from tests.conftest import OTHER_PASSWORD, STRONG_PASSWORD, SUPER_EMAIL


def _role_id(db, name):
    return db.scalar(select(Role.id).where(Role.name == name))


def _user(db, email):
    return db.scalar(select(User).where(User.email == email))


def _new_user(db, role="Viewer", email="new@example.com", password=OTHER_PASSWORD):
    return {"name": "New User", "email": email, "role_id": _role_id(db, role), "password": password}


def _update(user, **changes):
    body = {"name": user.name, "email": user.email, "role_id": user.role_id, "is_active": True}
    body.update(changes)
    return body


# ---------- Access ----------


def test_users_need_login_and_the_right(client, login, make_user):
    assert client.get("/api/users").status_code == 401

    make_user("agent@example.com", "Support Agent")
    login("agent@example.com")
    response = client.get("/api/users")

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


# ---------- List / get ----------


def test_list_users_with_search_filters_and_sort(login, seeded, make_user):
    make_user("alice@example.com", "Viewer")
    make_user("bob_100%@example.com", "Support Agent")
    make_user("carol@example.com", "Viewer", is_active=False)
    client = login()

    everyone = client.get("/api/users", params={"sort": "email", "order": "asc"}).json()
    viewers = client.get("/api/users", params={"role_id": _role_id(seeded, "Viewer")}).json()
    inactive = client.get("/api/users", params={"is_active": "false"}).json()
    literal = client.get("/api/users", params={"q": "_100%"}).json()
    paged = client.get("/api/users", params={"page": 2, "page_size": 3}).json()

    assert [u["email"] for u in everyone["items"]] == [
        "alice@example.com",
        "bob_100%@example.com",
        "carol@example.com",
        SUPER_EMAIL,
    ]
    assert everyone["items"][0]["role"]["name"] == "Viewer"
    assert "password_hash" not in everyone["items"][0]
    assert viewers["total"] == 2
    assert [u["email"] for u in inactive["items"]] == ["carol@example.com"]
    assert [u["email"] for u in literal["items"]] == ["bob_100%@example.com"]
    assert paged["total"] == 4 and len(paged["items"]) == 1


def test_list_users_rejects_unknown_sort(login):
    assert login().get("/api/users", params={"sort": "password_hash"}).status_code == 422


def test_get_user_and_404(login, seeded):
    client = login()
    admin = _user(seeded, SUPER_EMAIL)

    assert client.get(f"/api/users/{admin.id}").json()["email"] == SUPER_EMAIL
    assert client.get("/api/users/999").json()["code"] == "NOT_FOUND"


# ---------- Create ----------


def test_create_user(login, seeded):
    response = login().post("/api/users", json=_new_user(seeded, email="New@Example.com"))

    assert response.status_code == 201
    assert response.json()["email"] == "new@example.com"
    assert response.json()["is_active"] is True
    login("new@example.com", OTHER_PASSWORD)


def test_create_user_validation(login, seeded):
    client = login()

    weak = client.post("/api/users", json=_new_user(seeded, password="weakpass"))
    duplicate = client.post("/api/users", json=_new_user(seeded, email=SUPER_EMAIL))
    bad_role = client.post("/api/users", json={**_new_user(seeded), "role_id": 999})
    extra = client.post("/api/users", json={**_new_user(seeded), "is_active": False})

    assert weak.status_code == 422 and "password" in weak.json()["field_errors"]
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "DUPLICATE_EMAIL"
    assert "email" in duplicate.json()["field_errors"]
    assert bad_role.status_code == 422 and "role_id" in bad_role.json()["field_errors"]
    assert extra.status_code == 422


def test_only_super_admin_can_assign_super_admin(login, seeded, make_user):
    manager_role = seeded.scalar(select(Role).where(Role.name == "Support Manager"))
    manager_role.permissions = seeded.scalar(
        select(Role).where(Role.is_system.is_(True))
    ).permissions
    seeded.commit()
    make_user("manager@example.com", "Support Manager")
    client = login("manager@example.com")

    response = client.post("/api/users", json=_new_user(seeded, role="Super Admin"))

    assert response.status_code == 403
    assert client.post("/api/users", json=_new_user(seeded)).status_code == 201


# ---------- Update ----------


def test_update_user(login, seeded, make_user):
    user = make_user("agent@example.com", "Support Agent")

    response = login().put(
        f"/api/users/{user.id}",
        json=_update(user, name="Agent Smith", role_id=_role_id(seeded, "Viewer")),
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Agent Smith"
    assert response.json()["role"]["name"] == "Viewer"


def test_deactivating_a_user_ends_their_sessions(client, login, seeded, make_user):
    user = make_user("agent@example.com", "Support Agent")
    login("agent@example.com")
    client.cookies.clear()
    login()

    response = client.put(f"/api/users/{user.id}", json=_update(user, is_active=False))

    assert response.status_code == 200
    tokens = seeded.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)).all()
    assert tokens and all(token.revoked_at is not None for token in tokens)


def test_update_safety_rules(login, seeded, make_user):
    client = login()
    admin = _user(seeded, SUPER_EMAIL)
    other = make_user("other@example.com", "Viewer")

    self_off = client.put(f"/api/users/{admin.id}", json=_update(admin, is_active=False))
    demote_last = client.put(
        f"/api/users/{admin.id}", json=_update(admin, role_id=_role_id(seeded, "Viewer"))
    )
    taken = client.put(f"/api/users/{other.id}", json=_update(other, email=SUPER_EMAIL))

    assert self_off.json()["code"] == "CANNOT_CHANGE_SELF"
    assert demote_last.status_code == 409
    assert demote_last.json()["code"] == "LAST_SUPER_ADMIN"
    assert taken.json()["code"] == "DUPLICATE_EMAIL"


def test_super_admin_can_be_demoted_when_another_exists(login, seeded, make_user):
    second = make_user("second@example.com", "Super Admin")
    client = login()

    response = client.put(
        f"/api/users/{second.id}", json=_update(second, role_id=_role_id(seeded, "Viewer"))
    )

    assert response.status_code == 200


def test_non_super_admin_cannot_change_a_super_admin(login, seeded, make_user):
    manager_role = seeded.scalar(select(Role).where(Role.name == "Support Manager"))
    manager_role.permissions = seeded.scalar(
        select(Role).where(Role.is_system.is_(True))
    ).permissions
    seeded.commit()
    make_user("manager@example.com", "Support Manager")
    admin = _user(seeded, SUPER_EMAIL)
    client = login("manager@example.com")

    assert client.put(f"/api/users/{admin.id}", json=_update(admin)).status_code == 403
    assert client.delete(f"/api/users/{admin.id}").status_code == 403


# ---------- Delete ----------


def test_delete_user(login, seeded, make_user):
    user = make_user("agent@example.com", "Support Agent")
    client = login()

    assert client.delete(f"/api/users/{user.id}").status_code == 204
    assert _user(seeded, "agent@example.com") is None
    assert client.delete(f"/api/users/{user.id}").status_code == 404


def test_cannot_delete_yourself_or_the_last_super_admin(login, seeded, make_user):
    second = make_user("second@example.com", "Super Admin")
    admin = _user(seeded, SUPER_EMAIL)
    client = login("second@example.com", STRONG_PASSWORD)

    assert client.delete(f"/api/users/{second.id}").json()["code"] == "CANNOT_CHANGE_SELF"
    admin_off = client.put(f"/api/users/{admin.id}", json=_update(admin, is_active=False))
    assert admin_off.status_code == 200
    # second is now the only active Super Admin; the inactive one can still be deleted.
    assert client.delete(f"/api/users/{admin.id}").status_code == 204
