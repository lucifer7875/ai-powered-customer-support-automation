"""Access token checks (app/core/auth.py): only valid tokens from the auth service pass."""

from datetime import timedelta
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.core import auth
from app.core.auth import decode_access_token
from app.core.config import settings
from app.core.exceptions import ServiceUnavailableError, UnauthorizedError
from tests.conftest import TokenFactory


def test_valid_token_gives_user_and_permissions(make_token: TokenFactory) -> None:
    user = decode_access_token(make_token(["tickets.view", "kb.view"]))

    assert user.id == 1
    assert user.role == "Tester"
    assert user.permissions == frozenset({"tickets.view", "kb.view"})


def test_token_signed_with_another_key_is_rejected(
    make_token: TokenFactory, other_key: rsa.RSAPrivateKey
) -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token(make_token(key=other_key))


def test_expired_token_is_rejected(make_token: TokenFactory) -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token(make_token(expires_in=timedelta(seconds=-1)))


def test_token_from_another_issuer_is_rejected(make_token: TokenFactory) -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token(make_token(issuer="someone-else"))


def test_tampered_token_is_rejected(make_token: TokenFactory) -> None:
    header, payload, signature = make_token(["tickets.view"]).split(".")
    # Swap in the payload of a token with more rights, keeping the old signature.
    _, bigger_payload, _ = make_token().split(".")

    with pytest.raises(UnauthorizedError):
        decode_access_token(f"{header}.{bigger_payload}.{signature}")


def test_unsigned_token_is_rejected() -> None:
    # alg "none" must never be accepted, even with a valid-looking payload.
    token = jwt.encode(
        {"sub": "1", "role": "x", "permissions": [], "iss": "support-auth", "exp": 9999999999},
        key=None,
        algorithm="none",
    )
    with pytest.raises(UnauthorizedError):
        decode_access_token(token)


def test_garbage_token_is_rejected() -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token("not-a-token")


@pytest.mark.parametrize(
    "claims",
    [
        {"sub": "abc"},
        {"sub": 1},
        {"role": None},
        {"permissions": "tickets.view"},
        {"permissions": ["tickets.view", 5]},
    ],
)
def test_token_with_bad_claims_is_rejected(make_token: TokenFactory, claims: dict) -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token(make_token(extra=claims))


def test_missing_public_key_gives_503(
    make_token: TokenFactory, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    token = make_token()
    monkeypatch.setattr(settings, "jwt_public_key_path", str(tmp_path / "missing.pem"))
    auth._public_key.cache_clear()

    with pytest.raises(ServiceUnavailableError):
        decode_access_token(token)
