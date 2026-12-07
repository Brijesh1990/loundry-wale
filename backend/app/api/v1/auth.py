"""Authentication & session endpoints under /api/v1/auth."""

from __future__ import annotations

from urllib.parse import urlencode

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.rate_limit import client_ip, rate_limit
from app.dependencies.auth import (
    get_current_user,
    require_csrf_protection,
    require_permissions,
    require_roles,
)
from app.models import User
from app.models.enums import RoleCode
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserOut,
)
from app.services import auth_service, email_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _cookie_path() -> str:
    return f"{get_settings().API_V1_PREFIX}/auth"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path=_cookie_path(),
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 86400,
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path=_cookie_path(),
    )


@router.post(
    "/register",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(10, 60, scope="auth_register"))],
    summary="Register a new customer account",
)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)) -> UserOut:
    return auth_service.register_customer(
        db,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit(10, 60, scope="auth_login"))],
    summary="Sign in (Customer, Admin, Super Admin, Delivery Staff, or Laundry Operator)",
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    session_result = auth_service.login_user(
        db,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    _set_refresh_cookie(response, session_result.refresh_token)
    return session_result.token_response


@router.post(
    "/refresh",
    response_model=TokenResponse,
    dependencies=[Depends(require_csrf_protection), Depends(rate_limit(30, 60, scope="auth_refresh"))],
    summary="Rotate HttpOnly refresh cookie and issue a fresh JWT access token",
)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)) -> TokenResponse:
    raw_token = request.cookies.get(get_settings().REFRESH_COOKIE_NAME)
    try:
        session_result = auth_service.refresh_session(
            db,
            raw_token,
            ip_address=client_ip(request),
            user_agent=request.headers.get("User-Agent"),
        )
    except Exception:
        _clear_refresh_cookie(response)
        raise
    _set_refresh_cookie(response, session_result.refresh_token)
    return session_result.token_response


@router.post(
    "/logout",
    response_model=MessageResponse,
    dependencies=[Depends(require_csrf_protection)],
    summary="Revoke current refresh token and clear session cookie",
)
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> MessageResponse:
    raw_token = request.cookies.get(get_settings().REFRESH_COOKIE_NAME)
    auth_service.logout_session(
        db,
        raw_token,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    _clear_refresh_cookie(response)
    return MessageResponse(message="Signed out successfully")


@router.post(
    "/logout-all",
    response_model=MessageResponse,
    summary="Revoke all active refresh sessions across all devices",
)
def logout_all(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    auth_service.logout_all_sessions(
        db,
        current_user,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    _clear_refresh_cookie(response)
    return MessageResponse(message="Signed out of all devices")


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit(5, 60, scope="auth_forgot"))],
    summary="Request a single-use password reset link (non-enumerating)",
)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> MessageResponse:
    created = auth_service.create_password_reset(
        db,
        payload.email,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    if created is not None:
        user, raw_token = created
        frontend_base = get_settings().FRONTEND_URL.rstrip("/")
        reset_url = f"{frontend_base}/reset-password?{urlencode({'token': raw_token})}"
        background_tasks.add_task(
            email_service.send_password_reset_email,
            to_email=user.email,
            full_name=user.full_name,
            reset_url=reset_url,
        )
    return MessageResponse(
        message="If an active account matches that email, a password reset link has been sent."
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit(10, 60, scope="auth_reset"))],
    summary="Consume a password reset token and set a new password",
)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> MessageResponse:
    auth_service.reset_password(
        db,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    _clear_refresh_cookie(response)
    return MessageResponse(message="Password has been reset. Please sign in with your new password.")


@router.get("/me", response_model=UserOut, summary="Return authenticated user, role, and permissions")
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.post(
    "/change-password",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit(10, 60, scope="auth_change_password"))],
    summary="Change password for the currently signed-in user",
)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    auth_service.change_password(
        db,
        current_user,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    _clear_refresh_cookie(response)
    return MessageResponse(message="Password updated. Please sign in again on other devices.")


# Role-verified portal check endpoints (verifies backend RBAC enforcement per role).
@router.get(
    "/portal/admin",
    response_model=UserOut,
    summary="Admin & Super Admin RBAC check",
)
def admin_portal_check(
    current_user: User = Depends(require_roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)),
) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.get(
    "/portal/super-admin",
    response_model=UserOut,
    summary="Super Admin permission RBAC check",
)
def super_admin_portal_check(
    current_user: User = Depends(require_permissions("roles:manage")),
) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.get(
    "/portal/staff",
    response_model=UserOut,
    summary="Delivery Staff RBAC check",
)
def staff_portal_check(
    current_user: User = Depends(require_roles(RoleCode.DELIVERY_STAFF)),
) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.get(
    "/portal/operator",
    response_model=UserOut,
    summary="Laundry Operator RBAC check",
)
def operator_portal_check(
    current_user: User = Depends(require_roles(RoleCode.LAUNDRY_OPERATOR)),
) -> UserOut:
    return auth_service.serialize_user(current_user)
