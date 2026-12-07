"""Authoritative 13-status order state machine, staff assignments, operator queues, tracking & invoices."""

from __future__ import annotations

import html
import math
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.models import (
    Notification,
    Order,
    OrderAssignment,
    OrderStatusHistory,
    Payment,
    PickupSlot,
    User,
)
from app.models.enums import (
    AssignmentStatus,
    AssignmentType,
    BookingStatus,
    OrderPaymentStatus,
    OrderStatus,
    PaymentMethod,
    PaymentRecordStatus,
    RoleCode,
)
from app.repositories import auth_repository as auth_repo
from app.repositories import booking_repository as booking_repo
from app.repositories import catalog_repository as catalog_repo
from app.repositories import order_repository as repo
from app.schemas.booking import BookingItemOut
from app.schemas.order import (
    AdminOrderDetailOut,
    AdminOrderSummaryOut,
    AssignStaffRequest,
    InspectionNotesRequest,
    InvoiceOut,
    OperatorDashboardOut,
    OperatorOrderOut,
    OrderAssignmentOut,
    OrderHistoryItemOut,
    OrderStatusUpdateRequest,
    OrderTrackingOut,
    PaginatedAdminOrdersOut,
    StaffDashboardOut,
    StaffOptionOut,
    StaffTaskOut,
)
from app.services import booking_service, email_service

# ---------------------------------------------------------------------------
# Authoritative State Machine Graph (SYSTEM_ARCHITECTURE.md §6)
# ---------------------------------------------------------------------------
ALLOWED_TRANSITIONS: dict[str, tuple[str, ...]] = {
    OrderStatus.BOOKING_CONFIRMED: (OrderStatus.PICKUP_ASSIGNED, OrderStatus.CANCELLED),
    OrderStatus.PICKUP_ASSIGNED: (OrderStatus.PICKED_UP, OrderStatus.CANCELLED),
    OrderStatus.PICKED_UP: (OrderStatus.RECEIVED_AT_FACILITY, OrderStatus.CANCELLED),
    OrderStatus.RECEIVED_AT_FACILITY: (OrderStatus.INSPECTION_IN_PROGRESS, OrderStatus.CANCELLED),
    OrderStatus.INSPECTION_IN_PROGRESS: (OrderStatus.WASHING, OrderStatus.IRONING, OrderStatus.CANCELLED),
    OrderStatus.WASHING: (OrderStatus.DRYING,),
    OrderStatus.DRYING: (OrderStatus.IRONING, OrderStatus.QUALITY_CHECK),
    OrderStatus.IRONING: (OrderStatus.QUALITY_CHECK,),
    OrderStatus.QUALITY_CHECK: (OrderStatus.READY_FOR_DELIVERY, OrderStatus.WASHING),
    OrderStatus.READY_FOR_DELIVERY: (OrderStatus.OUT_FOR_DELIVERY,),
    OrderStatus.OUT_FOR_DELIVERY: (OrderStatus.DELIVERED, OrderStatus.READY_FOR_DELIVERY),
    OrderStatus.DELIVERED: (),
    OrderStatus.CANCELLED: (),
}

STAFF_TRANSITIONS: dict[str, tuple[str, ...]] = {
    OrderStatus.PICKUP_ASSIGNED: (OrderStatus.PICKED_UP,),
    OrderStatus.PICKED_UP: (OrderStatus.RECEIVED_AT_FACILITY,),
    OrderStatus.READY_FOR_DELIVERY: (OrderStatus.OUT_FOR_DELIVERY,),
    OrderStatus.OUT_FOR_DELIVERY: (OrderStatus.DELIVERED, OrderStatus.READY_FOR_DELIVERY),
}

OPERATOR_TRANSITIONS: dict[str, tuple[str, ...]] = {
    OrderStatus.RECEIVED_AT_FACILITY: (OrderStatus.INSPECTION_IN_PROGRESS,),
    OrderStatus.INSPECTION_IN_PROGRESS: (OrderStatus.WASHING, OrderStatus.IRONING),
    OrderStatus.WASHING: (OrderStatus.DRYING,),
    OrderStatus.DRYING: (OrderStatus.IRONING, OrderStatus.QUALITY_CHECK),
    OrderStatus.IRONING: (OrderStatus.QUALITY_CHECK,),
    OrderStatus.QUALITY_CHECK: (OrderStatus.READY_FOR_DELIVERY, OrderStatus.WASHING),
}

STATUS_LABELS: dict[str, str] = {
    OrderStatus.BOOKING_CONFIRMED: "Booking Confirmed",
    OrderStatus.PICKUP_ASSIGNED: "Pickup Assigned",
    OrderStatus.PICKED_UP: "Picked Up",
    OrderStatus.RECEIVED_AT_FACILITY: "Received at Facility",
    OrderStatus.INSPECTION_IN_PROGRESS: "Inspection in Progress",
    OrderStatus.WASHING: "Washing / Dry Cleaning",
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


def _format_qty(qty: Decimal) -> str:
    text = format(qty.normalize(), "f")
    return text.rstrip("0").rstrip(".") if "." in text else text


def _serialize_items(order: Order) -> list[BookingItemOut]:
    return [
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
        for item in order.booking.items
    ]


def _serialize_history(
    db: Session, entries: list[OrderStatusHistory], *, include_internal: bool
) -> list[OrderHistoryItemOut]:
    filtered = [e for e in entries if include_internal or not e.is_internal]
    actor_ids = {e.changed_by_id for e in filtered if e.changed_by_id is not None}
    users = repo.get_users_by_ids(db, actor_ids)
    return [
        OrderHistoryItemOut(
            id=e.id,
            from_status=e.from_status,
            to_status=e.to_status,
            changed_by_name=users[e.changed_by_id].full_name if e.changed_by_id in users else "System",
            note=e.note,
            is_internal=e.is_internal,
            created_at=e.created_at,
        )
        for e in filtered
    ]


def _serialize_assignments(db: Session, rows: list[OrderAssignment]) -> list[OrderAssignmentOut]:
    staff_ids = {a.staff_id for a in rows}
    users = repo.get_users_by_ids(db, staff_ids)
    return [
        OrderAssignmentOut(
            id=a.id,
            order_id=a.order_id,
            staff_id=a.staff_id,
            staff_name=users[a.staff_id].full_name if a.staff_id in users else f"Staff #{a.staff_id}",
            staff_phone=users[a.staff_id].phone if a.staff_id in users else "",
            staff_role=users[a.staff_id].role.code if a.staff_id in users else "",
            assignment_type=a.assignment_type,
            status=a.status,
            accepted_at=a.accepted_at,
            completed_at=a.completed_at,
            notes=a.notes,
            created_at=a.created_at,
        )
        for a in rows
    ]


def _apply_status_transition(
    db: Session,
    order: Order,
    *,
    to_status: str,
    actor: User,
    allowed_map: dict[str, tuple[str, ...]],
    note: str | None = None,
    is_internal: bool = False,
    ip_address: str | None = None,
) -> None:
    current = order.status
    valid_targets = allowed_map.get(current, ())
    if to_status not in valid_targets:
        raise BadRequestError(
            f"Cannot transition order from '{current}' to '{to_status}'",
            code="INVALID_STATUS_TRANSITION",
        )

    now = _utcnow_naive()
    order.status = to_status

    if to_status == OrderStatus.PICKED_UP and order.picked_up_at is None:
        order.picked_up_at = now
    elif to_status == OrderStatus.RECEIVED_AT_FACILITY:
        pickup_asgn = repo.get_active_assignment(db, order.id, AssignmentType.PICKUP)
        if pickup_asgn is not None:
            pickup_asgn.status = AssignmentStatus.COMPLETED
            pickup_asgn.completed_at = now
    elif to_status == OrderStatus.READY_FOR_DELIVERY:
        proc_asgn = repo.get_active_assignment(db, order.id, AssignmentType.PROCESSING)
        if proc_asgn is not None:
            proc_asgn.status = AssignmentStatus.COMPLETED
            proc_asgn.completed_at = now
    elif to_status == OrderStatus.DELIVERED:
        order.delivered_at = now
        order.booking.status = BookingStatus.COMPLETED
        del_asgn = repo.get_active_assignment(db, order.id, AssignmentType.DELIVERY)
        if del_asgn is not None:
            del_asgn.status = AssignmentStatus.COMPLETED
            del_asgn.completed_at = now
    elif to_status == OrderStatus.CANCELLED:
        order.booking.status = BookingStatus.CANCELLED
        order.booking.cancelled_at = now
        order.booking.cancellation_reason = note or f"Cancelled by {actor.role.code}"
        slot = booking_repo.get_pickup_slot_for_update(db, order.booking.pickup_slot_id)
        if slot is not None and slot.booked_count > 0 and current in (
            OrderStatus.BOOKING_CONFIRMED,
            OrderStatus.PICKUP_ASSIGNED,
        ):
            slot.booked_count -= 1

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            from_status=current,
            to_status=to_status,
            changed_by_id=actor.id,
            note=note.strip() if note and note.strip() else None,
            is_internal=is_internal,
        )
    )

    if not is_internal:
        label = STATUS_LABELS.get(to_status, to_status.replace("_", " ").title())
        db.add(
            Notification(
                user_id=order.customer_id,
                type="order_status",
                title=f"Order {order.order_number}: {label}",
                message=note.strip() if note and note.strip() else f"Your order is now {label}.",
                link=f"/orders/{order.id}/track",
            )
        )
        if to_status in (
            OrderStatus.PICKED_UP,
            OrderStatus.READY_FOR_DELIVERY,
            OrderStatus.OUT_FOR_DELIVERY,
            OrderStatus.DELIVERED,
            OrderStatus.CANCELLED,
        ):
            cust = db.get(User, order.customer_id)
            if cust is not None:
                email_service.send_order_status_email(
                    to_email=cust.email,
                    full_name=cust.full_name,
                    order_number=order.order_number,
                    status_label=label,
                    note=note.strip() if note and note.strip() else None,
                )

    auth_repo.write_audit_log(
        db,
        action="order.status_changed",
        entity_type="order",
        entity_id=str(order.id),
        actor_id=actor.id,
        details={"from_status": current, "to_status": to_status, "is_internal": is_internal},
        ip_address=ip_address,
    )


# ---------------------------------------------------------------------------
# Customer Tracking & GST Invoice
# ---------------------------------------------------------------------------
def get_order_tracking(db: Session, viewer: User, order_id: int) -> OrderTrackingOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.customer_id != viewer.id and viewer.role.code not in (
        RoleCode.ADMIN,
        RoleCode.SUPER_ADMIN,
    ):
        raise ForbiddenError("You do not have access to track this order")

    slot = db.get(PickupSlot, order.booking.pickup_slot_id)
    assert slot is not None

    # Show first name / full name of currently assigned rider for active pickup/delivery
    rider_name = None
    active_field = [
        a
        for a in order.assignments
        if a.assignment_type in (AssignmentType.PICKUP, AssignmentType.DELIVERY)
        and a.status in (AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)
    ]
    if active_field:
        riders = repo.get_users_by_ids(db, {active_field[-1].staff_id})
        rider = riders.get(active_field[-1].staff_id)
        if rider:
            rider_name = rider.full_name

    return OrderTrackingOut(
        order_id=order.id,
        order_number=order.order_number,
        booking_id=order.booking.id,
        booking_number=order.booking.booking_number,
        status=order.status,
        payment_status=order.payment_status,
        payment_method=order.booking.payment_method,
        delivery_type=order.booking.delivery_type,
        pickup_slot=booking_service.serialize_slot(slot),
        address_snapshot=order.booking.address_snapshot,
        special_instructions=order.booking.special_instructions,
        estimated_delivery_at=order.estimated_delivery_at,
        picked_up_at=order.picked_up_at,
        delivered_at=order.delivered_at,
        subtotal=order.booking.subtotal,
        express_surcharge=order.booking.express_surcharge,
        delivery_charge=order.booking.delivery_charge,
        discount_amount=order.booking.discount_amount,
        tax_rate=order.booking.tax_rate,
        tax_amount=order.booking.tax_amount,
        total_amount=order.booking.total_amount,
        assigned_rider_name=rider_name,
        items=_serialize_items(order),
        timeline=_serialize_history(db, order.status_history, include_internal=False),
    )


def get_order_invoice(db: Session, viewer: User, order_id: int) -> InvoiceOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.customer_id != viewer.id and viewer.role.code not in (
        RoleCode.ADMIN,
        RoleCode.SUPER_ADMIN,
    ):
        raise ForbiddenError("You do not have access to this invoice")

    customer = auth_repo.get_user_by_id(db, order.customer_id)
    assert customer is not None
    settings_map = catalog_repo.get_settings_map(
        db, ["business.name", "business.address", "business.phone", "business.email"]
    )
    return InvoiceOut(
        invoice_number=f"INV-{order.order_number.replace('ORD-', '')}",
        issued_at=order.created_at,
        business_name=str(settings_map.get("business.name", "Loundry Wale")),
        business_address=str(settings_map.get("business.address", "HSR Layout, Bengaluru")),
        business_phone=str(settings_map.get("business.phone", "+91 98765 43210")),
        business_email=str(settings_map.get("business.email", "care@loundrywale.in")),
        order_number=order.order_number,
        booking_number=order.booking.booking_number,
        customer_name=customer.full_name,
        customer_email=customer.email,
        customer_phone=customer.phone,
        address_snapshot=order.booking.address_snapshot,
        payment_method=order.booking.payment_method,
        payment_status=order.payment_status,
        delivery_type=order.booking.delivery_type,
        items=_serialize_items(order),
        subtotal=order.booking.subtotal,
        express_surcharge=order.booking.express_surcharge,
        delivery_charge=order.booking.delivery_charge,
        discount_amount=order.booking.discount_amount,
        tax_rate=order.booking.tax_rate,
        tax_amount=order.booking.tax_amount,
        total_amount=order.booking.total_amount,
    )


def render_invoice_html(invoice: InvoiceOut) -> str:
    """Render a clean, XSS-escaped printable HTML invoice in INR."""
    esc = html.escape
    rows_html = "".join(
        f"<tr><td>{esc(i.service_name)} – {esc(i.item_name)}</td>"
        f"<td>{esc(i.quantity)} {esc(i.unit)}</td>"
        f"<td style='text-align:right'>₹{i.unit_price:.2f}</td>"
        f"<td style='text-align:right'>₹{i.line_total:.2f}</td></tr>"
        for i in invoice.items
    )
    addr = invoice.address_snapshot
    addr_text = f"{addr.get('line1', '')}, {addr.get('city', '')}, {addr.get('state', '')} - {addr.get('pincode', '')}"
    return (
        "<!doctype html><html lang='en-IN'><head><meta charset='utf-8'/>"
        f"<title>Invoice {esc(invoice.invoice_number)}</title>"
        "<style>body{font-family:Inter,Arial,sans-serif;color:#172B3A;max-width:760px;margin:32px auto;padding:0 16px}"
        "h1{color:#123B56;margin:0}table{width:100%;border-collapse:collapse;margin-top:20px}"
        "th,td{border-bottom:1px solid #e2e8f0;padding:10px 6px;font-size:14px;text-align:left}"
        ".totals{margin-top:16px;text-align:right;font-size:14px}.grand{font-size:18px;font-weight:700;color:#123B56}</style>"
        f"</head><body><h1>{esc(invoice.business_name)}</h1>"
        f"<p>{esc(invoice.business_address)} · {esc(invoice.business_phone)} · {esc(invoice.business_email)}</p>"
        f"<hr/><h3>Tax Invoice {esc(invoice.invoice_number)}</h3>"
        f"<p><strong>Order:</strong> {esc(invoice.order_number)} | <strong>Booking:</strong> {esc(invoice.booking_number)} | "
        f"<strong>Payment:</strong> {esc(invoice.payment_method.upper())} ({esc(invoice.payment_status)})</p>"
        f"<p><strong>Billed To:</strong> {esc(invoice.customer_name)} ({esc(invoice.customer_phone)})<br/>{esc(addr_text)}</p>"
        "<table><thead><tr><th>Description</th><th>Qty</th><th style='text-align:right'>Rate</th><th style='text-align:right'>Amount</th></tr></thead>"
        f"<tbody>{rows_html}</tbody></table>"
        "<div class='totals'>"
        f"<p>Subtotal: ₹{invoice.subtotal:.2f}</p>"
        f"<p>Express Surcharge: ₹{invoice.express_surcharge:.2f}</p>"
        f"<p>Delivery Charge: ₹{invoice.delivery_charge:.2f}</p>"
        f"<p>Discount: -₹{invoice.discount_amount:.2f}</p>"
        f"<p>GST ({invoice.tax_rate:.2f}%): ₹{invoice.tax_amount:.2f}</p>"
        f"<p class='grand'>Total Payable: ₹{invoice.total_amount:.2f}</p>"
        "</div></body></html>"
    )


# ---------------------------------------------------------------------------
# Admin Order Management & Assignments
# ---------------------------------------------------------------------------
def list_admin_orders(
    db: Session,
    *,
    q: str | None = None,
    status_filter: str | None = None,
    payment_status: str | None = None,
    delivery_type: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedAdminOrdersOut:
    rows, total = repo.list_admin_orders(
        db,
        q=q,
        status_filter=status_filter,
        payment_status=payment_status,
        delivery_type=delivery_type,
        page=page,
        page_size=page_size,
    )
    customers = repo.get_users_by_ids(db, {o.customer_id for o in rows})
    slots = booking_repo.get_slots_by_ids(db, {o.booking.pickup_slot_id for o in rows})
    items = []
    for o in rows:
        cust = customers.get(o.customer_id)
        slot = slots.get(o.booking.pickup_slot_id)
        addr = o.booking.address_snapshot or {}
        items.append(
            AdminOrderSummaryOut(
                id=o.id,
                order_number=o.order_number,
                booking_id=o.booking.id,
                booking_number=o.booking.booking_number,
                customer_id=o.customer_id,
                customer_name=cust.full_name if cust else f"User #{o.customer_id}",
                customer_phone=cust.phone if cust else "",
                status=o.status,
                payment_status=o.payment_status,
                payment_method=o.booking.payment_method,
                delivery_type=o.booking.delivery_type,
                total_amount=o.booking.total_amount,
                pickup_date=slot.slot_date if slot else o.created_at.date(),
                pickup_window=booking_service._slot_window_label(slot) if slot else "Scheduled",
                city=str(addr.get("city", "")),
                pincode=str(addr.get("pincode", "")),
                estimated_delivery_at=o.estimated_delivery_at,
                created_at=o.created_at,
            )
        )
    return PaginatedAdminOrdersOut(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


def list_staff_options(db: Session) -> list[StaffOptionOut]:
    users = repo.list_active_staff_options(db)
    return [
        StaffOptionOut(
            id=u.id, full_name=u.full_name, email=u.email, phone=u.phone, role=u.role.code
        )
        for u in users
    ]


def get_admin_order_detail(db: Session, order_id: int) -> AdminOrderDetailOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    customer = auth_repo.get_user_by_id(db, order.customer_id)
    slot = db.get(PickupSlot, order.booking.pickup_slot_id)
    assert customer is not None and slot is not None

    return AdminOrderDetailOut(
        id=order.id,
        order_number=order.order_number,
        booking_id=order.booking.id,
        booking_number=order.booking.booking_number,
        customer_id=customer.id,
        customer_name=customer.full_name,
        customer_email=customer.email,
        customer_phone=customer.phone,
        status=order.status,
        payment_status=order.payment_status,
        payment_method=order.booking.payment_method,
        delivery_type=order.booking.delivery_type,
        inspection_notes=order.inspection_notes,
        special_instructions=order.booking.special_instructions,
        address_snapshot=order.booking.address_snapshot,
        pickup_slot=booking_service.serialize_slot(slot),
        subtotal=order.booking.subtotal,
        express_surcharge=order.booking.express_surcharge,
        delivery_charge=order.booking.delivery_charge,
        discount_amount=order.booking.discount_amount,
        tax_rate=order.booking.tax_rate,
        tax_amount=order.booking.tax_amount,
        total_amount=order.booking.total_amount,
        picked_up_at=order.picked_up_at,
        delivered_at=order.delivered_at,
        estimated_delivery_at=order.estimated_delivery_at,
        created_at=order.created_at,
        items=_serialize_items(order),
        assignments=_serialize_assignments(db, order.assignments),
        history=_serialize_history(db, order.status_history, include_internal=True),
        next_statuses=list(ALLOWED_TRANSITIONS.get(order.status, ())),
    )


def assign_staff_to_order(
    db: Session,
    order_id: int,
    payload: AssignStaffRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> AdminOrderDetailOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.status in (OrderStatus.DELIVERED, OrderStatus.CANCELLED):
        raise BadRequestError("Cannot assign staff to a completed or cancelled order", code="ORDER_CLOSED")

    staff_user = auth_repo.get_user_by_id(db, payload.staff_id)
    if staff_user is None or not staff_user.is_active:
        raise NotFoundError("Selected staff member is not active", code="STAFF_NOT_FOUND")

    expected_role = (
        RoleCode.LAUNDRY_OPERATOR
        if payload.assignment_type == AssignmentType.PROCESSING
        else RoleCode.DELIVERY_STAFF
    )
    if staff_user.role.code != expected_role:
        raise BadRequestError(
            f"{payload.assignment_type.value} assignment requires a user with role '{expected_role}'",
            code="ROLE_MISMATCH",
        )

    # Supersede any prior active assignment of the same type on this order
    prior = repo.get_active_assignment(db, order.id, payload.assignment_type)
    if prior is not None:
        prior.status = AssignmentStatus.CANCELLED

    asgn = OrderAssignment(
        order_id=order.id,
        staff_id=staff_user.id,
        assignment_type=payload.assignment_type,
        status=AssignmentStatus.ASSIGNED,
        assigned_by_id=actor.id,
        notes=payload.notes.strip() if payload.notes and payload.notes.strip() else None,
    )
    db.add(asgn)

    # Assigning pickup staff on a freshly confirmed booking advances status -> pickup_assigned
    if (
        payload.assignment_type == AssignmentType.PICKUP
        and order.status == OrderStatus.BOOKING_CONFIRMED
    ):
        _apply_status_transition(
            db,
            order,
            to_status=OrderStatus.PICKUP_ASSIGNED,
            actor=actor,
            allowed_map=ALLOWED_TRANSITIONS,
            note=f"Pickup executive {staff_user.full_name} assigned",
            ip_address=ip_address,
        )

    db.add(
        Notification(
            user_id=staff_user.id,
            type="order_assigned",
            title=f"New {payload.assignment_type.value.title()} Task: {order.order_number}",
            message=f"You have been assigned to order {order.order_number}.",
            link="/staff" if expected_role == RoleCode.DELIVERY_STAFF else "/operator",
        )
    )

    auth_repo.write_audit_log(
        db,
        action="order.assigned",
        entity_type="order",
        entity_id=str(order.id),
        actor_id=actor.id,
        details={"staff_id": staff_user.id, "assignment_type": str(payload.assignment_type)},
        ip_address=ip_address,
    )

    db.commit()
    db.expire(order, ["assignments", "status_history"])
    return get_admin_order_detail(db, order.id)


def admin_update_order_status(
    db: Session,
    order_id: int,
    payload: OrderStatusUpdateRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> AdminOrderDetailOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    _apply_status_transition(
        db,
        order,
        to_status=payload.to_status,
        actor=actor,
        allowed_map=ALLOWED_TRANSITIONS,
        note=payload.note,
        is_internal=payload.is_internal,
        ip_address=ip_address,
    )
    db.commit()
    db.expire(order, ["assignments", "status_history"])
    return get_admin_order_detail(db, order.id)


# ---------------------------------------------------------------------------
# Delivery Staff Workflows
# ---------------------------------------------------------------------------
def _serialize_staff_task(db: Session, asgn: OrderAssignment) -> StaffTaskOut:
    order = asgn.order
    cust = auth_repo.get_user_by_id(db, order.customer_id)
    slot = db.get(PickupSlot, order.booking.pickup_slot_id)
    allowed_next = (
        list(STAFF_TRANSITIONS.get(order.status, ()))
        if asgn.status in (AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)
        else []
    )
    can_collect_cod = (
        order.booking.payment_method == PaymentMethod.COD
        and order.payment_status == OrderPaymentStatus.PENDING
        and order.status in (OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED)
    )
    return StaffTaskOut(
        assignment_id=asgn.id,
        assignment_type=asgn.assignment_type,
        assignment_status=asgn.status,
        order_id=order.id,
        order_number=order.order_number,
        booking_number=order.booking.booking_number,
        order_status=order.status,
        payment_method=order.booking.payment_method,
        payment_status=order.payment_status,
        total_amount=order.booking.total_amount,
        customer_name=cust.full_name if cust else "Customer",
        customer_phone=cust.phone if cust else "",
        address_snapshot=order.booking.address_snapshot,
        pickup_date=slot.slot_date if slot else order.created_at.date(),
        pickup_window=booking_service._slot_window_label(slot) if slot else "Scheduled",
        special_instructions=order.booking.special_instructions,
        next_statuses=allowed_next,
        can_collect_cod=can_collect_cod,
        accepted_at=asgn.accepted_at,
        completed_at=asgn.completed_at,
        notes=asgn.notes,
    )


def get_staff_dashboard(db: Session, staff: User) -> StaffDashboardOut:
    rows = repo.list_staff_assignments(db, staff.id)
    active = [a for a in rows if a.status in (AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)]
    completed = [a for a in rows if a.status == AssignmentStatus.COMPLETED]
    return StaffDashboardOut(
        assigned_pickups=sum(1 for a in active if a.assignment_type == AssignmentType.PICKUP),
        assigned_deliveries=sum(1 for a in active if a.assignment_type == AssignmentType.DELIVERY),
        pending_tasks=len(active),
        completed_tasks=len(completed),
    )


def list_staff_tasks(
    db: Session, staff: User, *, assignment_type: str | None = None, completed_only: bool = False
) -> list[StaffTaskOut]:
    statuses = (
        (AssignmentStatus.COMPLETED,)
        if completed_only
        else (AssignmentStatus.ASSIGNED, AssignmentStatus.ACCEPTED)
    )
    rows = repo.list_staff_assignments(db, staff.id, assignment_type=assignment_type, statuses=statuses)
    return [_serialize_staff_task(db, a) for a in rows]


def accept_staff_task(db: Session, staff: User, assignment_id: int) -> StaffTaskOut:
    asgn = repo.get_assignment_by_id(db, assignment_id)
    if asgn is None or asgn.staff_id != staff.id:
        raise NotFoundError("Assigned task not found", code="ASSIGNMENT_NOT_FOUND")
    if asgn.status != AssignmentStatus.ASSIGNED:
        raise ConflictError(f"Task is already '{asgn.status}'", code="INVALID_ASSIGNMENT_STATE")
    asgn.status = AssignmentStatus.ACCEPTED
    asgn.accepted_at = _utcnow_naive()
    db.commit()
    db.refresh(asgn)
    return _serialize_staff_task(db, asgn)


def staff_update_order_status(
    db: Session,
    staff: User,
    order_id: int,
    payload: OrderStatusUpdateRequest,
    *,
    ip_address: str | None = None,
) -> OrderTrackingOut:
    active = repo.get_staff_active_assignment_for_order(db, staff.id, order_id)
    if not active:
        raise ForbiddenError("You are not assigned to this order")
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")

    _apply_status_transition(
        db,
        order,
        to_status=payload.to_status,
        actor=staff,
        allowed_map=STAFF_TRANSITIONS,
        note=payload.note,
        is_internal=False,
        ip_address=ip_address,
    )
    db.commit()
    return get_order_tracking(db, staff_viewer_override(db, order), order.id)


def staff_viewer_override(db: Session, order: Order) -> User:
    customer = auth_repo.get_user_by_id(db, order.customer_id)
    assert customer is not None
    return customer


def staff_add_internal_note(db: Session, staff: User, order_id: int, note: str) -> OrderHistoryItemOut:
    active = repo.get_staff_active_assignment_for_order(db, staff.id, order_id)
    if not active:
        raise ForbiddenError("You are not assigned to this order")
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    entry = OrderStatusHistory(
        order_id=order.id,
        from_status=order.status,
        to_status=order.status,
        changed_by_id=staff.id,
        note=note.strip(),
        is_internal=True,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return OrderHistoryItemOut(
        id=entry.id,
        from_status=entry.from_status,
        to_status=entry.to_status,
        changed_by_name=staff.full_name,
        note=entry.note,
        is_internal=True,
        created_at=entry.created_at,
    )


def staff_collect_cod(
    db: Session, staff: User, order_id: int, *, ip_address: str | None = None
) -> dict[str, str]:
    active = repo.get_staff_active_assignment_for_order(db, staff.id, order_id)
    if not active:
        raise ForbiddenError("You are not assigned to this order")
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.booking.payment_method != PaymentMethod.COD:
        raise BadRequestError("Order is not Cash on Delivery", code="NOT_COD_ORDER")
    if order.payment_status == OrderPaymentStatus.PAID:
        raise ConflictError("COD payment has already been collected", code="ALREADY_PAID")

    now = _utcnow_naive()
    payment = repo.get_latest_cod_payment(db, order.id)
    if payment is None:
        payment = Payment(
            order_id=order.id,
            customer_id=order.customer_id,
            method=PaymentMethod.COD,
            amount=order.booking.total_amount,
            currency="INR",
            status=PaymentRecordStatus.CAPTURED,
            paid_at=now,
            collected_by_id=staff.id,
        )
        db.add(payment)
    else:
        payment.status = PaymentRecordStatus.CAPTURED
        payment.paid_at = now
        payment.collected_by_id = staff.id

    order.payment_status = OrderPaymentStatus.PAID
    db.add(
        Notification(
            user_id=order.customer_id,
            type="payment",
            title=f"Payment Received for {order.order_number}",
            message=f"Cash on Delivery payment of ₹{order.booking.total_amount:.2f} received.",
            link=f"/orders/{order.id}/track",
        )
    )
    auth_repo.write_audit_log(
        db,
        action="payment.cod_collected",
        entity_type="order",
        entity_id=str(order.id),
        actor_id=staff.id,
        details={"amount": f"{order.booking.total_amount:.2f}"},
        ip_address=ip_address,
    )
    db.commit()
    return {"message": "Cash on Delivery payment recorded", "payment_status": OrderPaymentStatus.PAID}


# ---------------------------------------------------------------------------
# Laundry Operator Workflows
# ---------------------------------------------------------------------------
def _serialize_operator_order(order: Order) -> OperatorOrderOut:
    return OperatorOrderOut(
        order_id=order.id,
        order_number=order.order_number,
        booking_number=order.booking.booking_number,
        status=order.status,
        delivery_type=order.booking.delivery_type,
        inspection_notes=order.inspection_notes,
        special_instructions=order.booking.special_instructions,
        estimated_delivery_at=order.estimated_delivery_at,
        items=_serialize_items(order),
        next_statuses=list(OPERATOR_TRANSITIONS.get(order.status, ())),
    )


def get_operator_dashboard(db: Session) -> OperatorDashboardOut:
    counts = repo.count_operator_stages(db)
    total = sum(counts.values())
    return OperatorDashboardOut(
        received_at_facility=counts.get(OrderStatus.RECEIVED_AT_FACILITY, 0),
        inspection_in_progress=counts.get(OrderStatus.INSPECTION_IN_PROGRESS, 0),
        washing=counts.get(OrderStatus.WASHING, 0),
        drying=counts.get(OrderStatus.DRYING, 0),
        ironing=counts.get(OrderStatus.IRONING, 0),
        quality_check=counts.get(OrderStatus.QUALITY_CHECK, 0),
        ready_for_delivery=counts.get(OrderStatus.READY_FOR_DELIVERY, 0),
        total_in_facility=total,
    )


def list_operator_queue(db: Session, *, stage: str | None = None) -> list[OperatorOrderOut]:
    rows = repo.list_operator_orders(db, stage=stage)
    return [_serialize_operator_order(o) for o in rows]


def operator_update_status(
    db: Session,
    operator: User,
    order_id: int,
    payload: OrderStatusUpdateRequest,
    *,
    ip_address: str | None = None,
) -> OperatorOrderOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    _apply_status_transition(
        db,
        order,
        to_status=payload.to_status,
        actor=operator,
        allowed_map=OPERATOR_TRANSITIONS,
        note=payload.note,
        is_internal=payload.is_internal,
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_order_full(db, order.id)
    assert loaded is not None
    return _serialize_operator_order(loaded)


def operator_update_inspection(
    db: Session,
    operator: User,
    order_id: int,
    payload: InspectionNotesRequest,
    *,
    ip_address: str | None = None,
) -> OperatorOrderOut:
    order = repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.status not in repo.FACILITY_STAGES:
        raise BadRequestError("Order is not currently at the laundry facility", code="NOT_IN_FACILITY")

    order.inspection_notes = payload.inspection_notes.strip()
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            from_status=order.status,
            to_status=order.status,
            changed_by_id=operator.id,
            note=f"Inspection notes: {order.inspection_notes[:450]}",
            is_internal=True,
        )
    )
    auth_repo.write_audit_log(
        db,
        action="order.inspection_updated",
        entity_type="order",
        entity_id=str(order.id),
        actor_id=operator.id,
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_order_full(db, order.id)
    assert loaded is not None
    return _serialize_operator_order(loaded)
