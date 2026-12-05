"""Data access layer for orders, status history, staff assignments, and facility queues."""

from __future__ import annotations

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    Booking,
    Order,
    OrderAssignment,
    OrderStatusHistory,
    Payment,
    Role,
    User,
)
from app.models.enums import AssignmentStatus, OrderStatus, RoleCode

FACILITY_STAGES = (
    OrderStatus.RECEIVED_AT_FACILITY,
    OrderStatus.INSPECTION_IN_PROGRESS,
    OrderStatus.WASHING,
    OrderStatus.DRYING,
    OrderStatus.IRONING,
    OrderStatus.QUALITY_CHECK,
    OrderStatus.READY_FOR_DELIVERY,
)


def get_order_full(db: Session, order_id: int) -> Order | None:
    return db.scalar(
        select(Order)
        .options(
            selectinload(Order.booking).selectinload(Booking.items),
            selectinload(Order.status_history),
            selectinload(Order.assignments),
        )
        .where(Order.id == order_id)
    )


def list_admin_orders(
    db: Session,
    *,
    q: str | None = None,
    status_filter: str | None = None,
    payment_status: str | None = None,
    delivery_type: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Order], int]:
    stmt = (
        select(Order)
        .join(Booking, Order.booking_id == Booking.id)
        .join(User, Order.customer_id == User.id)
    )
    if status_filter:
        stmt = stmt.where(Order.status == status_filter)
    if payment_status:
        stmt = stmt.where(Order.payment_status == payment_status)
    if delivery_type:
        stmt = stmt.where(Booking.delivery_type == delivery_type)
    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Order.order_number).like(like),
                func.lower(Booking.booking_number).like(like),
                func.lower(User.full_name).like(like),
                func.lower(User.email).like(like),
                func.lower(User.phone).like(like),
            )
        )

    total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = list(
        db.scalars(
            stmt.options(selectinload(Order.booking))
            .order_by(Order.created_at.desc(), Order.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return rows, total


def list_active_staff_options(db: Session) -> list[User]:
    return list(
        db.scalars(
            select(User)
            .join(Role, User.role_id == Role.id)
            .options(selectinload(User.role))
            .where(
                User.is_active.is_(True),
                User.deleted_at.is_(None),
                Role.code.in_((RoleCode.DELIVERY_STAFF, RoleCode.LAUNDRY_OPERATOR)),
            )
            .order_by(Role.code.asc(), User.full_name.asc())
        ).all()
    )


def get_users_by_ids(db: Session, user_ids: set[int]) -> dict[int, User]:
    if not user_ids:
        return {}
    rows = db.scalars(
        select(User).options(selectinload(User.role)).where(User.id.in_(user_ids))
    ).all()
    return {u.id: u for u in rows}


def get_active_assignment(
    db: Session, order_id: int, assignment_type: str
) -> OrderAssignment | None:
    return db.scalar(
        select(OrderAssignment).where(
            OrderAssignment.order_id == order_id,
            OrderAssignment.assignment_type == assignment_type,
            OrderAssignment.status.in_((AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)),
        )
    )


def get_staff_active_assignment_for_order(
    db: Session, staff_id: int, order_id: int
) -> list[OrderAssignment]:
    return list(
        db.scalars(
            select(OrderAssignment).where(
                OrderAssignment.order_id == order_id,
                OrderAssignment.staff_id == staff_id,
                OrderAssignment.status.in_((AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)),
            )
        ).all()
    )


def list_staff_assignments(
    db: Session,
    staff_id: int,
    *,
    assignment_type: str | None = None,
    statuses: tuple[str, ...] | None = None,
) -> list[OrderAssignment]:
    stmt = (
        select(OrderAssignment)
        .options(selectinload(OrderAssignment.order).selectinload(Order.booking))
        .where(OrderAssignment.staff_id == staff_id)
    )
    if assignment_type:
        stmt = stmt.where(OrderAssignment.assignment_type == assignment_type)
    if statuses:
        stmt = stmt.where(OrderAssignment.status.in_(statuses))
    stmt = stmt.order_by(OrderAssignment.created_at.desc())
    return list(db.scalars(stmt).all())


def get_assignment_by_id(db: Session, assignment_id: int) -> OrderAssignment | None:
    return db.scalar(
        select(OrderAssignment)
        .options(selectinload(OrderAssignment.order).selectinload(Order.booking))
        .where(OrderAssignment.id == assignment_id)
    )


def list_operator_orders(db: Session, *, stage: str | None = None) -> list[Order]:
    stmt = (
        select(Order)
        .options(selectinload(Order.booking).selectinload(Booking.items))
        .where(Order.status.in_(FACILITY_STAGES))
    )
    if stage:
        stmt = stmt.where(Order.status == stage)
    stmt = stmt.order_by(Order.estimated_delivery_at.asc(), Order.created_at.asc())
    return list(db.scalars(stmt).all())


def count_operator_stages(db: Session) -> dict[str, int]:
    rows = db.execute(
        select(Order.status, func.count(Order.id))
        .where(Order.status.in_(FACILITY_STAGES))
        .group_by(Order.status)
    ).all()
    return {status: int(cnt) for status, cnt in rows}


def get_latest_cod_payment(db: Session, order_id: int) -> Payment | None:
    return db.scalar(
        select(Payment)
        .where(Payment.order_id == order_id, Payment.method == "cod")
        .order_by(Payment.created_at.desc())
    )
