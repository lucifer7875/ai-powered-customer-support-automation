import logging

from sqlalchemy import func, select

from app.core.config import settings
from app.core.permissions import all_permission_keys
from app.models.role import Permission, Role
from app.models.user import User
from app.services.access import permission_keys_for
from app.services.seed import run_seed
from tests.conftest import STRONG_PASSWORD, SUPER_EMAIL


def _role(db, name):
    return db.scalar(select(Role).where(Role.name == name))


def test_seed_creates_permissions_roles_and_super_admin(seeded):
    keys = set(seeded.scalars(select(Permission.key)))
    assert keys == set(all_permission_keys())

    super_role = _role(seeded, "Super Admin")
    assert super_role.is_system
    assert len(super_role.permissions) == len(keys)

    assert {p.key for p in _role(seeded, "Support Agent").permissions} == {
        "tickets.view",
        "tickets.create",
        "tickets.review",
        "kb.view",
        "dashboard.view",
    }
    assert {p.key for p in _role(seeded, "Viewer").permissions} == {
        "tickets.view",
        "kb.view",
        "dashboard.view",
    }
    manager = {p.key for p in _role(seeded, "Support Manager").permissions}
    assert "tickets.delete" in manager and "users.view" not in manager

    admin = seeded.scalar(select(User).where(User.email == SUPER_EMAIL))
    assert admin.role_id == super_role.id
    assert admin.password_hash != STRONG_PASSWORD


def test_seed_is_idempotent_and_keeps_admin_edits(seeded):
    viewer = _role(seeded, "Viewer")
    viewer.permissions = []
    seeded.delete(_role(seeded, "Support Agent"))
    seeded.commit()

    run_seed(seeded)

    assert seeded.scalar(select(func.count()).select_from(Permission)) == len(all_permission_keys())
    assert seeded.scalar(select(func.count()).select_from(User)) == 1
    assert _role(seeded, "Viewer").permissions == []
    assert _role(seeded, "Support Agent") is None


def test_seed_removes_permissions_no_longer_in_code(seeded):
    stale = Permission(module="roles", right="delete", key="roles.delete", label="Roles: Delete")
    viewer = _role(seeded, "Viewer")
    viewer.permissions.append(stale)
    seeded.commit()

    run_seed(seeded)

    assert seeded.scalar(select(Permission).where(Permission.key == "roles.delete")) is None
    seeded.expire_all()  # reload the roles' links from the database (cascade removed them)
    assert "roles.delete" not in {p.key for p in _role(seeded, "Viewer").permissions}
    assert permission_keys_for(_role(seeded, "Super Admin")) == all_permission_keys()


def test_seed_gives_super_admin_new_permissions(seeded):
    super_role = _role(seeded, "Super Admin")
    seeded.delete(seeded.scalar(select(Permission).where(Permission.key == "kb.edit")))
    seeded.commit()
    assert "kb.edit" not in {p.key for p in super_role.permissions}

    run_seed(seeded)

    assert "kb.edit" in {p.key for p in _role(seeded, "Super Admin").permissions}
    assert permission_keys_for(super_role) == all_permission_keys()


def test_seed_skips_super_admin_without_password(db, monkeypatch, caplog):
    monkeypatch.setattr(settings, "superadmin_email", SUPER_EMAIL)
    monkeypatch.setattr(settings, "superadmin_password", "")

    with caplog.at_level(logging.WARNING):
        run_seed(db)

    assert db.scalar(select(func.count()).select_from(User)) == 0
    assert "SUPERADMIN_PASSWORD" in caplog.text


def test_seed_skips_super_admin_with_weak_password(db, monkeypatch, caplog):
    monkeypatch.setattr(settings, "superadmin_email", SUPER_EMAIL)
    monkeypatch.setattr(settings, "superadmin_password", "weak")

    with caplog.at_level(logging.WARNING):
        run_seed(db)

    assert db.scalar(select(func.count()).select_from(User)) == 0
    assert "password policy" in caplog.text


def test_seed_never_overwrites_an_existing_user(seeded, monkeypatch, caplog):
    admin = seeded.scalar(select(User).where(User.email == SUPER_EMAIL))
    admin.is_active = False
    seeded.commit()

    with caplog.at_level(logging.WARNING):
        run_seed(seeded)

    assert seeded.scalar(select(func.count()).select_from(User)) == 1
    assert "already belongs" in caplog.text


def test_seed_skips_super_admin_with_invalid_email(db, monkeypatch, caplog):
    monkeypatch.setattr(settings, "superadmin_email", "admin@company.local")
    monkeypatch.setattr(settings, "superadmin_password", STRONG_PASSWORD)

    with caplog.at_level(logging.WARNING):
        run_seed(db)

    assert db.scalar(select(func.count()).select_from(User)) == 0
    assert "not a valid email" in caplog.text


def test_seed_stores_the_email_in_lowercase(db, monkeypatch):
    monkeypatch.setattr(settings, "superadmin_email", " Root@Example.COM ")
    monkeypatch.setattr(settings, "superadmin_password", STRONG_PASSWORD)

    run_seed(db)

    assert db.scalar(select(User.email)) == "root@example.com"
