import jwt
import pytest

from app.core import security
from app.core.config import settings
from app.core.exceptions import UnauthorizedError


def test_access_token_round_trip():
    token = security.create_access_token(7, "Viewer", ["tickets.view"])

    payload = security.decode_access_token(token)

    assert payload["sub"] == "7"
    assert payload["role"] == "Viewer"
    assert payload["permissions"] == ["tickets.view"]
    assert payload["iss"] == "support-auth"
    assert jwt.get_unverified_header(token)["alg"] == "RS256"


def test_expired_access_token_is_rejected(monkeypatch):
    monkeypatch.setattr(settings, "access_token_minutes", -1)
    token = security.create_access_token(7, "Viewer", [])

    with pytest.raises(UnauthorizedError):
        security.decode_access_token(token)


def test_tampered_or_foreign_tokens_are_rejected():
    token = security.create_access_token(7, "Viewer", [])
    forged_hs256 = jwt.encode({"sub": "1", "iss": "support-auth", "exp": 9999999999}, "x" * 32)

    for bad in (token[:-4] + "abcd", forged_hs256, "not-a-token"):
        with pytest.raises(UnauthorizedError):
            security.decode_access_token(bad)


def test_password_hash_and_verify():
    hashed = security.hash_password("Str0ng!Pass")  # pragma: allowlist secret

    assert hashed.startswith("$argon2id$")
    assert security.verify_password("Str0ng!Pass", hashed)  # pragma: allowlist secret
    assert not security.verify_password("wrong", hashed)


def test_opaque_tokens_are_random_and_hashed():
    first, second = security.new_opaque_token(), security.new_opaque_token()

    assert first != second
    assert len(security.hash_token(first)) == 64
    assert security.hash_token(first) == security.hash_token(first)


def test_ensure_key_pair_creates_keys_once(tmp_path, monkeypatch):
    private_path, public_path = tmp_path / "k" / "private.pem", tmp_path / "k" / "public.pem"
    monkeypatch.setattr(settings, "jwt_private_key_path", str(private_path))
    monkeypatch.setattr(settings, "jwt_public_key_path", str(public_path))

    security.ensure_key_pair()
    first = private_path.read_bytes()
    security.ensure_key_pair()

    assert private_path.read_bytes() == first
    assert oct(private_path.stat().st_mode)[-3:] == "600"
    assert public_path.read_text().startswith("-----BEGIN PUBLIC KEY-----")


def test_ensure_key_pair_does_nothing_when_turned_off(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "jwt_auto_generate_keys", False)
    monkeypatch.setattr(settings, "jwt_private_key_path", str(tmp_path / "private.pem"))

    security.ensure_key_pair()

    assert not (tmp_path / "private.pem").exists()
