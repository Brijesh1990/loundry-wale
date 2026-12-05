"""Data access layer for users, roles, refresh tokens, password resets, and audit logs."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.models import AuditLog, PasswordResetToken, RefreshToken, Role, User


def get_role_by_code(db: Session, code: str) -> Role | None:
    return db.scalar(select(Role).options(selectinload(Role.permissions)).where(Role.code == code))


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(
        select(User)
        .options(selectinload(User.role).selectinload(Role.permissions))
        .where(User.email == email.lower(), User.deleted_at.is_(None))
    )


def get_user_by_phone(db: Session, phone: str) -> User | None:
    return db.scalar(
        select(User).where(User.phone == phone, User.deleted_at.is_(None))
    )


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.scalar(
        select(User)
        .options(selectinload(User.role).selectinload(Role.permissions))
        .where(User.id == user_id, User.deleted_at.is_(None))
    )


def get_user_by_referral_code(db: Session, code: str) -> User | None:
    return db.scalar(
        select(User).where(User.referral_code == code.upper(), User.deleted_at.is_(None))
    )


def count_referred_users(db: Session, user_id: int) -> int:
    return int(db.scalar(select(func.count(User.id)).where(User.referred_by_id == user_id)) or 0)


def create_user(db: Session, user: User) -> User:
    db.add(user)
    db.flush()
    return user


def create_refresh_token(db: Session, token: RefreshToken) -> RefreshToken:
    db.add(token)
    db.flush()
    return token


def get_refresh_token_by_hash(db: Session, token_hash: str) -> RefreshToken | None:
    return db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))


def revoke_token_family(db: Session, family_id: str, revoked_at: datetime) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.family_id == family_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=revoked_at)
    )


def revoke_all_user_tokens(db: Session, user_id: int, revoked_at: datetime) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=revoked_at)
    )


def invalidate_unused_reset_tokens(db: Session, user_id: int, used_at: datetime) -> None:
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user_id, PasswordResetToken.used_at.is_(None))
        .values(used_at=used_at)
    )


def create_reset_token(db: Session, token: PasswordResetToken) -> PasswordResetToken:
    db.add(token)
    db.flush()
    return token


def get_reset_token_by_hash(db: Session, token_hash: str) -> PasswordResetToken | None:
    return db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash))


def write_audit_log(
    db: Session,
    *,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    actor_id: int | None = None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        ip_address=ip_address,
        user_agent=user_agent[:255] if user_agent else None,
    )
    db.add(entry)
    return entry
