"""Business logic for Indian addresses, slot capacity, idempotent bookings, cancellations, and dashboard."""

from __future__ import annotations

import math
import secrets
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.exceptions import (
    BadRequestError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.models import (
    Booking,
    BookingItem,
    CouponUsage,
    Notification,
    Order,
    OrderStatusHistory,
    Payment,
    PickupSlot,
    User,
    UserAddress,
)
from app.models.enums import (
    BookingStatus,
    OrderPaymentStatus,
    OrderStatus,
    PaymentMethod,
    PaymentRecordStatus,
    RoleCode,
)
from app.repositories import auth_repository as audit_repo
from app.repositories import booking_repository as repo
from app.repositories import catalog_repository as catalog_repo
from app.schemas.booking import (
    AddressCreate,
    AddressOut,
    AddressUpdate,
    BookingCancelRequest,
    BookingCreateRequest,
    BookingDetailOut,
    BookingItemOut,
    BookingOrderSummary,
    BookingSummaryOut,
    CustomerDashboardOut,
    PaginatedBookingsOut,
    PickupSlotOut,
    UpcomingPickupOut,
)
from app.schemas.catalog import PriceCalculationRequest
from app.services import catalog_service, email_service

CANCELLABLE_BY_CUSTOMER = {OrderStatus.BOOKING_CONFIRMED, OrderStatus.PICKUP_ASSIGNED}


def _utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _format_time_12h(t: time) -> str:
    return t.strftime("%I:%M %p").lstrip("0")


def _slot_window_label(slot: PickupSlot) -> str:
    return f"{_format_time_12h(slot.start_time)} – {_format_time_12h(slot.end_time)}"


def serialize_slot(slot: PickupSlot) -> PickupSlotOut:
    available = max(0, slot.capacity - slot.booked_count)
    return PickupSlotOut(
        id=slot.id,
        slot_date=slot.slot_date,
        start_time=slot.start_time,
        end_time=slot.end_time,
        label=_slot_window_label(slot),
        capacity=slot.capacity,
        booked_count=slot.booked_count,
        available=available,
        is_full=available == 0,
    )


def _generate_ref(prefix: str) -> str:
    day = datetime.now(UTC).strftime("%y%m%d")
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    suffix = "".join(secrets.choice(alphabet) for _ in range(6))
    return f"{prefix}-{day}-{suffix}"


def _format_qty(qty: Decimal) -> str:
    text = format(qty.normalize(), "f")
    return text.rstrip("0").rstrip(".") if "." in text else text


def _serialize_booking_detail(booking: Booking, slot: PickupSlot) -> BookingDetailOut:
    order = booking.order
    can_cancel = bool(order and order.status in CANCELLABLE_BY_CUSTOMER)
    return BookingDetailOut(
        id=booking.id,
        booking_number=booking.booking_number,
        customer_id=booking.customer_id,
        address_snapshot=booking.address_snapshot,
        pickup_slot=serialize_slot(slot),
        delivery_type=booking.delivery_type,
        special_instructions=booking.special_instructions,
        subtotal=booking.subtotal,
        express_surcharge=booking.express_surcharge,
        delivery_charge=booking.delivery_charge,
        discount_amount=booking.discount_amount,
        tax_rate=booking.tax_rate,
        tax_amount=booking.tax_amount,
        total_amount=booking.total_amount,
        payment_method=booking.payment_method,
        status=booking.status,
        can_cancel=can_cancel,
        cancelled_at=booking.cancelled_at,
        cancellation_reason=booking.cancellation_reason,
        estimated_delivery_at=booking.estimated_delivery_at,
        created_at=booking.created_at,
        items=[
            BookingItemOut(
                id=item.id,
                service_id=item.service_id,
                service_price_id=item.service_price_id,
                service_name=item.service_name,
                item_name=item.item_name,
                unit=item.unit,
                unit_price=item.unit_price,
                quantity=_format_qty(item.quantity),
                line_total=item.line_total,
            )
            for item in booking.items
        ],
        order=(
            BookingOrderSummary(
                id=order.id,
                order_number=order.order_number,
                status=order.status,
                payment_status=order.payment_status,
                estimated_delivery_at=order.estimated_delivery_at,
            )
            if order
            else None
        ),
    )


def _serialize_booking_summary(booking: Booking, slot: PickupSlot | None) -> BookingSummaryOut:
    order = booking.order
    return BookingSummaryOut(
        id=booking.id,
        booking_number=booking.booking_number,
        delivery_type=booking.delivery_type,
        payment_method=booking.payment_method,
        status=booking.status,
        total_amount=booking.total_amount,
        item_count=len(booking.items),
        pickup_date=slot.slot_date if slot else booking.created_at.date(),
        pickup_window=_slot_window_label(slot) if slot else "Scheduled",
        order_id=order.id if order else None,
        order_number=order.order_number if order else None,
        order_status=order.status if order else None,
        payment_status=order.payment_status if order else None,
        can_cancel=bool(order and order.status in CANCELLABLE_BY_CUSTOMER),
        estimated_delivery_at=booking.estimated_delivery_at,
        created_at=booking.created_at,
    )


# ---------------------------------------------------------------------------
# Address CRUD
# ---------------------------------------------------------------------------
def list_addresses(db: Session, user: User) -> list[AddressOut]:
    rows = repo.list_user_addresses(db, user.id)
    serviceable = repo.get_active_serviceable_pincodes(db, {a.pincode for a in rows})
    return [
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
            is_serviceable=a.pincode in serviceable,
            created_at=a.created_at,
        )
        for a in rows
    ]


def create_address(db: Session, user: User, payload: AddressCreate) -> AddressOut:
    existing = repo.list_user_addresses(db, user.id)
    make_default = payload.is_default or len(existing) == 0
    if make_default:
        repo.clear_default_addresses(db, user.id)

    addr = UserAddress(
        user_id=user.id,
        label=payload.label,
        contact_name=payload.contact_name.strip(),
        contact_phone=payload.contact_phone,
        line1=payload.line1.strip(),
        line2=payload.line2.strip() if payload.line2 else None,
        landmark=payload.landmark.strip() if payload.landmark else None,
        city=payload.city.strip(),
        state=payload.state.strip(),
        pincode=payload.pincode,
        is_default=make_default,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    is_serviceable = catalog_repo.get_active_service_area(db, addr.pincode) is not None
    return AddressOut(
        id=addr.id,
        label=addr.label,
        contact_name=addr.contact_name,
        contact_phone=addr.contact_phone,
        line1=addr.line1,
        line2=addr.line2,
        landmark=addr.landmark,
        city=addr.city,
        state=addr.state,
        pincode=addr.pincode,
        is_default=addr.is_default,
        is_serviceable=is_serviceable,
        created_at=addr.created_at,
    )


def update_address(db: Session, user: User, address_id: int, payload: AddressUpdate) -> AddressOut:
    addr = repo.get_user_address(db, user.id, address_id)
    if addr is None:
        raise NotFoundError("Address not found", code="ADDRESS_NOT_FOUND")

    updates = payload.model_dump(exclude_unset=True)
    if updates.get("is_default") is True:
        repo.clear_default_addresses(db, user.id)

    for field, val in updates.items():
        setattr(addr, field, val.strip() if isinstance(val, str) and field not in ("pincode", "contact_phone") else val)

    db.commit()
    db.refresh(addr)
    is_serviceable = catalog_repo.get_active_service_area(db, addr.pincode) is not None
    return AddressOut(
        id=addr.id,
        label=addr.label,
        contact_name=addr.contact_name,
        contact_phone=addr.contact_phone,
        line1=addr.line1,
        line2=addr.line2,
        landmark=addr.landmark,
        city=addr.city,
        state=addr.state,
        pincode=addr.pincode,
        is_default=addr.is_default,
        is_serviceable=is_serviceable,
        created_at=addr.created_at,
    )


def set_default_address(db: Session, user: User, address_id: int) -> AddressOut:
    addr = repo.get_user_address(db, user.id, address_id)
    if addr is None:
        raise NotFoundError("Address not found", code="ADDRESS_NOT_FOUND")
    repo.clear_default_addresses(db, user.id)
    addr.is_default = True
    db.commit()
    db.refresh(addr)
    is_serviceable = catalog_repo.get_active_service_area(db, addr.pincode) is not None
    return AddressOut(
        id=addr.id,
        label=addr.label,
        contact_name=addr.contact_name,
        contact_phone=addr.contact_phone,
        line1=addr.line1,
        line2=addr.line2,
        landmark=addr.landmark,
        city=addr.city,
        state=addr.state,
        pincode=addr.pincode,
        is_default=addr.is_default,
        is_serviceable=is_serviceable,
        created_at=addr.created_at,
    )


def delete_address(db: Session, user: User, address_id: int) -> None:
    addr = repo.get_user_address(db, user.id, address_id)
    if addr is None:
        raise NotFoundError("Address not found", code="ADDRESS_NOT_FOUND")
    was_default = addr.is_default
    addr.is_default = False
    addr.deleted_at = _utcnow_naive()
    db.flush()
    if was_default:
        remaining = repo.list_user_addresses(db, user.id)
        if remaining:
            remaining[0].is_default = True
    db.commit()


# ---------------------------------------------------------------------------
# Pickup Slots
# ---------------------------------------------------------------------------
def list_available_slots(
    db: Session,
    *,
    slot_date: date | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[PickupSlotOut]:
    today = date.today()
    if slot_date is not None:
        start_d = max(today, slot_date)
        end_d = slot_date
        if end_d < today:
            return []
    else:
        start_d = max(today, from_date or today)
        end_d = to_date or (start_d + timedelta(days=7))
        if end_d < start_d:
            raise BadRequestError("End date cannot be before start date", code="INVALID_DATE_RANGE")
        if (end_d - start_d).days > 31:
            end_d = start_d + timedelta(days=31)

    slots = repo.list_pickup_slots(db, from_date=start_d, to_date=end_d)
    return [serialize_slot(s) for s in slots]


# ---------------------------------------------------------------------------
# Transactional, Idempotent Booking Creation
# ---------------------------------------------------------------------------
def create_booking(
    db: Session,
    customer: User,
    payload: BookingCreateRequest,
    *,
    idempotency_key: str,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[BookingDetailOut, bool]:
    """Create a booking + order transactionally. Returns ``(detail, created_new)``."""
    clean_key = idempotency_key.strip()
    if not clean_key or len(clean_key) > 64:
        raise BadRequestError(
            "Idempotency-Key header is required (1–64 characters)", code="MISSING_IDEMPOTENCY_KEY"
        )

    # 1. Idempotency check: return existing booking cleanly on retry
    existing = repo.get_booking_by_idempotency(db, customer.id, clean_key)
    if existing is not None:
        slot = db.get(PickupSlot, existing.pickup_slot_id)
        assert slot is not None
        return _serialize_booking_detail(existing, slot), False

    # 2. Validate customer owns address & pincode is serviceable
    address = repo.get_user_address(db, customer.id, payload.address_id)
    if address is None:
        raise NotFoundError("Selected pickup address not found", code="ADDRESS_NOT_FOUND")
    service_area = catalog_repo.get_active_service_area(db, address.pincode)
    if service_area is None:
        raise BadRequestError(
            f"Doorstep pickup is not yet available for pincode {address.pincode}",
            code="PINCODE_NOT_SERVICEABLE",
        )

    # 3. Lock pickup slot row & enforce capacity
    slot = repo.get_pickup_slot_for_update(db, payload.pickup_slot_id)
    if slot is None or not slot.is_active:
        raise NotFoundError("Selected pickup slot is unavailable", code="SLOT_NOT_FOUND")
    if slot.slot_date < date.today():
        raise BadRequestError("Cannot book a pickup slot in the past", code="SLOT_IN_PAST")
    if slot.booked_count >= slot.capacity:
        raise ConflictError("This pickup slot is now full. Please select another time window.", code="SLOT_FULL")

    # 4. Authoritative server-side pricing calculation (strict coupon mode)
    quote = catalog_service.calculate_pricing(
        db,
        PriceCalculationRequest(
            items=payload.items,
            delivery_type=payload.delivery_type,
            coupon_code=payload.coupon_code,
            pincode=address.pincode,
        ),
        current_user=customer,
        strict_coupon=True,
    )
    if not quote.min_order_ok:
        raise BadRequestError(
            f"Minimum subtotal of ₹{quote.min_order_required:.2f} is required for the selected service(s)",
            code="MIN_ORDER_NOT_MET",
        )

    # 5. Lock coupon row if applied & re-verify limits inside transaction
    coupon_row = None
    if quote.coupon is not None:
        coupon_row = repo.get_coupon_for_update(db, quote.coupon.code)
        if coupon_row is None or not coupon_row.is_active:
            raise BadRequestError("Coupon is no longer available", code="INVALID_COUPON")
        if coupon_row.usage_limit is not None and coupon_row.used_count >= coupon_row.usage_limit:
            raise ConflictError("Coupon usage limit has been reached", code="COUPON_EXHAUSTED")
        if catalog_repo.count_coupon_usages_for_user(db, coupon_row.id, customer.id) >= coupon_row.per_user_limit:
            raise ConflictError("You have already reached the usage limit for this coupon", code="COUPON_USER_LIMIT")

    # 6. Compute estimated delivery datetime from pickup slot end
    pickup_end_dt = datetime.combine(slot.slot_date, slot.end_time)
    estimated_delivery_at = pickup_end_dt + timedelta(hours=quote.estimated_turnaround_hours)

    address_snapshot = {
        "label": address.label,
        "contact_name": address.contact_name,
        "contact_phone": address.contact_phone,
        "line1": address.line1,
        "line2": address.line2,
        "landmark": address.landmark,
        "city": address.city,
        "state": address.state,
        "pincode": address.pincode,
    }

    booking = Booking(
        booking_number=_generate_ref("LW"),
        customer_id=customer.id,
        address_id=address.id,
        address_snapshot=address_snapshot,
        pickup_slot_id=slot.id,
        delivery_type=payload.delivery_type,
        special_instructions=payload.special_instructions.strip() if payload.special_instructions else None,
        coupon_id=coupon_row.id if coupon_row else None,
        subtotal=quote.subtotal,
        express_surcharge=quote.express_surcharge,
        delivery_charge=quote.delivery_charge,
        discount_amount=quote.discount,
        tax_rate=quote.tax_rate,
        tax_amount=quote.tax_amount,
        total_amount=quote.total,
        payment_method=payload.payment_method,
        status=BookingStatus.CONFIRMED,
        idempotency_key=clean_key,
        estimated_delivery_at=estimated_delivery_at,
    )
    db.add(booking)
    db.flush()

    for line in quote.lines:
        db.add(
            BookingItem(
                booking_id=booking.id,
                service_id=line.service_id,
                service_price_id=line.service_price_id,
                service_name=line.service_name,
                item_name=line.item_name,
                unit=line.unit,
                unit_price=line.unit_price,
                quantity=Decimal(line.quantity),
                line_total=line.line_total,
            )
        )

    # Reserve pickup slot atomically
    slot.booked_count += 1

    # Record coupon usage atomically
    if coupon_row is not None and quote.discount > Decimal("0.00"):
        coupon_row.used_count += 1
        db.add(
            CouponUsage(
                coupon_id=coupon_row.id,
                user_id=customer.id,
                booking_id=booking.id,
                discount_amount=quote.discount,
            )
        )

    # Create linked Order + initial status history
    order = Order(
        order_number=_generate_ref("ORD"),
        booking_id=booking.id,
        customer_id=customer.id,
        status=OrderStatus.BOOKING_CONFIRMED,
        payment_status=OrderPaymentStatus.PENDING,
        estimated_delivery_at=estimated_delivery_at,
    )
    db.add(order)
    db.flush()

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            from_status=None,
            to_status=OrderStatus.BOOKING_CONFIRMED,
            changed_by_id=customer.id,
            note="Booking confirmed by customer",
            is_internal=False,
        )
    )

    if payload.payment_method == PaymentMethod.COD:
        db.add(
            Payment(
                order_id=order.id,
                customer_id=customer.id,
                method=PaymentMethod.COD,
                gateway=None,
                amount=quote.total,
                currency="INR",
                status=PaymentRecordStatus.CREATED,
            )
        )

    db.add(
        Notification(
            user_id=customer.id,
            type="booking_created",
            title=f"Booking {booking.booking_number} Confirmed",
            message=(
                f"Pickup scheduled for {slot.slot_date.strftime('%d %b %Y')} "
                f"({_slot_window_label(slot)}). Total: ₹{quote.total:.2f}."
            ),
            link=f"/bookings/{booking.id}",
        )
    )

    audit_repo.write_audit_log(
        db,
        action="booking.created",
        entity_type="booking",
        entity_id=str(booking.id),
        actor_id=customer.id,
        details={
            "booking_number": booking.booking_number,
            "order_number": order.order_number,
            "total_amount": f"{quote.total:.2f}",
            "payment_method": str(payload.payment_method),
        },
        ip_address=ip_address,
        user_agent=user_agent,
    )

    db.commit()
    email_service.send_booking_confirmation_email(
        to_email=customer.email,
        full_name=customer.full_name,
        booking_number=booking.booking_number,
        order_number=order.order_number,
        pickup_window=f"{slot.slot_date.strftime('%d %b %Y')} ({_slot_window_label(slot)})",
        total_inr=f"{quote.total:.2f}",
    )
    loaded = repo.get_booking_by_id(db, booking.id)
    assert loaded is not None
    return _serialize_booking_detail(loaded, slot), True


def list_my_bookings(
    db: Session,
    customer: User,
    *,
    status_filter: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedBookingsOut:
    rows, total = repo.list_customer_bookings(
        db, customer.id, status_filter=status_filter, page=page, page_size=page_size
    )
    slots = repo.get_slots_by_ids(db, {b.pickup_slot_id for b in rows})
    return PaginatedBookingsOut(
        items=[_serialize_booking_summary(b, slots.get(b.pickup_slot_id)) for b in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


def get_booking_detail(db: Session, viewer: User, booking_id: int) -> BookingDetailOut:
    booking = repo.get_booking_by_id(db, booking_id)
    if booking is None:
        raise NotFoundError("Booking not found", code="BOOKING_NOT_FOUND")
    if booking.customer_id != viewer.id and viewer.role.code not in (
        RoleCode.ADMIN,
        RoleCode.SUPER_ADMIN,
    ):
        raise ForbiddenError("You do not have access to this booking")
    slot = db.get(PickupSlot, booking.pickup_slot_id)
    assert slot is not None
    return _serialize_booking_detail(booking, slot)


def cancel_booking(
    db: Session,
    customer: User,
    booking_id: int,
    payload: BookingCancelRequest,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> BookingDetailOut:
    """Cancel a customer's booking if still before pickup (BR-7)."""
    booking = repo.get_booking_by_id(db, booking_id)
    if booking is None:
        raise NotFoundError("Booking not found", code="BOOKING_NOT_FOUND")
    if booking.customer_id != customer.id:
        raise ForbiddenError("You can only cancel your own bookings")

    order = booking.order
    if booking.status == BookingStatus.CANCELLED or (order and order.status == OrderStatus.CANCELLED):
        raise ConflictError("Booking is already cancelled", code="ALREADY_CANCELLED")
    if order and order.status not in CANCELLABLE_BY_CUSTOMER:
        raise BadRequestError(
            "Bookings can only be cancelled before garments are picked up. Contact support for help.",
            code="CANNOT_CANCEL_AFTER_PICKUP",
        )

    now = _utcnow_naive()
    reason = payload.reason.strip() if payload.reason and payload.reason.strip() else "Cancelled by customer"

    booking.status = BookingStatus.CANCELLED
    booking.cancelled_at = now
    booking.cancellation_reason = reason

    if order is not None:
        prev_status = order.status
        order.status = OrderStatus.CANCELLED
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=prev_status,
                to_status=OrderStatus.CANCELLED,
                changed_by_id=customer.id,
                note=reason,
                is_internal=False,
            )
        )

    # Release pickup slot capacity transactionally
    slot = repo.get_pickup_slot_for_update(db, booking.pickup_slot_id)
    if slot is not None and slot.booked_count > 0:
        slot.booked_count -= 1

    # Reverse coupon usage if a coupon was applied
    usage = repo.get_coupon_usage_by_booking(db, booking.id)
    if usage is not None:
        if booking.coupon_id is not None:
            from app.models import Coupon

            coupon = db.get(Coupon, booking.coupon_id)
            if coupon is not None and coupon.used_count > 0:
                coupon.used_count -= 1
        db.delete(usage)

    db.add(
        Notification(
            user_id=customer.id,
            type="booking_cancelled",
            title=f"Booking {booking.booking_number} Cancelled",
            message=f"Your booking was cancelled ({reason}).",
            link=f"/bookings/{booking.id}",
        )
    )

    audit_repo.write_audit_log(
        db,
        action="booking.cancelled",
        entity_type="booking",
        entity_id=str(booking.id),
        actor_id=customer.id,
        details={"booking_number": booking.booking_number, "reason": reason},
        ip_address=ip_address,
        user_agent=user_agent,
    )

    db.commit()
    if order is not None:
        email_service.send_order_status_email(
            to_email=customer.email,
            full_name=customer.full_name,
            order_number=order.order_number,
            status_label="Cancelled",
            note=reason,
        )
    loaded = repo.get_booking_by_id(db, booking.id)
    assert loaded is not None and slot is not None
    return _serialize_booking_detail(loaded, slot)


def get_customer_dashboard(db: Session, customer: User) -> CustomerDashboardOut:
    stats = repo.get_customer_dashboard_stats(db, customer.id)
    recent: list[Booking] = stats["recent"]
    slots = repo.get_slots_by_ids(db, {b.pickup_slot_id for b in recent})

    upcoming_pickup = None
    if stats["upcoming_row"] is not None:
        up_booking, up_order, up_slot = stats["upcoming_row"]
        upcoming_pickup = UpcomingPickupOut(
            booking_id=up_booking.id,
            booking_number=up_booking.booking_number,
            order_id=up_order.id,
            order_number=up_order.order_number,
            order_status=up_order.status,
            pickup_date=up_slot.slot_date,
            pickup_window=_slot_window_label(up_slot),
            city=up_booking.address_snapshot.get("city", ""),
            pincode=up_booking.address_snapshot.get("pincode", ""),
            total_amount=up_booking.total_amount,
        )

    return CustomerDashboardOut(
        total_bookings=stats["total_bookings"],
        active_orders=stats["active_orders"],
        completed_orders=stats["completed_orders"],
        cancelled_orders=stats["cancelled_orders"],
        pending_payments_count=stats["pending_payments_count"],
        pending_payments_amount=stats["pending_payments_amount"],
        upcoming_pickup=upcoming_pickup,
        recent_bookings=[_serialize_booking_summary(b, slots.get(b.pickup_slot_id)) for b in recent],
    )
