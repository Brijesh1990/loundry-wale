"""Cryptographic helpers: Argon2id hashing, PyJWT access tokens, opaque tokens, validators."""

from __future__ import annotations

import hashlib
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import get_settings
from app.core.exceptions import UnauthorizedError

_password_hasher = PasswordHasher()

INDIAN_PHONE_RE = re.compile(r"^(?:\+91[-\s]?)?([6-9]\d{9})$")
UPPER_RE = re.compile(r"[A-Z]")
LOWER_RE = re.compile(r"[a-z]")
DIGIT_RE = re.compile(r"\d")
SPECIAL_RE = re.compile(r"[^A-Za-z0-9]")


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against an Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    """True if Argon2 parameters were upgraded since the hash was created."""
    return _password_hasher.check_needs_rehash(password_hash)


def validate_password_strength(password: str, *, email: str | None = None) -> str:
    """Enforce password complexity rules; raises ValueError on violation."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")
    if len(password) > 128:
        raise ValueError("Password must be 128 characters or fewer")
    if not UPPER_RE.search(password):
        raise ValueError("Password must include at least one uppercase letter")
    if not LOWER_RE.search(password):
        raise ValueError("Password must include at least one lowercase letter")
    if not DIGIT_RE.search(password):
        raise ValueError("Password must include at least one number")
    if not SPECIAL_RE.search(password):
        raise ValueError("Password must include at least one special character")
    if email:
        local = email.split("@", 1)[0].strip().lower()
        if len(local) >= 3 and local in password.lower():
            raise ValueError("Password must not contain your email username")
    return password


def sha256_hex(raw: str) -> str:
    """Deterministic SHA-256 hex digest (used for refresh/reset tokens at rest)."""
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def generate_secure_token(nbytes: int = 32) -> str:
    """Generate a URL-safe 256-bit random opaque token."""
    return secrets.token_urlsafe(nbytes)


def generate_referral_code(prefix: str = "LW") -> str:
    """Generate a compact uppercase referral code, e.g. ``LW8F3K2P9A``."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    body = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"{prefix}{body}"


def normalize_indian_phone(phone: str) -> str:
    """Normalize an Indian mobile number to ``+91XXXXXXXXXX``."""
    match = INDIAN_PHONE_RE.match(phone.strip())
    if not match:
        raise ValueError("Enter a valid 10-digit Indian mobile number starting with 6–9")
    return f"+91{match.group(1)}"


def create_access_token(*, user_id: int, role_code: str) -> tuple[str, int]:
    """Create a short-lived HS256 JWT access token and return ``(token, expires_in_seconds)``."""
    settings = get_settings()
    now = datetime.now(UTC)
    ttl = timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role_code,
        "type": "access",
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int((now + ttl).timestamp()),
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, int(ttl.total_seconds())


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and verify a JWT access token; raises UnauthorizedError on any failure."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "role", "type", "exp", "iat", "jti"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise UnauthorizedError("Access token expired", code="TOKEN_EXPIRED") from exc
    except jwt.InvalidTokenError as exc:
        raise UnauthorizedError("Invalid access token", code="INVALID_TOKEN") from exc

    if payload.get("type") != "access":
        raise UnauthorizedError("Invalid token type", code="INVALID_TOKEN")
    return payload
