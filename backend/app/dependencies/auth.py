"""Reusable FastAPI authentication, RBAC, and CSRF origin-check dependencies."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models import Role, User
from app.models.enums import RoleCode

_bearer = HTTPBearer(auto_error=False)


def _load_active_user(db: Session, user_id: int) -> User:
    user = db.scalar(
        select(User)
        .options(selectinload(User.role).selectinload(Role.permissions))
        .where(User.id == user_id, User.deleted_at.is_(None))
    )
    if user is None:
        raise UnauthorizedError("Account not found", code="INVALID_TOKEN")
    if not user.is_active:
        raise ForbiddenError("Your account has been deactivated", code="ACCOUNT_INACTIVE")
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT access token and return the active User with role & permissions."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Missing bearer token", code="MISSING_TOKEN")
    payload = decode_access_token(credentials.credentials)
    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise UnauthorizedError("Malformed token subject", code="INVALID_TOKEN") from exc
    return _load_active_user(db, user_id)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    """Return current user if a valid Bearer token is present, else None."""
    if credentials is None:
        return None
    return get_current_user(credentials=credentials, db=db)


def require_roles(*allowed_roles: str | RoleCode) -> Callable[[User], User]:
    """Dependency enforcing that the authenticated user has one of ``allowed_roles``."""
    allowed = {str(r) for r in allowed_roles}

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.code not in allowed:
            raise ForbiddenError("You do not have permission to access this resource")
        return current_user

    return _checker


def require_permissions(*required_codes: str) -> Callable[[User], User]:
    """Dependency enforcing granular RBAC permission codes. ``super_admin`` bypasses checks."""
    needed = set(required_codes)

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.code == RoleCode.SUPER_ADMIN:
            return current_user
        held = {p.code for p in current_user.role.permissions}
        if not needed.issubset(held):
            raise ForbiddenError("Missing required permission for this action")
        return current_user

    return _checker


def require_csrf_protection(request: Request) -> None:
    """Defense-in-depth CSRF guard for cookie-authenticated endpoints (refresh & logout).

    Requires the custom header ``X-Requested-With: LoundryWale`` (blocks cross-site HTML
    forms because custom headers force a CORS preflight) and checks ``Origin`` against
    ``CORS_ORIGINS`` whenever present.
    """
    if request.headers.get("X-Requested-With") != "LoundryWale":
        raise ForbiddenError("Missing required CSRF protection header", code="CSRF_FAILED")

    origin = request.headers.get("Origin")
    if origin:
        allowed = set(get_settings().cors_origins_list)
        if origin.rstrip("/") not in allowed:
            raise ForbiddenError("Origin not allowed", code="CSRF_ORIGIN_DENIED")
