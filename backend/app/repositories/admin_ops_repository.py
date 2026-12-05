"""SQLAlchemy 2.x queries for Phase 9 admin analytics, customer/staff ops, slots, and reports."""

from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    ApplicationSetting,
    AuditLog,
    Booking,
    BookingItem,
    Order,
    OrderAssignment,
    OrderStatusHistory,
    Payment,
    PickupSlot,
    RefreshToken,
    Review,
    Role,
    StaffProfile,
    SupportTicket,
    TicketMessage,
    User,
    UserAddress,
)
from app.models.enums import (
    AssignmentStatus,
    BookingStatus,
    OrderPaymentStatus,
    OrderStatus,
    PaymentRecordStatus,
    RoleCode,
)


def get_dashboard_counts(db: Session, *, today: date) -> dict[str, object]:
    # Total captured revenue minus refunds
    captured_rev = db.scalar(
        select(func.coalesce(func.sum(Payment.amount - Payment.refund_amount), Decimal("0.00"))).where(
            Payment.status.in_([PaymentRecordStatus.CAPTURED, PaymentRecordStatus.REFUNDED])
        )
    ) or Decimal("0.00")

    # Fallback: if an order was marked paid directly without a Payment row, keep revenue consistent
    if captured_rev <= Decimal("0.00"):
        paid_orders_rev = db.scalar(
            select(func.coalesce(func.sum(Booking.total_amount), Decimal("0.00")))
            .select_from(Order)
            .join(Booking, Booking.id == Order.booking_id)
            .where(Order.payment_status == OrderPaymentStatus.PAID)
        ) or Decimal("0.00")
        captured_rev = paid_orders_rev

    total_customers = db.scalar(
        select(func.count(User.id))
        .join(Role, Role.id == User.role_id)
        .where(Role.code == RoleCode.CUSTOMER, User.deleted_at.is_(None))
    ) or 0

    total_staff = db.scalar(
        select(func.count(User.id))
        .join(Role, Role.id == User.role_id)
        .where(
            Role.code.in_([RoleCode.DELIVERY_STAFF, RoleCode.LAUNDRY_OPERATOR]),
            User.deleted_at.is_(None),
            User.is_active.is_(True),
        )
    ) or 0

    total_bookings = db.scalar(select(func.count(Booking.id))) or 0

    completed_orders = db.scalar(
        select(func.count(Order.id)).where(Order.status == OrderStatus.DELIVERED)
    ) or 0

    cancelled_orders = db.scalar(
        select(func.count(Order.id)).where(Order.status == OrderStatus.CANCELLED)
    ) or 0

    pending_orders = db.scalar(
        select(func.count(Order.id)).where(
            Order.status.in_([OrderStatus.BOOKING_CONFIRMED, OrderStatus.PICKUP_ASSIGNED])
        )
    ) or 0

    active_orders = db.scalar(
        select(func.count(Order.id)).where(
            Order.status.notin_([OrderStatus.DELIVERED, OrderStatus.CANCELLED])
        )
    ) or 0

    today_pickups = db.scalar(
        select(func.count(Booking.id))
        .join(PickupSlot, PickupSlot.id == Booking.pickup_slot_id)
        .where(PickupSlot.slot_date == today, Booking.status != BookingStatus.CANCELLED)
    ) or 0

    return {
        "total_revenue": Decimal(str(captured_rev)),
        "total_customers": int(total_customers),
        "total_bookings": int(total_bookings),
        "active_orders": int(active_orders),
        "completed_orders": int(completed_orders),
        "pending_orders": int(pending_orders),
        "cancelled_orders": int(cancelled_orders),
        "total_staff": int(total_staff),
        "today_pickups": int(today_pickups),
    }


def list_paid_orders_since(db: Session, *, since: datetime) -> list[tuple[datetime, Decimal]]:
    rows = db.execute(
        select(Order.created_at, Booking.total_amount)
        .join(Booking, Booking.id == Order.booking_id)
        .where(
            Order.created_at >= since,
            Order.status != OrderStatus.CANCELLED,
            Order.payment_status == OrderPaymentStatus.PAID,
        )
    ).all()
    return [(r[0], Decimal(str(r[1]))) for r in rows]


def list_bookings_since(db: Session, *, since: datetime) -> list[tuple[datetime, Decimal, str]]:
    rows = db.execute(
        select(Booking.created_at, Booking.total_amount, Booking.status).where(
            Booking.created_at >= since
        )
    ).all()
    return [(r[0], Decimal(str(r[1])), str(r[2])) for r in rows]


def get_service_popularity(db: Session, *, limit: int = 8) -> list[tuple[int, str, int, int, Decimal]]:
    rows = db.execute(
        select(
            BookingItem.service_id,
            BookingItem.service_name,
            func.count(func.distinct(BookingItem.booking_id)).label("orders_count"),
            func.count(BookingItem.id).label("items_count"),
            func.coalesce(func.sum(BookingItem.line_total), Decimal("0.00")).label("revenue"),
        )
        .join(Booking, Booking.id == BookingItem.booking_id)
        .where(Booking.status != BookingStatus.CANCELLED)
        .group_by(BookingItem.service_id, BookingItem.service_name)
        .order_by(func.sum(BookingItem.line_total).desc())
        .limit(limit)
    ).all()
    return [
        (int(r[0]), str(r[1]), int(r[2]), int(r[3]), Decimal(str(r[4])))
        for r in rows
    ]


def get_order_status_distribution(db: Session) -> list[tuple[str, int]]:
    rows = db.execute(
        select(Order.status, func.count(Order.id))
        .group_by(Order.status)
        .order_by(func.count(Order.id).desc())
    ).all()
    return [(str(r[0]), int(r[1])) for r in rows]


def list_recent_history_and_audits(
    db: Session, *, limit: int = 12
) -> tuple[list[tuple[OrderStatusHistory, str, str | None]], list[tuple[AuditLog, str | None]]]:
    hist_rows = db.execute(
        select(OrderStatusHistory, Order.order_number, User.full_name)
        .join(Order, Order.id == OrderStatusHistory.order_id)
        .outerjoin(User, User.id == OrderStatusHistory.changed_by_id)
        .order_by(OrderStatusHistory.created_at.desc(), OrderStatusHistory.id.desc())
        .limit(limit)
    ).all()
    audit_rows = db.execute(
        select(AuditLog, User.full_name)
        .outerjoin(User, User.id == AuditLog.actor_id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
    ).all()
    return (
        [(r[0], str(r[1]), r[2]) for r in hist_rows],
        [(r[0], r[1]) for r in audit_rows],
    )


# ---------------------------------------------------------------------------
# Customers
# ---------------------------------------------------------------------------
def list_customers_paginated(
    db: Session,
    *,
    q: str | None = None,
    is_active: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[User], int]:
    stmt = (
        select(User)
        .join(Role, Role.id == User.role_id)
        .where(Role.code == RoleCode.CUSTOMER, User.deleted_at.is_(None))
    )
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(User.full_name.ilike(like), User.email.ilike(like), User.phone.ilike(like))
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = list(
        db.scalars(
            stmt.order_by(User.created_at.desc(), User.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, int(total)


def get_customer_spend_stats(db: Session, user_ids: list[int]) -> dict[int, tuple[int, Decimal]]:
    if not user_ids:
        return {}
    rows = db.execute(
        select(
            Booking.customer_id,
            func.count(Booking.id),
            func.coalesce(func.sum(Booking.total_amount), Decimal("0.00")),
        )
        .where(Booking.customer_id.in_(user_ids), Booking.status != BookingStatus.CANCELLED)
        .group_by(Booking.customer_id)
    ).all()
    return {int(r[0]): (int(r[1]), Decimal(str(r[2]))) for r in rows}


def get_customer_by_id(db: Session, customer_id: int) -> User | None:
    return db.scalar(
        select(User)
        .join(Role, Role.id == User.role_id)
        .where(User.id == customer_id, Role.code == RoleCode.CUSTOMER, User.deleted_at.is_(None))
    )


def list_user_addresses(db: Session, user_id: int) -> list[UserAddress]:
    return list(
        db.scalars(
            select(UserAddress)
            .where(UserAddress.user_id == user_id, UserAddress.deleted_at.is_(None))
            .order_by(UserAddress.is_default.desc(), UserAddress.id.desc())
        )
    )


def list_customer_recent_bookings(db: Session, customer_id: int, limit: int = 10) -> list[Booking]:
    return list(
        db.scalars(
            select(Booking)
            .options(joinedload(Booking.order))
            .where(Booking.customer_id == customer_id)
            .order_by(Booking.created_at.desc(), Booking.id.desc())
            .limit(limit)
        ).unique()
    )


def revoke_user_refresh_tokens(db: Session, user_id: int, revoked_at: datetime) -> None:
    tokens = list(
        db.scalars(
            select(RefreshToken).where(
                RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None)
            )
        )
    )
    for tok in tokens:
        tok.revoked_at = revoked_at


# ---------------------------------------------------------------------------
# Staff
# ---------------------------------------------------------------------------
def list_staff_users(
    db: Session,
    *,
    role_code: str | None = None,
    q: str | None = None,
    is_active: bool | None = None,
) -> list[User]:
    allowed_roles = [RoleCode.DELIVERY_STAFF, RoleCode.LAUNDRY_OPERATOR, RoleCode.ADMIN]
    stmt = (
        select(User)
        .options(joinedload(User.role), joinedload(User.staff_profile))
        .join(Role, Role.id == User.role_id)
        .where(Role.code.in_(allowed_roles), User.deleted_at.is_(None))
    )
    if role_code:
        stmt = stmt.where(Role.code == role_code)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(User.full_name.ilike(like), User.email.ilike(like), User.phone.ilike(like))
        )
    return list(db.scalars(stmt.order_by(User.created_at.desc(), User.id.desc())).unique())


def get_staff_assignment_counts(db: Session, staff_ids: list[int]) -> dict[int, tuple[int, int]]:
    if not staff_ids:
        return {}
    rows = db.execute(
        select(OrderAssignment.staff_id, OrderAssignment.status, func.count(OrderAssignment.id))
        .where(OrderAssignment.staff_id.in_(staff_ids))
        .group_by(OrderAssignment.staff_id, OrderAssignment.status)
    ).all()
    counts: dict[int, list[int]] = {sid: [0, 0] for sid in staff_ids}
    for sid, status, cnt in rows:
        sid_i = int(sid)
        if status in (AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED):
            counts[sid_i][0] += int(cnt)
        elif status == AssignmentStatus.COMPLETED:
            counts[sid_i][1] += int(cnt)
    return {k: (v[0], v[1]) for k, v in counts.items()}


def get_staff_user_by_id(db: Session, staff_id: int) -> User | None:
    return db.scalar(
        select(User)
        .options(joinedload(User.role), joinedload(User.staff_profile))
        .join(Role, Role.id == User.role_id)
        .where(
            User.id == staff_id,
            Role.code.in_([RoleCode.DELIVERY_STAFF, RoleCode.LAUNDRY_OPERATOR, RoleCode.ADMIN]),
            User.deleted_at.is_(None),
        )
    )


def get_role_by_code(db: Session, code: str) -> Role | None:
    return db.scalar(select(Role).where(Role.code == code))


# ---------------------------------------------------------------------------
# Bookings
# ---------------------------------------------------------------------------
def list_admin_bookings(
    db: Session,
    *,
    q: str | None = None,
    status: str | None = None,
    delivery_type: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[tuple[Booking, User, PickupSlot, Order | None]], int]:
    stmt = (
        select(Booking, User, PickupSlot, Order)
        .join(User, User.id == Booking.customer_id)
        .join(PickupSlot, PickupSlot.id == Booking.pickup_slot_id)
        .outerjoin(Order, Order.booking_id == Booking.id)
    )
    if status:
        stmt = stmt.where(Booking.status == status)
    if delivery_type:
        stmt = stmt.where(Booking.delivery_type == delivery_type)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Booking.booking_number.ilike(like),
                Order.order_number.ilike(like),
                User.full_name.ilike(like),
                User.phone.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(Booking.created_at.desc(), Booking.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return [(r[0], r[1], r[2], r[3]) for r in rows], int(total)


# ---------------------------------------------------------------------------
# Pickup Slots
# ---------------------------------------------------------------------------
def list_admin_slots(
    db: Session, *, date_from: date | None = None, date_to: date | None = None
) -> list[PickupSlot]:
    stmt = select(PickupSlot)
    if date_from:
        stmt = stmt.where(PickupSlot.slot_date >= date_from)
    if date_to:
        stmt = stmt.where(PickupSlot.slot_date <= date_to)
    return list(db.scalars(stmt.order_by(PickupSlot.slot_date.asc(), PickupSlot.start_time.asc())))


def get_slot_by_date_start(db: Session, slot_date: date, start_time: time) -> PickupSlot | None:
    return db.scalar(
        select(PickupSlot).where(
            PickupSlot.slot_date == slot_date, PickupSlot.start_time == start_time
        )
    )


def get_slot_by_id(db: Session, slot_id: int) -> PickupSlot | None:
    return db.get(PickupSlot, slot_id)


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------
def list_payments_in_range(
    db: Session, *, start_dt: datetime, end_dt: datetime
) -> list[Payment]:
    return list(
        db.scalars(
            select(Payment)
            .where(
                Payment.created_at >= start_dt,
                Payment.created_at <= end_dt,
                Payment.status.in_([PaymentRecordStatus.CAPTURED, PaymentRecordStatus.REFUNDED]),
            )
            .order_by(Payment.created_at.asc())
        )
    )


def list_orders_in_range(
    db: Session, *, start_dt: datetime, end_dt: datetime, status: str | None = None
) -> list[tuple[Order, Booking, User]]:
    stmt = (
        select(Order, Booking, User)
        .join(Booking, Booking.id == Order.booking_id)
        .join(User, User.id == Order.customer_id)
        .where(Order.created_at >= start_dt, Order.created_at <= end_dt)
    )
    if status:
        stmt = stmt.where(Order.status == status)
    rows = db.execute(stmt.order_by(Order.created_at.desc())).all()
    return [(r[0], r[1], r[2]) for r in rows]


# ---------------------------------------------------------------------------
# Audit logs & Phase-10-ready DB views
# ---------------------------------------------------------------------------
def list_audit_logs_paginated(
    db: Session, *, page: int = 1, page_size: int = 30
) -> tuple[list[tuple[AuditLog, str | None]], int]:
    stmt = select(AuditLog, User.full_name).outerjoin(User, User.id == AuditLog.actor_id)
    total = db.scalar(select(func.count(AuditLog.id))) or 0
    rows = db.execute(
        stmt.order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return [(r[0], r[1]) for r in rows], int(total)


def list_reviews(db: Session, *, limit: int = 50) -> list[tuple[Review, str, str]]:
    rows = db.execute(
        select(Review, Order.order_number, User.full_name)
        .join(Order, Order.id == Review.order_id)
        .join(User, User.id == Review.customer_id)
        .order_by(Review.created_at.desc())
        .limit(limit)
    ).all()
    return [(r[0], str(r[1]), str(r[2])) for r in rows]


def list_support_tickets(db: Session, *, limit: int = 50) -> list[tuple[SupportTicket, str, str | None, int]]:
    msg_cnt = (
        select(TicketMessage.ticket_id, func.count(TicketMessage.id).label("cnt"))
        .group_by(TicketMessage.ticket_id)
        .subquery()
    )
    rows = db.execute(
        select(
            SupportTicket,
            User.full_name,
            Order.order_number,
            func.coalesce(msg_cnt.c.cnt, 0),
        )
        .join(User, User.id == SupportTicket.customer_id)
        .outerjoin(Order, Order.id == SupportTicket.order_id)
        .outerjoin(msg_cnt, msg_cnt.c.ticket_id == SupportTicket.id)
        .order_by(SupportTicket.created_at.desc())
        .limit(limit)
    ).all()
    return [(r[0], str(r[1]), r[2], int(r[3])) for r in rows]


def list_application_settings(db: Session) -> list[ApplicationSetting]:
    return list(db.scalars(select(ApplicationSetting).order_by(ApplicationSetting.key.asc())))
