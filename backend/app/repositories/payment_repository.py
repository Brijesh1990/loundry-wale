"""Data access layer for payments, idempotent webhook events, and coupons."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Coupon, Order, Payment, PaymentEvent, User


def get_payment_by_id(db: Session, payment_id: int) -> Payment | None:
    return db.get(Payment, payment_id)


def get_payment_by_gateway_order_id(db: Session, gateway_order_id: str) -> Payment | None:
    return db.scalar(select(Payment).where(Payment.gateway_order_id == gateway_order_id))


def get_payment_by_gateway_payment_id(db: Session, gateway_payment_id: str) -> Payment | None:
    return db.scalar(select(Payment).where(Payment.gateway_payment_id == gateway_payment_id))


def get_payment_event_by_gateway_id(db: Session, gateway_event_id: str) -> PaymentEvent | None:
    return db.scalar(select(PaymentEvent).where(PaymentEvent.gateway_event_id == gateway_event_id))


def list_customer_payments(
    db: Session, customer_id: int, *, page: int = 1, page_size: int = 20
) -> tuple[list[tuple[Payment, Order]], int]:
    base = select(Payment).where(Payment.customer_id == customer_id)
    total = int(db.scalar(select(func.count()).select_from(base.subquery())) or 0)
    rows = list(
        db.execute(
            select(Payment, Order)
            .join(Order, Order.id == Payment.order_id)
            .where(Payment.customer_id == customer_id)
            .order_by(Payment.created_at.desc(), Payment.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return [(p, o) for p, o in rows], total


def list_admin_payments(
    db: Session,
    *,
    status_filter: str | None = None,
    method_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[tuple[Payment, Order, User]], int]:
    stmt = (
        select(Payment, Order, User)
        .join(Order, Order.id == Payment.order_id)
        .join(User, User.id == Payment.customer_id)
    )
    if status_filter:
        stmt = stmt.where(Payment.status == status_filter)
    if method_filter:
        stmt = stmt.where(Payment.method == method_filter)
    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Order.order_number).like(like),
                func.lower(User.full_name).like(like),
                func.lower(func.coalesce(Payment.gateway_order_id, "")).like(like),
                func.lower(func.coalesce(Payment.gateway_payment_id, "")).like(like),
            )
        )

    total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = list(
        db.execute(
            stmt.order_by(Payment.created_at.desc(), Payment.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return [(p, o, u) for p, o, u in rows], total


# --- Coupons ---------------------------------------------------------------
def list_coupons(db: Session, *, active_only: bool = False, now: datetime | None = None) -> list[Coupon]:
    stmt = select(Coupon).where(Coupon.deleted_at.is_(None))
    if active_only:
        stmt = stmt.where(Coupon.is_active.is_(True))
        if now is not None:
            stmt = stmt.where(Coupon.valid_from <= now, Coupon.valid_until >= now)
    stmt = stmt.order_by(Coupon.created_at.desc(), Coupon.id.desc())
    return list(db.scalars(stmt).all())


def get_coupon_by_id(db: Session, coupon_id: int) -> Coupon | None:
    return db.scalar(select(Coupon).where(Coupon.id == coupon_id, Coupon.deleted_at.is_(None)))
