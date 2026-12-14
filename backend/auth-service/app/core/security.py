"""Password hashing (argon2), RS256 access tokens and random one-time tokens."""

import hashlib
import logging
import secrets
from datetime import timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from pwdlib import PasswordHash

from app.core.config import settings
from app.core.exceptions import UnauthorizedError
from app.utils.time import utc_now

logger = logging.getLogger(__name__)

ALGORITHM = "RS256"

password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return password_hasher.verify(password, password_hash)


@lru_cache
def _dummy_hash() -> str:
    return hash_password(secrets.token_urlsafe(16))


def burn_password_check(password: str) -> None:
    """Spend the same time as a real check, so an unknown email can't be told apart by timing."""
    password_hasher.verify(password, _dummy_hash())


# ---------- Key pair ----------


def ensure_key_pair() -> None:
    """Create the RS256 key pair on start when it is missing (local / Docker only).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Writes the private key (mode 600) and public key; does nothing when
    auto-generate is off or the private key already exists.
    """
    private_path = Path(settings.jwt_private_key_path)
    public_path = Path(settings.jwt_public_key_path)
    if not settings.jwt_auto_generate_keys or private_path.exists():
        return

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    public_pem = key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    private_path.parent.mkdir(parents=True, exist_ok=True)
    public_path.parent.mkdir(parents=True, exist_ok=True)
    private_path.write_bytes(private_pem)
    private_path.chmod(0o600)
    public_path.write_bytes(public_pem)
    logger.info("Generated a new RS256 key pair")


@lru_cache
def _private_key() -> str:
    return Path(settings.jwt_private_key_path).read_text()


@lru_cache
def _public_key() -> str:
    return Path(settings.jwt_public_key_path).read_text()


# ---------- Access tokens ----------


def create_access_token(user_id: int, role: str, permissions: list[str]) -> str:
    """Signed JWT with the user id, role name and permission keys (read by the ticket service).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description RS256 token valid for ACCESS_TOKEN_MINUTES.
    """
    now = utc_now()
    payload = {
        "sub": str(user_id),
        "role": role,
        "permissions": permissions,
        "iss": settings.jwt_issuer,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(payload, _private_key(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Verify signature, issuer and expiry; raise UnauthorizedError (401) when anything is wrong.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Payload of a valid access token.
    """
    try:
        return jwt.decode(
            token,
            _public_key(),
            algorithms=[ALGORITHM],
            issuer=settings.jwt_issuer,
            options={"require": ["exp", "sub", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Your session has expired. Please log in again.") from exc


# ---------- One-time tokens (refresh, password reset) ----------


def new_opaque_token() -> str:
    """Random URL-safe token; only its hash is stored."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
