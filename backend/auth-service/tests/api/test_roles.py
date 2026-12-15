from sqlalchemy import select

from app.core.permissions import all_permission_keys
from app.models.role import Role
from tests.conftest import SUPER_EMAIL


def _role(db, name):
    return db.scalar(select(Role).where(Role.name == name))


def test_roles_need_login_and_the_right(client, login, make_user):
    assert client.get("/api/roles").status_code == 401
    make_user("agent@example.com", "Support Agent")

    assert login("agent@example.com").get("/api/roles").status_code == 403


def test_user_admins_can_list_roles_but_not_open_one(login, seeded, make_user):
    agent = _role(seeded, "Support Agent")
    edited = login().put(
        f"/api/roles/{agent.id}",
        json={"name": "Support Agent", "permissions": ["users.view", "users.create"]},
    )
    assert edited.status_code == 200
    make_user("useradmin@example.com", "Support Agent")

    client = login("useradmin@example.com")

    # The role list feeds the user form's role picker; the role itself stays roles.view only.
    assert client.get("/api/roles").status_code == 200
    assert client.get(f"/api/roles/{agent.id}").status_code == 403


def test_list_roles_with_counts_and_keys(login, make_user):
    make_user("viewer@example.com", "Viewer")

    roles = login().get("/api/roles").json()

    assert [r["name"] for r in roles] == [
        "Super Admin",
        "Support Agent",
        "Support Manager",
        "Viewer",
    ]
    assert roles[0]["permissions"] == all_permission_keys()
    assert roles[0]["user_count"] == 1
    viewer = roles[3]
    assert viewer["permissions"] == ["tickets.view", "kb.view", "dashboard.view"]
    assert viewer["user_count"] == 1


def test_get_role_and_404(login, seeded):
    client = login()

    assert client.get(f"/api/roles/{_role(seeded, 'Viewer').id}").json()["name"] == "Viewer"
    assert client.get("/api/roles/999").status_code == 404


def test_roles_cannot_be_added_or_deleted(login, seeded):
    client = login()

    added = client.post("/api/roles", json={"name": "Auditor", "permissions": []})
    deleted = client.delete(f"/api/roles/{_role(seeded, 'Viewer').id}")

    # Roles are a fixed set: the endpoints don't exist.
    assert added.status_code == 405
    assert deleted.status_code == 405
    assert _role(seeded, "Viewer") is not None


def test_update_role_validation(login, seeded):
    client = login()
    viewer_id = _role(seeded, "Viewer").id

    duplicate = client.put(f"/api/roles/{viewer_id}", json={"name": "support agent"})
    unknown = client.put(
        f"/api/roles/{viewer_id}", json={"name": "Viewer", "permissions": ["roles.delete"]}
    )
    system = client.put(f"/api/roles/{viewer_id}", json={"name": "Viewer", "is_system": True})

    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "DUPLICATE_ROLE_NAME"
    assert "name" in duplicate.json()["field_errors"]
    assert unknown.status_code == 422
    assert "roles.delete" in unknown.json()["field_errors"]["permissions"]
    assert system.status_code == 422


def test_update_role_and_rights_reach_users_at_refresh(client, login, seeded, make_user):
    make_user("viewer@example.com", "Viewer")
    viewer_id = _role(seeded, "Viewer").id
    login()
    response = client.put(
        f"/api/roles/{viewer_id}",
        json={"name": "Reader", "description": "", "permissions": ["kb.view", "tickets.view"]},
    )
    assert response.status_code == 200
    assert response.json()["permissions"] == ["tickets.view", "kb.view"]

    client.cookies.clear()
    login("viewer@example.com")
    refreshed = client.post("/api/auth/refresh").json()

    assert refreshed["role"]["name"] == "Reader"
    assert refreshed["permissions"] == ["tickets.view", "kb.view"]


def test_super_admin_role_is_locked(login, seeded):
    client = login()
    super_id = _role(seeded, "Super Admin").id

    edit = client.put(f"/api/roles/{super_id}", json={"name": "Boss", "permissions": []})

    assert edit.status_code == 409
    assert edit.json()["code"] == "SYSTEM_ROLE_LOCKED"


def test_permissions_grid_for_any_logged_in_user(client, login, make_user):
    assert client.get("/api/permissions").status_code == 401
    make_user("viewer@example.com", "Viewer")

    modules = login("viewer@example.com").get("/api/permissions").json()

    assert [m["key"] for m in modules] == ["tickets", "kb", "dashboard", "users", "roles"]
    assert modules[0]["rights"][4] == {
        "key": "tickets.review",
        "right": "review",
        "label": "Review (approve, reject, resolve)",
    }


def test_me_of_super_admin_lists_every_key(login):
    me = login().get("/api/auth/me").json()

    assert me["email"] == SUPER_EMAIL
    assert me["permissions"] == all_permission_keys()
