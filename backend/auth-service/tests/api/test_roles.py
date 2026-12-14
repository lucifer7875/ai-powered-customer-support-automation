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


def test_create_role(login):
    response = login().post(
        "/api/roles",
        json={"name": " Auditor ", "description": "Reads tickets", "permissions": ["tickets.view"]},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Auditor"
    assert body["is_system"] is False
    assert body["permissions"] == ["tickets.view"]
    assert body["user_count"] == 0


def test_create_role_validation(login):
    client = login()

    duplicate = client.post("/api/roles", json={"name": "viewer", "permissions": []})
    unknown = client.post("/api/roles", json={"name": "Odd", "permissions": ["tickets.fly"]})
    system = client.post("/api/roles", json={"name": "Odd", "is_system": True})

    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "DUPLICATE_ROLE_NAME"
    assert "name" in duplicate.json()["field_errors"]
    assert unknown.status_code == 422
    assert "tickets.fly" in unknown.json()["field_errors"]["permissions"]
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
    delete = client.delete(f"/api/roles/{super_id}")

    assert edit.json()["code"] == delete.json()["code"] == "SYSTEM_ROLE_LOCKED"


def test_delete_role(login, seeded, make_user):
    client = login()
    make_user("viewer@example.com", "Viewer")

    in_use = client.delete(f"/api/roles/{_role(seeded, 'Viewer').id}")
    free = client.delete(f"/api/roles/{_role(seeded, 'Support Manager').id}")

    assert in_use.status_code == 409 and in_use.json()["code"] == "ROLE_IN_USE"
    assert free.status_code == 204
    assert _role(seeded, "Support Manager") is None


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
