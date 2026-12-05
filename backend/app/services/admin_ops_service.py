"""Business logic for Phase 9 admin analytics, customer/staff CRUD, pickup slots, and CSV reports."""

from __future__ import annotations

import csv
import io
import math
import secrets
from collections import defaultdict
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.core.security import generate_referral_code, hash_password
from app.models import PickupSlot, StaffProfile, User
from app.models.enums import OrderStatus, PaymentMethod, RoleCode
from app.repositories import admin_ops_repository as repo
from app.repositories import auth_repository as auth_repo
from app.repositories import booking_repository as booking_repo
from app.schemas.admin_ops import (
    AdminBookingRow,
    AdminCustomerDetailOut,
    AdminCustomerRow,
    AdminReviewRow,
    AdminSettingRow,
    AdminSlotOut,
    AdminStaffOut,
    AdminTicketRow,
    AuditLogOut,
    CustomerRecentBookingOut,
    DashboardSummaryOut,
    MonthlyRevenuePoint,
    OrderReportOut,
    OrderReportRow,
    PaginatedAdminBookingsOut,
    PaginatedAuditLogsOut,
    PaginatedCustomersOut,
    RecentActivityItem,
    RevenueReportDay,
    RevenueReportOut,
    ServicePopularityItem,
    SlotCreateRequest,
    SlotGenerateRequest,
    SlotGenerateResponse,
    SlotUpdateRequest,
    StaffCreateRequest,
    StaffUpdateRequest,
    StatusDistributionItem,
    WeeklyBookingPoint,
)
from app.schemas.booking import AddressOut
from app.services.booking_service import _slot_window_label

STANDARD_SLOT_WINDOWS: list[tuple[time, time]] = [
    (time(9, 0), time(11, 0)),
    (time(11, 0), time(13, 0)),
    (time(14, 0), time(16, 0)),
    (time(16, 0), time(18, 0)),
    (time(18, 0), time(20, 0)),
]

STATUS_LABELS: dict[str, str] = {
    OrderStatus.BOOKING_CONFIRMED: "Booking Confirmed",
    OrderStatus.PICKUP_ASSIGNED: "Pickup Assigned",
    OrderStatus.PICKED_UP: "Picked Up",
    OrderStatus.RECEIVED_AT_FACILITY: "At Facility",
    OrderStatus.INSPECTION_IN_PROGRESS: "Inspecting",
    OrderStatus.WASHING: "Washing / Dry Clean",
    OrderStatus.DRYING: "Drying",
    OrderStatus.IRONING: "Steam Ironing",
    OrderStatus.QUALITY_CHECK: "Quality Check",
    OrderStatus.READY_FOR_DELIVERY: "Ready for Delivery",
    OrderStatus.OUT_FOR_DELIVERY: "Out for Delivery",
    OrderStatus.DELIVERED: "Delivered",
    OrderStatus.CANCELLED: "Cancelled",
}


def _utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _csv_safe(value: object) -> str:
    text = str(value if value is not None else "")
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def _serialize_admin_slot(slot: PickupSlot) -> AdminSlotOut:
    return AdminSlotOut(
        id=slot.id,
        slot_date=slot.slot_date,
        start_time=slot.start_time,
        end_time=slot.end_time,
        label=_slot_window_label(slot),
        capacity=slot.capacity,
        booked_count=slot.booked_count,
        available=max(0, slot.capacity - slot.booked_count),
        is_active=slot.is_active,
    )


def _serialize_staff(
    user: User, active_assignments: int = 0, completed_assignments: int = 0
) -> AdminStaffOut:
    prof = user.staff_profile
    return AdminStaffOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role_code=user.role.code,
        role_name=user.role.name,
        is_active=user.is_active,
        employee_code=prof.employee_code if prof else None,
        vehicle_number=prof.vehicle_number if prof else None,
        service_pincodes=list(prof.service_pincodes or []) if prof else [],
        is_available=bool(prof.is_available) if prof else True,
        joined_on=prof.joined_on if prof else None,
        active_assignments=active_assignments,
        completed_assignments=completed_assignments,
        created_at=user.created_at,
    )


# ---------------------------------------------------------------------------
# Dashboard Analytics
# ---------------------------------------------------------------------------
def get_dashboard_summary(db: Session) -> DashboardSummaryOut:
    counts = repo.get_dashboard_counts(db, today=_utcnow_naive().date())
    return DashboardSummaryOut(**counts)


def get_monthly_revenue(db: Session, *, months: int = 6) -> list[MonthlyRevenuePoint]:
    months = max(1, min(months, 24))
    today = _utcnow_naive().date()

    # Build ordered YYYY-MM buckets ending at current month
    buckets: list[tuple[int, int]] = []
    y, m = today.year, today.month
    for _ in range(months):
        buckets.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    buckets.reverse()

    first_y, first_m = buckets[0]
    since = datetime(first_y, first_m, 1)
    paid_rows = repo.list_paid_orders_since(db, since=since)

    rev_map: dict[tuple[int, int], Decimal] = defaultdict(lambda: Decimal("0.00"))
    cnt_map: dict[tuple[int, int], int] = defaultdict(int)
    for created_at, amount in paid_rows:
        key = (created_at.year, created_at.month)
        rev_map[key] += amount
        cnt_map[key] += 1

    out: list[MonthlyRevenuePoint] = []
    for by, bm in buckets:
        dt = date(by, bm, 1)
        out.append(
            MonthlyRevenuePoint(
                month=f"{by:04d}-{bm:02d}",
                label=dt.strftime("%b %y"),
                revenue=rev_map[(by, bm)],
                orders_count=cnt_map[(by, bm)],
            )
        )
    return out


def get_weekly_bookings(db: Session, *, days: int = 7) -> list[WeeklyBookingPoint]:
    days = max(1, min(days, 30))
    today = _utcnow_naive().date()
    start_day = today - timedelta(days=days - 1)
    rows = repo.list_bookings_since(db, since=datetime.combine(start_day, time.min))

    cnt_map: dict[date, int] = defaultdict(int)
    rev_map: dict[date, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for created_at, amount, status in rows:
        d = created_at.date()
        cnt_map[d] += 1
        if status != "cancelled":
            rev_map[d] += amount

    out: list[WeeklyBookingPoint] = []
    for offset in range(days):
        d = start_day + timedelta(days=offset)
        out.append(
            WeeklyBookingPoint(
                date=d.isoformat(),
                label=d.strftime("%a %d"),
                bookings=cnt_map[d],
                revenue=rev_map[d],
            )
        )
    return out


def get_service_popularity(db: Session, *, limit: int = 8) -> list[ServicePopularityItem]:
    rows = repo.get_service_popularity(db, limit=limit)
    return [
        ServicePopularityItem(
            service_id=sid,
            service_name=name,
            orders_count=orders_cnt,
            items_count=items_cnt,
            revenue=rev,
        )
        for sid, name, orders_cnt, items_cnt, rev in rows
    ]


def get_status_distribution(db: Session) -> list[StatusDistributionItem]:
    rows = repo.get_order_status_distribution(db)
    return [
        StatusDistributionItem(
            status=st,
            label=STATUS_LABELS.get(st, st.replace("_", " ").title()),
            count=cnt,
        )
        for st, cnt in rows
    ]


def get_recent_activity(db: Session, *, limit: int = 12) -> list[RecentActivityItem]:
    hist_rows, audit_rows = repo.list_recent_history_and_audits(db, limit=limit)
    combined: list[RecentActivityItem] = []

    for hist, order_number, actor_name in hist_rows:
        status_label = STATUS_LABELS.get(hist.to_status, hist.to_status.replace("_", " ").title())
        combined.append(
            RecentActivityItem(
                id=f"hist-{hist.id}",
                kind="order_status",
                title=f"Order {order_number} → {status_label}",
                subtitle=hist.note,
                actor_name=actor_name,
                created_at=hist.created_at,
            )
        )

    for audit, actor_name in audit_rows:
        combined.append(
            RecentActivityItem(
                id=f"audit-{audit.id}",
                kind="audit",
                title=f"{audit.action.replace('.', ' ').replace('_', ' ').title()}",
                subtitle=f"{audit.entity_type} #{audit.entity_id}" if audit.entity_id else audit.entity_type,
                actor_name=actor_name,
                created_at=audit.created_at,
            )
        )

    combined.sort(key=lambda item: item.created_at, reverse=True)
    return combined[:limit]


# ---------------------------------------------------------------------------
# Customers
# ---------------------------------------------------------------------------
def list_customers(
    db: Session,
    *,
    q: str | None = None,
    is_active: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedCustomersOut:
    users, total = repo.list_customers_paginated(
        db, q=q, is_active=is_active, page=page, page_size=page_size
    )
    stats = repo.get_customer_spend_stats(db, [u.id for u in users])
    items = [
        AdminCustomerRow(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            phone=u.phone,
            is_active=u.is_active,
            referral_code=u.referral_code,
            total_bookings=stats.get(u.id, (0, Decimal("0.00")))[0],
            total_spent=stats.get(u.id, (0, Decimal("0.00")))[1],
            last_login_at=u.last_login_at,
            created_at=u.created_at,
        )
        for u in users
    ]
    return PaginatedCustomersOut(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)) if total else 1,
    )


def get_customer_detail(db: Session, *, customer_id: int) -> AdminCustomerDetailOut:
    user = repo.get_customer_by_id(db, customer_id)
    if not user:
        raise NotFoundError("Customer not found", code="CUSTOMER_NOT_FOUND")
    stats = repo.get_customer_spend_stats(db, [user.id])
    total_bookings, total_spent = stats.get(user.id, (0, Decimal("0.00")))
    addresses = repo.list_user_addresses(db, user.id)
    serviceable_pins = booking_repo.get_active_serviceable_pincodes(
        db, {a.pincode for a in addresses}
    )
    addr_outs = [
        AddressOut(
            id=a.id,
            label=a.label,
            contact_name=a.contact_name,
            contact_phone=a.contact_phone,
            line1=a.line1,
            line2=a.line2,
            landmark=a.landmark,
            city=a.city,
            state=a.state,
            pincode=a.pincode,
            is_default=a.is_default,
            is_serviceable=a.pincode in serviceable_pins,
            created_at=a.created_at,
        )
        for a in addresses
    ]
    bookings = repo.list_customer_recent_bookings(db, user.id)
    booking_outs = [
        CustomerRecentBookingOut(
            id=b.id,
            booking_number=b.booking_number,
            order_number=b.order.order_number if b.order else None,
            status=b.order.status if b.order else b.status,
            payment_status=b.order.payment_status if b.order else None,
            total_amount=b.total_amount,
            created_at=b.created_at,
        )
        for b in bookings
    ]
    return AdminCustomerDetailOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        is_active=user.is_active,
        referral_code=user.referral_code,
        total_bookings=total_bookings,
        total_spent=total_spent,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        addresses=addr_outs,
        recent_bookings=booking_outs,
    )


def update_customer_status(
    db: Session,
    *,
    customer_id: int,
    is_active: bool,
    actor: User,
    ip_address: str | None = None,
) -> AdminCustomerRow:
    user = repo.get_customer_by_id(db, customer_id)
    if not user:
        raise NotFoundError("Customer not found", code="CUSTOMER_NOT_FOUND")
    user.is_active = is_active
    if not is_active:
        repo.revoke_user_refresh_tokens(db, user.id, _utcnow_naive())
    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="customer.status_updated",
        entity_type="user",
        entity_id=str(user.id),
        details={"is_active": is_active},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    stats = repo.get_customer_spend_stats(db, [user.id])
    total_bookings, total_spent = stats.get(user.id, (0, Decimal("0.00")))
    return AdminCustomerRow(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        is_active=user.is_active,
        referral_code=user.referral_code,
        total_bookings=total_bookings,
        total_spent=total_spent,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
    )


# ---------------------------------------------------------------------------
# Staff Management
# ---------------------------------------------------------------------------
def list_staff(
    db: Session,
    *,
    role_code: str | None = None,
    q: str | None = None,
    is_active: bool | None = None,
) -> list[AdminStaffOut]:
    users = repo.list_staff_users(db, role_code=role_code, q=q, is_active=is_active)
    counts = repo.get_staff_assignment_counts(db, [u.id for u in users])
    return [
        _serialize_staff(
            u,
            active_assignments=counts.get(u.id, (0, 0))[0],
            completed_assignments=counts.get(u.id, (0, 0))[1],
        )
        for u in users
    ]


def _generate_employee_code(role_code: str) -> str:
    prefix = {"delivery_staff": "DEL", "laundry_operator": "OPR", "admin": "ADM"}.get(
        role_code, "STF"
    )
    token = secrets.token_hex(3).upper()
    return f"LW-{prefix}-{token}"


def create_staff(
    db: Session,
    *,
    payload: StaffCreateRequest,
    actor: User,
    ip_address: str | None = None,
) -> AdminStaffOut:
    if payload.role_code == RoleCode.ADMIN and actor.role.code != RoleCode.SUPER_ADMIN:
        raise ForbiddenError(
            "Only Super Admin can create new Admin accounts",
            code="SUPER_ADMIN_REQUIRED",
        )
    email = payload.email.strip().lower()
    if auth_repo.get_user_by_email(db, email):
        raise ConflictError("An account with this email already exists", code="EMAIL_EXISTS")
    if auth_repo.get_user_by_phone(db, payload.phone):
        raise ConflictError("An account with this phone number already exists", code="PHONE_EXISTS")

    role = repo.get_role_by_code(db, payload.role_code)
    if not role:
        raise BadRequestError("Requested role is not configured", code="ROLE_NOT_FOUND")

    referral_code = generate_referral_code("STF")
    while auth_repo.get_user_by_referral_code(db, referral_code):
        referral_code = generate_referral_code("STF")

    user = User(
        role_id=role.id,
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        is_active=True,
        referral_code=referral_code,
    )
    db.add(user)
    db.flush()

    profile = StaffProfile(
        user_id=user.id,
        employee_code=_generate_employee_code(payload.role_code),
        vehicle_number=payload.vehicle_number.strip().upper() if payload.vehicle_number else None,
        service_pincodes=payload.service_pincodes or None,
        is_available=True,
        joined_on=payload.joined_on or _utcnow_naive().date(),
    )
    db.add(profile)

    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="staff.created",
        entity_type="user",
        entity_id=str(user.id),
        details={"role_code": payload.role_code, "employee_code": profile.employee_code},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_staff_user_by_id(db, user.id)
    assert loaded is not None
    return _serialize_staff(loaded)


def update_staff(
    db: Session,
    *,
    staff_id: int,
    payload: StaffUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> AdminStaffOut:
    user = repo.get_staff_user_by_id(db, staff_id)
    if not user:
        raise NotFoundError("Staff member not found", code="STAFF_NOT_FOUND")
    if user.role.code == RoleCode.ADMIN and actor.role.code != RoleCode.SUPER_ADMIN:
        raise ForbiddenError("Only Super Admin can modify Admin accounts", code="SUPER_ADMIN_REQUIRED")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None and payload.phone != user.phone:
        existing = auth_repo.get_user_by_phone(db, payload.phone)
        if existing and existing.id != user.id:
            raise ConflictError("Phone number is already registered", code="PHONE_EXISTS")
        user.phone = payload.phone

    profile = user.staff_profile
    if profile is None:
        profile = StaffProfile(
            user_id=user.id,
            employee_code=_generate_employee_code(user.role.code),
            joined_on=_utcnow_naive().date(),
        )
        db.add(profile)
        db.flush()

    if payload.vehicle_number is not None:
        profile.vehicle_number = payload.vehicle_number.strip().upper() or None
    if payload.service_pincodes is not None:
        profile.service_pincodes = payload.service_pincodes
    if payload.is_available is not None:
        profile.is_available = payload.is_available

    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="staff.updated",
        entity_type="user",
        entity_id=str(user.id),
        details=payload.model_dump(exclude_none=True),
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_staff_user_by_id(db, user.id)
    assert loaded is not None
    counts = repo.get_staff_assignment_counts(db, [loaded.id])
    return _serialize_staff(loaded, *counts.get(loaded.id, (0, 0)))


def update_staff_status(
    db: Session,
    *,
    staff_id: int,
    is_active: bool,
    actor: User,
    ip_address: str | None = None,
) -> AdminStaffOut:
    user = repo.get_staff_user_by_id(db, staff_id)
    if not user:
        raise NotFoundError("Staff member not found", code="STAFF_NOT_FOUND")
    if user.id == actor.id:
        raise BadRequestError("You cannot deactivate your own account", code="SELF_DEACTIVATE_BLOCKED")
    if user.role.code == RoleCode.ADMIN and actor.role.code != RoleCode.SUPER_ADMIN:
        raise ForbiddenError("Only Super Admin can modify Admin accounts", code="SUPER_ADMIN_REQUIRED")

    user.is_active = is_active
    if not is_active:
        repo.revoke_user_refresh_tokens(db, user.id, _utcnow_naive())

    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="staff.status_updated",
        entity_type="user",
        entity_id=str(user.id),
        details={"is_active": is_active},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_staff_user_by_id(db, user.id)
    assert loaded is not None
    counts = repo.get_staff_assignment_counts(db, [loaded.id])
    return _serialize_staff(loaded, *counts.get(loaded.id, (0, 0)))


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
) -> PaginatedAdminBookingsOut:
    rows, total = repo.list_admin_bookings(
        db, q=q, status=status, delivery_type=delivery_type, page=page, page_size=page_size
    )
    items = []
    for booking, customer, slot, order in rows:
        addr = booking.address_snapshot or {}
        items.append(
            AdminBookingRow(
                id=booking.id,
                booking_number=booking.booking_number,
                order_id=order.id if order else None,
                order_number=order.order_number if order else None,
                customer_id=customer.id,
                customer_name=customer.full_name,
                customer_phone=customer.phone,
                pickup_date=slot.slot_date,
                pickup_window=_slot_window_label(slot),
                delivery_type=booking.delivery_type,
                payment_method=booking.payment_method,
                booking_status=booking.status,
                order_status=order.status if order else None,
                payment_status=order.payment_status if order else None,
                total_amount=booking.total_amount,
                city=str(addr.get("city", "")),
                pincode=str(addr.get("pincode", "")),
                created_at=booking.created_at,
            )
        )
    return PaginatedAdminBookingsOut(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)) if total else 1,
    )


# ---------------------------------------------------------------------------
# Pickup Slots CRUD & Bulk Generation
# ---------------------------------------------------------------------------
def list_admin_slots(
    db: Session, *, date_from: date | None = None, date_to: date | None = None
) -> list[AdminSlotOut]:
    slots = repo.list_admin_slots(db, date_from=date_from, date_to=date_to)
    return [_serialize_admin_slot(s) for s in slots]


def create_slot(
    db: Session, *, payload: SlotCreateRequest, actor: User, ip_address: str | None = None
) -> AdminSlotOut:
    if repo.get_slot_by_date_start(db, payload.slot_date, payload.start_time):
        raise ConflictError(
            "A pickup slot already exists for that date and start time",
            code="SLOT_EXISTS",
        )
    slot = PickupSlot(
        slot_date=payload.slot_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        capacity=payload.capacity,
        booked_count=0,
        is_active=payload.is_active,
    )
    db.add(slot)
    db.flush()
    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="pickup_slot.created",
        entity_type="pickup_slot",
        entity_id=str(slot.id),
        details={"slot_date": payload.slot_date.isoformat(), "capacity": payload.capacity},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(slot)
    return _serialize_admin_slot(slot)


def generate_slots(
    db: Session, *, payload: SlotGenerateRequest, actor: User, ip_address: str | None = None
) -> SlotGenerateResponse:
    created = 0
    skipped = 0
    current = payload.date_from
    while current <= payload.date_to:
        for start_t, end_t in STANDARD_SLOT_WINDOWS:
            if repo.get_slot_by_date_start(db, current, start_t):
                skipped += 1
                continue
            db.add(
                PickupSlot(
                    slot_date=current,
                    start_time=start_t,
                    end_time=end_t,
                    capacity=payload.capacity,
                    booked_count=0,
                    is_active=True,
                )
            )
            created += 1
        current += timedelta(days=1)

    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="pickup_slot.bulk_generated",
        entity_type="pickup_slot",
        details={
            "date_from": payload.date_from.isoformat(),
            "date_to": payload.date_to.isoformat(),
            "created": created,
            "skipped": skipped,
        },
        ip_address=ip_address,
    )
    db.commit()
    return SlotGenerateResponse(created_count=created, skipped_count=skipped)


def update_slot(
    db: Session,
    *,
    slot_id: int,
    payload: SlotUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> AdminSlotOut:
    slot = repo.get_slot_by_id(db, slot_id)
    if not slot:
        raise NotFoundError("Pickup slot not found", code="SLOT_NOT_FOUND")
    if payload.capacity is not None:
        if payload.capacity < slot.booked_count:
            raise BadRequestError(
                f"Capacity cannot be lower than current bookings ({slot.booked_count})",
                code="CAPACITY_BELOW_BOOKED",
            )
        slot.capacity = payload.capacity
    if payload.is_active is not None:
        slot.is_active = payload.is_active
    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action="pickup_slot.updated",
        entity_type="pickup_slot",
        entity_id=str(slot.id),
        details=payload.model_dump(exclude_none=True),
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(slot)
    return _serialize_admin_slot(slot)


def delete_slot(
    db: Session, *, slot_id: int, actor: User, ip_address: str | None = None
) -> None:
    slot = repo.get_slot_by_id(db, slot_id)
    if not slot:
        raise NotFoundError("Pickup slot not found", code="SLOT_NOT_FOUND")
    if slot.booked_count > 0:
        slot.is_active = False
        action = "pickup_slot.deactivated"
    else:
        db.delete(slot)
        action = "pickup_slot.deleted"
    auth_repo.write_audit_log(
        db,
        actor_id=actor.id,
        action=action,
        entity_type="pickup_slot",
        entity_id=str(slot_id),
        ip_address=ip_address,
    )
    db.commit()


# ---------------------------------------------------------------------------
# Reports & CSV Exports
# ---------------------------------------------------------------------------
def build_revenue_report(
    db: Session, *, date_from: date | None = None, date_to: date | None = None
) -> RevenueReportOut:
    today = _utcnow_naive().date()
    end_d = date_to or today
    start_d = date_from or (end_d - timedelta(days=29))
    if end_d < start_d:
        raise BadRequestError("End date must be on or after start date", code="INVALID_DATE_RANGE")

    payments = repo.list_payments_in_range(
        db,
        start_dt=datetime.combine(start_d, time.min),
        end_dt=datetime.combine(end_d, time.max),
    )

    by_day: dict[date, dict[str, Decimal | int]] = defaultdict(
        lambda: {
            "orders": 0,
            "online": Decimal("0.00"),
            "cod": Decimal("0.00"),
            "refunded": Decimal("0.00"),
        }
    )

    total_online = Decimal("0.00")
    total_cod = Decimal("0.00")
    total_refunded = Decimal("0.00")

    for p in payments:
        d = (p.paid_at or p.created_at).date()
        bucket = by_day[d]
        bucket["orders"] = int(bucket["orders"]) + 1
        if p.method == PaymentMethod.ONLINE:
            bucket["online"] = Decimal(bucket["online"]) + p.amount
            total_online += p.amount
        else:
            bucket["cod"] = Decimal(bucket["cod"]) + p.amount
            total_cod += p.amount
        bucket["refunded"] = Decimal(bucket["refunded"]) + p.refund_amount
        total_refunded += p.refund_amount

    days_list: list[RevenueReportDay] = []
    for d in sorted(by_day.keys()):
        b = by_day[d]
        online = Decimal(b["online"])
        cod = Decimal(b["cod"])
        ref = Decimal(b["refunded"])
        days_list.append(
            RevenueReportDay(
                date=d.isoformat(),
                orders_count=int(b["orders"]),
                online_revenue=online,
                cod_revenue=cod,
                refunded_amount=ref,
                net_revenue=(online + cod - ref),
            )
        )

    return RevenueReportOut(
        date_from=start_d,
        date_to=end_d,
        total_online=total_online,
        total_cod=total_cod,
        total_refunded=total_refunded,
        total_net_revenue=(total_online + total_cod - total_refunded),
        days=days_list,
    )


def revenue_report_to_csv(report: RevenueReportOut) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Date", "Payments Count", "Online INR", "COD INR", "Refunded INR", "Net Revenue INR"])
    for day in report.days:
        writer.writerow(
            [
                _csv_safe(day.date),
                day.orders_count,
                f"{day.online_revenue:.2f}",
                f"{day.cod_revenue:.2f}",
                f"{day.refunded_amount:.2f}",
                f"{day.net_revenue:.2f}",
            ]
        )
    writer.writerow(
        [
            "TOTAL",
            sum(d.orders_count for d in report.days),
            f"{report.total_online:.2f}",
            f"{report.total_cod:.2f}",
            f"{report.total_refunded:.2f}",
            f"{report.total_net_revenue:.2f}",
        ]
    )
    return buf.getvalue()


def build_orders_report(
    db: Session,
    *,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
) -> OrderReportOut:
    today = _utcnow_naive().date()
    end_d = date_to or today
    start_d = date_from or (end_d - timedelta(days=29))
    if end_d < start_d:
        raise BadRequestError("End date must be on or after start date", code="INVALID_DATE_RANGE")

    raw_rows = repo.list_orders_in_range(
        db,
        start_dt=datetime.combine(start_d, time.min),
        end_dt=datetime.combine(end_d, time.max),
        status=status,
    )
    rows: list[OrderReportRow] = []
    delivered = 0
    cancelled = 0
    gross = Decimal("0.00")

    for order, booking, customer in raw_rows:
        if order.status == OrderStatus.DELIVERED:
            delivered += 1
        if order.status == OrderStatus.CANCELLED:
            cancelled += 1
        else:
            gross += booking.total_amount
        rows.append(
            OrderReportRow(
                order_number=order.order_number,
                booking_number=booking.booking_number,
                customer_name=customer.full_name,
                status=order.status,
                payment_method=booking.payment_method,
                payment_status=order.payment_status,
                delivery_type=booking.delivery_type,
                total_amount=booking.total_amount,
                created_at=order.created_at,
            )
        )

    return OrderReportOut(
        date_from=start_d,
        date_to=end_d,
        total_orders=len(rows),
        delivered_orders=delivered,
        cancelled_orders=cancelled,
        gross_amount=gross,
        rows=rows,
    )


def orders_report_to_csv(report: OrderReportOut) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Order Number",
            "Booking Number",
            "Customer",
            "Status",
            "Payment Method",
            "Payment Status",
            "Delivery Type",
            "Total INR",
            "Created At",
        ]
    )
    for r in report.rows:
        writer.writerow(
            [
                _csv_safe(r.order_number),
                _csv_safe(r.booking_number),
                _csv_safe(r.customer_name),
                _csv_safe(r.status),
                _csv_safe(r.payment_method),
                _csv_safe(r.payment_status),
                _csv_safe(r.delivery_type),
                f"{r.total_amount:.2f}",
                r.created_at.isoformat(),
            ]
        )
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Audit Logs & Phase-10 DB Views
# ---------------------------------------------------------------------------
def list_audit_logs(db: Session, *, page: int = 1, page_size: int = 30) -> PaginatedAuditLogsOut:
    rows, total = repo.list_audit_logs_paginated(db, page=page, page_size=page_size)
    return PaginatedAuditLogsOut(
        items=[
            AuditLogOut(
                id=a.id,
                actor_id=a.actor_id,
                actor_name=actor_name,
                action=a.action,
                entity_type=a.entity_type,
                entity_id=a.entity_id,
                details=a.details,
                ip_address=a.ip_address,
                created_at=a.created_at,
            )
            for a, actor_name in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)) if total else 1,
    )


def list_admin_reviews(db: Session) -> list[AdminReviewRow]:
    return [
        AdminReviewRow(
            id=rev.id,
            order_id=rev.order_id,
            order_number=order_number,
            customer_name=customer_name,
            rating=rev.rating,
            comment=rev.comment,
            is_published=rev.is_published,
            created_at=rev.created_at,
        )
        for rev, order_number, customer_name in repo.list_reviews(db)
    ]


def list_admin_tickets(db: Session) -> list[AdminTicketRow]:
    return [
        AdminTicketRow(
            id=t.id,
            ticket_number=t.ticket_number,
            customer_name=customer_name,
            order_number=order_number,
            subject=t.subject,
            category=t.category,
            priority=t.priority,
            status=t.status,
            messages_count=msg_cnt,
            created_at=t.created_at,
        )
        for t, customer_name, order_number, msg_cnt in repo.list_support_tickets(db)
    ]


def list_admin_settings(db: Session) -> list[AdminSettingRow]:
    return [
        AdminSettingRow(
            key=s.key,
            value=s.value,
            is_public=s.is_public,
            updated_at=s.updated_at,
        )
        for s in repo.list_application_settings(db)
    ]
