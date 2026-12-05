"""Data access layer for customer addresses, pickup slots, bookings, and dashboard aggregates."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.models import (
    Booking,
    Coupon,
    CouponUsage,
    Order,
    PickupSlot,
    ServiceArea,
    UserAddress,
)
from app.models.enums import OrderPaymentStatus, OrderStatus


# ---------------------------------------------------------------------------
# Addresses
# ---------------------------------------------------------------------------
def list_user_addresses(db: Session, user_id: int) -> list[UserAddress]:
    return list(
        db.scalars(
            select(UserAddress)
            .where(UserAddress.user_id == user_id, UserAddress.deleted_at.is_(None))
            .order_by(UserAddress.is_default.desc(), UserAddress.created_at.desc())
        ).all()
    )


def get_user_address(db: Session, user_id: int, address_id: int) -> UserAddress | None:
    return db.scalar(
        select(UserAddress).where(
            UserAddress.id == address_id,
            UserAddress.user_id == user_id,
            UserAddress.deleted_at.is_(None),
        )
    )


def clear_default_addresses(db: Session, user_id: int) -> None:
    db.execute(
        update(UserAddress)
        .where(UserAddress.user_id == user_id, UserAddress.deleted_at.is_(None))
        .values(is_default=False)
    )


def get_active_serviceable_pincodes(db: Session, pincodes: set[str]) -> set[str]:
    if not pincodes:
        return set()
    rows = db.scalars(
        select(ServiceArea.pincode).where(
            ServiceArea.pincode.in_(pincodes), ServiceArea.is_active.is_(True)
        )
    ).all()
    return set(rows)


# ---------------------------------------------------------------------------
# Pickup Slots
# ---------------------------------------------------------------------------
def list_pickup_slots(
    db: Session, *, from_date: date, to_date: date
) -> list[PickupSlot]:
    return list(
        db.scalars(
            select(PickupSlot)
            .where(
                PickupSlot.slot_date >= from_date,
                PickupSlot.slot_date <= to_date,
                PickupSlot.is_active.is_(True),
            )
            .order_by(PickupSlot.slot_date.asc(), PickupSlot.start_time.asc())
        ).all()
    )


def get_pickup_slot_for_update(db: Session, slot_id: int) -> PickupSlot | None:
    """Lock the slot row transactionally (SELECT ... FOR UPDATE on MySQL) to prevent overbooking."""
    stmt = select(PickupSlot).where(PickupSlot.id == slot_id)
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    return db.scalar(stmt)


def get_coupon_for_update(db: Session, code: str) -> Coupon | None:
    stmt = select(Coupon).where(Coupon.code == code.upper(), Coupon.deleted_at.is_(None))
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    return db.scalar(stmt)


# ---------------------------------------------------------------------------
# Bookings
# ---------------------------------------------------------------------------
def get_booking_by_idempotency(
    db: Session, customer_id: int, idempotency_key: str
) -> Booking | None:
    return db.scalar(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.order))
        .where(
            Booking.customer_id == customer_id,
            Booking.idempotency_key == idempotency_key,
        )
    )


def get_booking_by_id(db: Session, booking_id: int) -> Booking | None:
    return db.scalar(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.order))
        .where(Booking.id == booking_id)
    )


def list_customer_bookings(
    db: Session,
    customer_id: int,
    *,
    status_filter: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Booking], int]:
    base = select(Booking).where(Booking.customer_id == customer_id)
    if status_filter:
        base = base.where(Booking.status == status_filter)

    total = int(db.scalar(select(func.count()).select_from(base.subquery())) or 0)
    rows = list(
        db.scalars(
            base.options(selectinload(Booking.items), selectinload(Booking.order))
            .order_by(Booking.created_at.desc(), Booking.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return rows, total


def get_slots_by_ids(db: Session, slot_ids: set[int]) -> dict[int, PickupSlot]:
    if not slot_ids:
        return {}
    rows = db.scalars(select(PickupSlot).where(PickupSlot.id.in_(slot_ids))).all()
    return {s.id: s for s in rows}


def get_coupon_usage_by_booking(db: Session, booking_id: int) -> CouponUsage | None:
    return db.scalar(select(CouponUsage).where(CouponUsage.booking_id == booking_id))


def get_customer_dashboard_stats(db: Session, customer_id: int) -> dict:
    total_bookings = int(
        db.scalar(select(func.count(Booking.id)).where(Booking.customer_id == customer_id)) or 0
    )
    terminal = (OrderStatus.DELIVERED, OrderStatus.CANCELLED)
    active_orders = int(
        db.scalar(
            select(func.count(Order.id)).where(
                Order.customer_id == customer_id, Order.status.not_in(terminal)
            )
        )
        or 0
    )
    completed_orders = int(
        db.scalar(
            select(func.count(Order.id)).where(
                Order.customer_id == customer_id, Order.status == OrderStatus.DELIVERED
            )
        )
        or 0
    )
    cancelled_orders = int(
        db.scalar(
            select(func.count(Order.id)).where(
                Order.customer_id == customer_id, Order.status == OrderStatus.CANCELLED
            )
        )
        or 0
    )

    pending_stmt = (
        select(func.count(Order.id), func.coalesce(func.sum(Booking.total_amount), Decimal("0.00")))
        .join(Booking, Order.booking_id == Booking.id)
        .where(
            Order.customer_id == customer_id,
            Order.status != OrderStatus.CANCELLED,
            Order.payment_status == OrderPaymentStatus.PENDING,
        )
    )
    pending_count, pending_amount = db.execute(pending_stmt).one()

    upcoming_row = db.execute(
        select(Booking, Order, PickupSlot)
        .join(Order, Order.booking_id == Booking.id)
        .join(PickupSlot, PickupSlot.id == Booking.pickup_slot_id)
        .where(
            Booking.customer_id == customer_id,
            Order.status.in_((OrderStatus.BOOKING_CONFIRMED, OrderStatus.PICKUP_ASSIGNED)),
        )
        .order_by(PickupSlot.slot_date.asc(), PickupSlot.start_time.asc())
        .limit(1)
    ).first()

    recent, _ = list_customer_bookings(db, customer_id, page=1, page_size=5)

    return {
        "total_bookings": total_bookings,
        "active_orders": active_orders,
        "completed_orders": completed_orders,
        "cancelled_orders": cancelled_orders,
        "pending_payments_count": int(pending_count or 0),
        "pending_payments_amount": Decimal(str(pending_amount or "0.00")),
        "upcoming_row": upcoming_row,
        "recent": recent,
    }
