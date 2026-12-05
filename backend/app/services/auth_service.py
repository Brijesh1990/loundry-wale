"""Authentication, session rotation, password reset, and user profile business logic."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import (
    BadRequestError,
    ConflictError,
    ForbiddenError,
    UnauthorizedError,
)
from app.core.security import (
    create_access_token,
    generate_referral_code,
    generate_secure_token,
    hash_password,
    password_needs_rehash,
    sha256_hex,
    validate_password_strength,
    verify_password,
)
from app.models import PasswordResetToken, RefreshToken, User
from app.models.enums import RoleCode
from app.repositories import auth_repository as repo
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserOut,
)

PORTAL_ALLOWED_ROLES: dict[str, set[str]] = {
    "customer": {RoleCode.CUSTOMER},
    "admin": {RoleCode.ADMIN, RoleCode.SUPER_ADMIN},
    "staff": {RoleCode.DELIVERY_STAFF},
    "operator": {RoleCode.LAUNDRY_OPERATOR},
}

RESET_TOKEN_TTL_MINUTES = 30


@dataclass(frozen=True)
class AuthSessionResult:
    token_response: TokenResponse
    refresh_token: str


def _utcnow_naive() -> datetime:
    """UTC timestamp without tzinfo (matches MySQL DATETIME storage)."""
    return datetime.now(UTC).replace(tzinfo=None)


def serialize_user(user: User) -> UserOut:
    if user.role.code == RoleCode.SUPER_ADMIN:
        perm_codes = sorted({p.code for p in user.role.permissions} | {"*"})
    else:
        perm_codes = sorted({p.code for p in user.role.permissions})
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role.code,
        role_name=user.role.name,
        permissions=perm_codes,
        is_active=user.is_active,
        referral_code=user.referral_code,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
    )


def _issue_session(
    db: Session,
    user: User,
    *,
    family_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[AuthSessionResult, RefreshToken]:
    settings = get_settings()
    access_token, expires_in = create_access_token(user_id=user.id, role_code=user.role.code)
    raw_refresh = generate_secure_token(32)
    refresh_row = RefreshToken(
        user_id=user.id,
        token_hash=sha256_hex(raw_refresh),
        family_id=family_id or str(uuid.uuid4()),
        expires_at=_utcnow_naive() + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
        ip_address=ip_address,
        user_agent=user_agent[:255] if user_agent else None,
    )
    repo.create_refresh_token(db, refresh_row)
    result = AuthSessionResult(
        token_response=TokenResponse(
            access_token=access_token,
            expires_in=expires_in,
            user=serialize_user(user),
        ),
        refresh_token=raw_refresh,
    )
    return result, refresh_row


def register_customer(
    db: Session,
    payload: RegisterRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> UserOut:
    """Register a new customer account (never allows self-assigning privileged roles)."""
    if repo.get_user_by_email(db, payload.email) is not None:
        raise ConflictError("An account with this email already exists", code="EMAIL_EXISTS")
    if repo.get_user_by_phone(db, payload.phone) is not None:
        raise ConflictError("An account with this mobile number already exists", code="PHONE_EXISTS")

    customer_role = repo.get_role_by_code(db, RoleCode.CUSTOMER)
    if customer_role is None:
        raise BadRequestError("Customer role is not seeded in the database", code="ROLES_NOT_SEEDED")

    referred_by_id: int | None = None
    if payload.referral_code:
        referrer = repo.get_user_by_referral_code(db, payload.referral_code)
        if referrer is not None:
            referred_by_id = referrer.id

    # Guarantee unique referral code
    ref_code = generate_referral_code("LW")
    while repo.get_user_by_referral_code(db, ref_code) is not None:
        ref_code = generate_referral_code("LW")

    user = User(
        role_id=customer_role.id,
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        is_active=True,
        referral_code=ref_code,
        referred_by_id=referred_by_id,
    )
    repo.create_user(db, user)
    repo.write_audit_log(
        db,
        action="auth.register",
        entity_type="user",
        entity_id=str(user.id),
        actor_id=user.id,
        details={"role": RoleCode.CUSTOMER, "referred": bool(referred_by_id)},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()
    loaded = repo.get_user_by_id(db, user.id)
    assert loaded is not None
    return serialize_user(loaded)


def login_user(
    db: Session,
    payload: LoginRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuthSessionResult:
    """Authenticate user with Argon2id and issue JWT access + rotating refresh token."""
    user = repo.get_user_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        repo.write_audit_log(
            db,
            action="auth.login_failed",
            entity_type="user",
            entity_id=str(user.id) if user else None,
            actor_id=user.id if user else None,
            details={"email": payload.email},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        raise UnauthorizedError("Invalid email or password", code="INVALID_CREDENTIALS")

    if not user.is_active:
        raise ForbiddenError("Your account has been deactivated", code="ACCOUNT_INACTIVE")

    if payload.portal and user.role.code not in PORTAL_ALLOWED_ROLES[payload.portal]:
        raise ForbiddenError(
            f"This account does not have access to the {payload.portal} portal",
            code="PORTAL_MISMATCH",
        )

    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)

    user.last_login_at = _utcnow_naive()
    result, _ = _issue_session(db, user, ip_address=ip_address, user_agent=user_agent)
    repo.write_audit_log(
        db,
        action="auth.login",
        entity_type="user",
        entity_id=str(user.id),
        actor_id=user.id,
        details={"role": user.role.code},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()
    return result


def refresh_session(
    db: Session,
    raw_refresh_token: str | None,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuthSessionResult:
    """Rotate a valid refresh token. Presenting a revoked token revokes the entire family."""
    if not raw_refresh_token:
        raise UnauthorizedError("Refresh token missing", code="MISSING_REFRESH_TOKEN")

    now = _utcnow_naive()
    token_row = repo.get_refresh_token_by_hash(db, sha256_hex(raw_refresh_token))
    if token_row is None:
        raise UnauthorizedError("Invalid refresh token", code="INVALID_REFRESH_TOKEN")

    # Token reuse detection (compromised cookie protection)
    if token_row.revoked_at is not None:
        repo.revoke_token_family(db, token_row.family_id, now)
        repo.write_audit_log(
            db,
            action="auth.refresh_reuse_detected",
            entity_type="user",
            entity_id=str(token_row.user_id),
            actor_id=token_row.user_id,
            details={"family_id": token_row.family_id},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        raise UnauthorizedError(
            "Session invalidated for security. Please sign in again.",
            code="TOKEN_REUSE_DETECTED",
        )

    if token_row.expires_at <= now:
        token_row.revoked_at = now
        db.commit()
        raise UnauthorizedError("Refresh token expired", code="REFRESH_TOKEN_EXPIRED")

    user = repo.get_user_by_id(db, token_row.user_id)
    if user is None or not user.is_active:
        repo.revoke_token_family(db, token_row.family_id, now)
        db.commit()
        raise ForbiddenError("Your account has been deactivated", code="ACCOUNT_INACTIVE")

    result, new_row = _issue_session(
        db,
        user,
        family_id=token_row.family_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    token_row.revoked_at = now
    token_row.replaced_by_id = new_row.id
    db.commit()
    return result


def logout_session(
    db: Session,
    raw_refresh_token: str | None,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    """Revoke the presented refresh token if found."""
    if not raw_refresh_token:
        return
    token_row = repo.get_refresh_token_by_hash(db, sha256_hex(raw_refresh_token))
    if token_row is not None and token_row.revoked_at is None:
        token_row.revoked_at = _utcnow_naive()
        repo.write_audit_log(
            db,
            action="auth.logout",
            entity_type="user",
            entity_id=str(token_row.user_id),
            actor_id=token_row.user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()


def logout_all_sessions(
    db: Session,
    current_user: User,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    """Revoke every active refresh session for the user across all devices."""
    repo.revoke_all_user_tokens(db, current_user.id, _utcnow_naive())
    repo.write_audit_log(
        db,
        action="auth.logout_all",
        entity_type="user",
        entity_id=str(current_user.id),
        actor_id=current_user.id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()


def create_password_reset(
    db: Session,
    email: str,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[User, str] | None:
    """Create a single-use 30-min password reset token if email matches an active user.

    Returns ``(user, raw_token)`` for background email delivery, or ``None`` silently
    to prevent account enumeration.
    """
    user = repo.get_user_by_email(db, email)
    if user is None or not user.is_active:
        return None

    now = _utcnow_naive()
    repo.invalidate_unused_reset_tokens(db, user.id, now)
    raw_token = generate_secure_token(32)
    repo.create_reset_token(
        db,
        PasswordResetToken(
            user_id=user.id,
            token_hash=sha256_hex(raw_token),
            expires_at=now + timedelta(minutes=RESET_TOKEN_TTL_MINUTES),
        ),
    )
    repo.write_audit_log(
        db,
        action="auth.password_reset_requested",
        entity_type="user",
        entity_id=str(user.id),
        actor_id=user.id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()
    return user, raw_token


def reset_password(
    db: Session,
    payload: ResetPasswordRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    """Consume a valid password reset token, update Argon2 hash, and revoke all sessions."""
    now = _utcnow_naive()
    reset_row = repo.get_reset_token_by_hash(db, sha256_hex(payload.token))
    if reset_row is None or reset_row.used_at is not None or reset_row.expires_at <= now:
        raise BadRequestError("Password reset link is invalid or has expired", code="INVALID_RESET_TOKEN")

    user = repo.get_user_by_id(db, reset_row.user_id)
    if user is None or not user.is_active:
        raise ForbiddenError("Your account has been deactivated", code="ACCOUNT_INACTIVE")

    try:
        validate_password_strength(payload.new_password, email=user.email)
    except ValueError as exc:
        raise BadRequestError(str(exc), code="WEAK_PASSWORD") from exc

    user.password_hash = hash_password(payload.new_password)
    reset_row.used_at = now
    repo.revoke_all_user_tokens(db, user.id, now)
    repo.write_audit_log(
        db,
        action="auth.password_reset",
        entity_type="user",
        entity_id=str(user.id),
        actor_id=user.id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()


def change_password(
    db: Session,
    current_user: User,
    payload: ChangePasswordRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    """Verify current password, enforce strength, update hash, and revoke all refresh tokens."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise BadRequestError("Current password is incorrect", code="INVALID_CURRENT_PASSWORD")
    if payload.current_password == payload.new_password:
        raise BadRequestError("New password must differ from your current password", code="SAME_PASSWORD")

    try:
        validate_password_strength(payload.new_password, email=current_user.email)
    except ValueError as exc:
        raise BadRequestError(str(exc), code="WEAK_PASSWORD") from exc

    current_user.password_hash = hash_password(payload.new_password)
    repo.revoke_all_user_tokens(db, current_user.id, _utcnow_naive())
    repo.write_audit_log(
        db,
        action="auth.change_password",
        entity_type="user",
        entity_id=str(current_user.id),
        actor_id=current_user.id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.commit()


def update_profile(
    db: Session,
    current_user: User,
    payload: UpdateProfileRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> UserOut:
    """Update authenticated user's name and/or unique Indian mobile number."""
    changed: list[str] = []
    if payload.full_name is not None and payload.full_name != current_user.full_name:
        current_user.full_name = payload.full_name
        changed.append("full_name")

    if payload.phone is not None and payload.phone != current_user.phone:
        existing = repo.get_user_by_phone(db, payload.phone)
        if existing is not None and existing.id != current_user.id:
            raise ConflictError("This mobile number is already linked to another account", code="PHONE_EXISTS")
        current_user.phone = payload.phone
        changed.append("phone")

    if changed:
        repo.write_audit_log(
            db,
            action="user.profile_updated",
            entity_type="user",
            entity_id=str(current_user.id),
            actor_id=current_user.id,
            details={"fields": changed},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(current_user)

    return serialize_user(current_user)
