"""Authenticated user profile and referral endpoints under /api/v1/users."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip
from app.dependencies.auth import get_current_user, require_roles
from app.models import User
from app.models.enums import RoleCode
from app.repositories import auth_repository as repo
from app.schemas.auth import ReferralInfoResponse, UpdateProfileRequest, UserOut
from app.services import auth_service

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut, summary="Get current user profile")
def read_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.patch("/me", response_model=UserOut, summary="Update current user name or Indian mobile")
def update_my_profile(
    payload: UpdateProfileRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    return auth_service.update_profile(
        db,
        current_user,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )


@router.get(
    "/me/referral",
    response_model=ReferralInfoResponse,
    summary="Get customer's personal referral code and successful referral count",
)
def read_referral(
    current_user: User = Depends(require_roles(RoleCode.CUSTOMER)),
    db: Session = Depends(get_db),
) -> ReferralInfoResponse:
    return ReferralInfoResponse(
        referral_code=current_user.referral_code,
        referred_count=repo.count_referred_users(db, current_user.id),
    )
