"""Business logic for Razorpay test-mode payments, webhook deduplication, refunds, and coupons."""

from __future__ import annotations

import hashlib
import json
import math
import secrets
from datetime import UTC, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import (
    AppError,
    BadRequestError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.models import Coupon, Notification, Order, Payment, PaymentEvent, User
from app.models.enums import (
    DiscountType,
    OrderPaymentStatus,
    OrderStatus,
    PaymentMethod,
    PaymentRecordStatus,
)
from app.repositories import auth_repository as audit_repo
from app.repositories import catalog_repository as catalog_repo
from app.repositories import order_repository as order_repo
from app.repositories import payment_repository as repo
from app.schemas.payment import (
    CouponCreate,
    CouponOut,
    CouponUpdate,
    CouponValidateRequest,
    CouponValidateResponse,
    CreateRazorpayOrderResponse,
    PaginatedPaymentsOut,
    PaymentOut,
    PublicOfferOut,
    RecordPaymentFailureRequest,
    RefundRequest,
    SimulateRazorpayCardRequest,
    SimulateRazorpayCardResponse,
    VerifyRazorpayPaymentRequest,
)
from app.services import email_service, razorpay_client

TWO_PLACES = Decimal("0.01")
HUNDRED = Decimal("100")

# Sensitive fields stripped before storing webhook payloads in payment_events.
_SENSITIVE_WEBHOOK_KEYS = {"card", "card_id", "vpa", "bank_account", "token_id"}


def _money(val: Decimal | int | float | str) -> Decimal:
    return Decimal(str(val)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _sanitize_payload(obj: Any) -> Any:
    if isinstance(obj, dict):
        return {
            k: _sanitize_payload(v)
            for k, v in obj.items()
            if str(k).lower() not in _SENSITIVE_WEBHOOK_KEYS
        }
    if isinstance(obj, list):
        return [_sanitize_payload(item) for item in obj]
    return obj


def _serialize_payment(
    payment: Payment, order: Order, customer: User | None = None
) -> PaymentOut:
    return PaymentOut(
        id=payment.id,
        order_id=payment.order_id,
        order_number=order.order_number,
        customer_id=payment.customer_id,
        customer_name=customer.full_name if customer else None,
        method=payment.method,
        gateway=payment.gateway,
        gateway_order_id=payment.gateway_order_id,
        gateway_payment_id=payment.gateway_payment_id,
        amount=_money(payment.amount),
        currency=payment.currency,
        status=payment.status,
        refund_amount=_money(payment.refund_amount),
        gateway_refund_id=payment.gateway_refund_id,
        failure_reason=payment.failure_reason,
        paid_at=payment.paid_at,
        created_at=payment.created_at,
    )


def _mark_payment_captured(
    db: Session,
    payment: Payment,
    order: Order,
    *,
    gateway_payment_id: str | None = None,
    actor_id: int | None = None,
    source: str,
    ip_address: str | None = None,
) -> None:
    now = _utcnow_naive()
    already_captured = payment.status == PaymentRecordStatus.CAPTURED
    payment.status = PaymentRecordStatus.CAPTURED
    if gateway_payment_id:
        payment.gateway_payment_id = gateway_payment_id
    if payment.paid_at is None:
        payment.paid_at = now
    payment.failure_reason = None
    order.payment_status = OrderPaymentStatus.PAID

    if not already_captured:
        db.add(
            Notification(
                user_id=order.customer_id,
                type="payment",
                title=f"Payment Confirmed for {order.order_number}",
                message=f"Online payment of ₹{payment.amount:.2f} verified successfully.",
                link=f"/orders/{order.id}/track",
            )
        )
        audit_repo.write_audit_log(
            db,
            action="payment.captured",
            entity_type="payment",
            entity_id=str(payment.id),
            actor_id=actor_id,
            details={"order_id": order.id, "source": source, "amount": f"{payment.amount:.2f}"},
            ip_address=ip_address,
        )
        cust = db.get(User, order.customer_id)
        if cust is not None:
            email_service.send_payment_receipt_email(
                to_email=cust.email,
                full_name=cust.full_name,
                order_number=order.order_number,
                amount_inr=f"{payment.amount:.2f}",
                reference=payment.gateway_payment_id or f"PAY-{payment.id}",
            )


# ---------------------------------------------------------------------------
# Customer Online Payment Flow (Razorpay)
# ---------------------------------------------------------------------------
def create_razorpay_order(
    db: Session,
    customer: User,
    order_id: int,
    *,
    ip_address: str | None = None,
) -> CreateRazorpayOrderResponse:
    order = order_repo.get_order_full(db, order_id)
    if order is None:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.customer_id != customer.id:
        raise ForbiddenError("You can only pay for your own orders")
    if order.status == OrderStatus.CANCELLED:
        raise BadRequestError("Cannot pay for a cancelled order", code="ORDER_CANCELLED")
    if order.payment_status == OrderPaymentStatus.PAID:
        raise ConflictError("Order is already paid", code="ALREADY_PAID")

    amount = _money(order.booking.total_amount)
    amount_paise = int((amount * HUNDRED).to_integral_value(rounding=ROUND_HALF_UP))
    if amount_paise <= 0:
        raise BadRequestError("Order total must be positive", code="INVALID_AMOUNT")

    gw_order = razorpay_client.create_order(
        amount_paise=amount_paise,
        receipt=order.order_number,
        notes={"order_id": str(order.id), "booking_number": order.booking.booking_number},
    )
    gw_order_id = str(gw_order["id"])

    payment = Payment(
        order_id=order.id,
        customer_id=customer.id,
        method=PaymentMethod.ONLINE,
        gateway="razorpay",
        gateway_order_id=gw_order_id,
        amount=amount,
        currency="INR",
        status=PaymentRecordStatus.CREATED,
    )
    db.add(payment)
    db.flush()
    audit_repo.write_audit_log(
        db,
        action="payment.order_created",
        entity_type="payment",
        entity_id=str(payment.id),
        actor_id=customer.id,
        details={"order_id": order.id, "gateway_order_id": gw_order_id, "amount_paise": amount_paise},
        ip_address=ip_address,
    )
    db.commit()

    gw_mode = "test_simulator" if gw_order.get("mode") == "test_simulator" else "razorpay"
    key_id = "rzp_test_simulator" if gw_mode == "test_simulator" else get_settings().RAZORPAY_KEY_ID.strip()

    return CreateRazorpayOrderResponse(
        payment_id=payment.id,
        order_id=order.id,
        order_number=order.order_number,
        key_id=key_id,
        mode=gw_mode,
        razorpay_order_id=gw_order_id,
        amount_paise=amount_paise,
        amount=amount,
        customer_name=customer.full_name,
        customer_email=customer.email,
        customer_phone=customer.phone,
    )


def authorize_simulated_card(
    db: Session,
    customer: User,
    payload: SimulateRazorpayCardRequest,
    *,
    ip_address: str | None = None,
) -> SimulateRazorpayCardResponse:
    """Issue a signed test-card outcome (or record simulated decline) when simulator mode is enabled."""
    if not razorpay_client.simulator_enabled():
        raise AppError(
            "Test-card simulator is disabled. Set PAYMENT_TEST_SIMULATOR_ENABLED=true when Razorpay API keys are unconfigured.",
            status_code=503,
            code="SIMULATOR_DISABLED",
        )
    if not payload.razorpay_order_id.startswith("order_sim_"):
        raise BadRequestError("Simulated authorization requires a simulator order ID", code="INVALID_SIM_ORDER")

    payment = repo.get_payment_by_gateway_order_id(db, payload.razorpay_order_id)
    if payment is None:
        raise NotFoundError("Payment order not found", code="PAYMENT_NOT_FOUND")
    if payment.customer_id != customer.id:
        raise ForbiddenError("You do not have access to this payment")

    order = order_repo.get_order_full(db, payment.order_id)
    assert order is not None
    if order.payment_status == OrderPaymentStatus.PAID:
        raise ConflictError("Order is already paid", code="ALREADY_PAID")

    if payload.outcome == "failure":
        reason = f"Simulated test card {payload.card_brand} •••• {payload.card_last4} declined (test failure)"
        record_payment_failure(
            db,
            customer,
            RecordPaymentFailureRequest(razorpay_order_id=payload.razorpay_order_id, reason=reason),
            ip_address=ip_address,
        )
        return SimulateRazorpayCardResponse(
            outcome="failure",
            razorpay_order_id=payload.razorpay_order_id,
            failure_reason=reason,
        )

    sim_payment_id = f"pay_sim_{secrets.token_hex(8)}"
    secret = razorpay_client.get_signing_secret(gateway_order_id=payload.razorpay_order_id)
    signature = razorpay_client.sign_payment_signature(
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=sim_payment_id,
        key_secret=secret,
    )
    return SimulateRazorpayCardResponse(
        outcome="success",
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=sim_payment_id,
        razorpay_signature=signature,
    )


def verify_razorpay_payment(
    db: Session,
    customer: User,
    payload: VerifyRazorpayPaymentRequest,
    *,
    ip_address: str | None = None,
) -> PaymentOut:
    """Verify Razorpay Checkout HMAC signature strictly on the backend."""
    payment = repo.get_payment_by_gateway_order_id(db, payload.razorpay_order_id)
    if payment is None:
        raise NotFoundError("Payment order not found", code="PAYMENT_NOT_FOUND")
    if payment.customer_id != customer.id:
        raise ForbiddenError("You do not have access to this payment")

    order = order_repo.get_order_full(db, payment.order_id)
    assert order is not None

    key_secret = razorpay_client.get_signing_secret(gateway_order_id=payload.razorpay_order_id)
    is_valid = razorpay_client.verify_payment_signature(
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        key_secret=key_secret,
    )

    event_id = f"verify:{payload.razorpay_order_id}:{payload.razorpay_payment_id}"
    if repo.get_payment_event_by_gateway_id(db, event_id) is None:
        db.add(
            PaymentEvent(
                payment_id=payment.id,
                gateway_event_id=event_id,
                event_type="verify.success" if is_valid else "verify.invalid_signature",
                payload={
                    "razorpay_order_id": payload.razorpay_order_id,
                    "razorpay_payment_id": payload.razorpay_payment_id,
                },
                signature_valid=is_valid,
                processed_at=_utcnow_naive() if is_valid else None,
            )
        )

    if not is_valid:
        audit_repo.write_audit_log(
            db,
            action="payment.signature_invalid",
            entity_type="payment",
            entity_id=str(payment.id),
            actor_id=customer.id,
            details={"gateway_order_id": payload.razorpay_order_id},
            ip_address=ip_address,
        )
        db.commit()
        raise BadRequestError(
            "Payment signature verification failed. Payment was not marked as paid.",
            code="INVALID_PAYMENT_SIGNATURE",
        )

    _mark_payment_captured(
        db,
        payment,
        order,
        gateway_payment_id=payload.razorpay_payment_id,
        actor_id=customer.id,
        source="checkout_verify",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(payment)
    return _serialize_payment(payment, order, customer)


def record_payment_failure(
    db: Session,
    customer: User,
    payload: RecordPaymentFailureRequest,
    *,
    ip_address: str | None = None,
) -> PaymentOut:
    payment = repo.get_payment_by_gateway_order_id(db, payload.razorpay_order_id)
    if payment is None:
        raise NotFoundError("Payment order not found", code="PAYMENT_NOT_FOUND")
    if payment.customer_id != customer.id:
        raise ForbiddenError("You do not have access to this payment")

    order = order_repo.get_order_full(db, payment.order_id)
    assert order is not None

    # Never downgrade an already captured payment
    if payment.status == PaymentRecordStatus.CREATED:
        payment.status = PaymentRecordStatus.FAILED
        payment.failure_reason = payload.reason or "Payment cancelled or failed at checkout"
        if order.payment_status != OrderPaymentStatus.PAID:
            order.payment_status = OrderPaymentStatus.FAILED
        audit_repo.write_audit_log(
            db,
            action="payment.failed",
            entity_type="payment",
            entity_id=str(payment.id),
            actor_id=customer.id,
            details={"reason": payment.failure_reason},
            ip_address=ip_address,
        )
        db.commit()
        db.refresh(payment)

    return _serialize_payment(payment, order, customer)


# ---------------------------------------------------------------------------
# Idempotent Razorpay Webhook Processor
# ---------------------------------------------------------------------------
def process_razorpay_webhook(
    db: Session,
    *,
    raw_body: bytes,
    signature: str | None,
    header_event_id: str | None,
) -> dict[str, str]:
    webhook_secret = get_settings().RAZORPAY_WEBHOOK_SECRET.strip()
    if not razorpay_client.verify_webhook_signature(
        raw_body=raw_body, signature=signature or "", webhook_secret=webhook_secret
    ):
        raise BadRequestError("Invalid webhook signature", code="INVALID_WEBHOOK_SIGNATURE")

    try:
        body = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise BadRequestError("Malformed webhook JSON payload", code="INVALID_WEBHOOK_JSON") from exc

    event_type = str(body.get("event", "unknown"))
    event_id = (
        header_event_id.strip()
        if header_event_id and header_event_id.strip()
        else f"sha256:{hashlib.sha256(raw_body).hexdigest()}"
    )

    # Idempotent deduplication on unique gateway_event_id
    if repo.get_payment_event_by_gateway_id(db, event_id) is not None:
        return {"status": "duplicate_ignored", "event_id": event_id}

    payload_block = body.get("payload") or {}
    pay_entity = (payload_block.get("payment") or {}).get("entity") or {}
    refund_entity = (payload_block.get("refund") or {}).get("entity") or {}

    gw_order_id = pay_entity.get("order_id")
    gw_payment_id = pay_entity.get("id") or refund_entity.get("payment_id")

    payment = None
    if gw_order_id:
        payment = repo.get_payment_by_gateway_order_id(db, str(gw_order_id))
    if payment is None and gw_payment_id:
        payment = repo.get_payment_by_gateway_payment_id(db, str(gw_payment_id))

    event_row = PaymentEvent(
        payment_id=payment.id if payment else None,
        gateway_event_id=event_id,
        event_type=event_type,
        payload=_sanitize_payload(body),
        signature_valid=True,
        processed_at=_utcnow_naive(),
    )
    db.add(event_row)

    if payment is not None:
        order = order_repo.get_order_full(db, payment.order_id)
        if order is not None:
            if event_type == "payment.captured":
                _mark_payment_captured(
                    db,
                    payment,
                    order,
                    gateway_payment_id=str(gw_payment_id) if gw_payment_id else None,
                    source="razorpay_webhook",
                )
            elif event_type == "payment.failed" and payment.status != PaymentRecordStatus.CAPTURED:
                payment.status = PaymentRecordStatus.FAILED
                payment.failure_reason = str(pay_entity.get("error_description") or "Payment failed")
                if order.payment_status != OrderPaymentStatus.PAID:
                    order.payment_status = OrderPaymentStatus.FAILED
            elif event_type == "refund.processed":
                refund_paise = int(refund_entity.get("amount") or 0)
                if refund_paise > 0:
                    payment.refund_amount = min(
                        _money(payment.amount), _money(Decimal(refund_paise) / HUNDRED)
                    )
                payment.gateway_refund_id = str(refund_entity.get("id") or payment.gateway_refund_id or "")
                payment.status = PaymentRecordStatus.REFUNDED
                order.payment_status = OrderPaymentStatus.REFUNDED
                db.add(
                    Notification(
                        user_id=order.customer_id,
                        type="payment",
                        title=f"Refund Completed for {order.order_number}",
                        message=f"Refund of ₹{payment.refund_amount:.2f} has been processed.",
                        link="/payments",
                    )
                )

    db.commit()
    return {"status": "processed", "event_id": event_id, "event": event_type}


# ---------------------------------------------------------------------------
# Payment History & Admin Payment Management / Refunds
# ---------------------------------------------------------------------------
def list_my_payments(
    db: Session, customer: User, *, page: int = 1, page_size: int = 20
) -> PaginatedPaymentsOut:
    rows, total = repo.list_customer_payments(db, customer.id, page=page, page_size=page_size)
    return PaginatedPaymentsOut(
        items=[_serialize_payment(p, o, customer) for p, o in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


def list_admin_payments(
    db: Session,
    *,
    status_filter: str | None = None,
    method_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedPaymentsOut:
    rows, total = repo.list_admin_payments(
        db,
        status_filter=status_filter,
        method_filter=method_filter,
        q=q,
        page=page,
        page_size=page_size,
    )
    return PaginatedPaymentsOut(
        items=[_serialize_payment(p, o, u) for p, o, u in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


def admin_mark_cod_paid(
    db: Session, payment_id: int, *, actor: User, ip_address: str | None = None
) -> PaymentOut:
    payment = repo.get_payment_by_id(db, payment_id)
    if payment is None:
        raise NotFoundError("Payment record not found", code="PAYMENT_NOT_FOUND")
    if payment.method != PaymentMethod.COD:
        raise BadRequestError("Only Cash on Delivery payments can be manually marked paid", code="NOT_COD")
    if payment.status == PaymentRecordStatus.CAPTURED:
        raise ConflictError("Payment is already marked paid", code="ALREADY_PAID")

    order = order_repo.get_order_full(db, payment.order_id)
    customer = audit_repo.get_user_by_id(db, payment.customer_id)
    assert order is not None

    payment.collected_by_id = actor.id
    _mark_payment_captured(db, payment, order, actor_id=actor.id, source="admin_cod_paid", ip_address=ip_address)
    db.commit()
    db.refresh(payment)
    return _serialize_payment(payment, order, customer)


def admin_initiate_refund(
    db: Session,
    payment_id: int,
    payload: RefundRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> PaymentOut:
    payment = repo.get_payment_by_id(db, payment_id)
    if payment is None:
        raise NotFoundError("Payment record not found", code="PAYMENT_NOT_FOUND")
    if payment.status != PaymentRecordStatus.CAPTURED:
        raise BadRequestError("Only captured payments can be refunded", code="PAYMENT_NOT_REFUNDABLE")

    remaining = _money(payment.amount) - _money(payment.refund_amount)
    refund_amt = _money(payload.amount) if payload.amount is not None else remaining
    if refund_amt <= Decimal("0.00") or refund_amt > remaining:
        raise BadRequestError(
            f"Refund amount must be between ₹0.01 and ₹{remaining:.2f}", code="INVALID_REFUND_AMOUNT"
        )

    order = order_repo.get_order_full(db, payment.order_id)
    customer = audit_repo.get_user_by_id(db, payment.customer_id)
    assert order is not None

    if payment.method == PaymentMethod.ONLINE and payment.gateway == "razorpay":
        if not payment.gateway_payment_id:
            raise BadRequestError("Missing gateway payment reference", code="MISSING_GATEWAY_ID")
        amount_paise = int((refund_amt * HUNDRED).to_integral_value(rounding=ROUND_HALF_UP))
        gw_refund = razorpay_client.create_refund(
            gateway_payment_id=payment.gateway_payment_id,
            amount_paise=amount_paise,
            notes={"reason": payload.reason or "Admin refund", "order_number": order.order_number},
        )
        payment.gateway_refund_id = str(gw_refund.get("id") or "")
        payment.refund_amount = _money(payment.refund_amount) + refund_amt
        gw_status = str(gw_refund.get("status", "pending")).lower()
        if gw_status == "processed":
            payment.status = PaymentRecordStatus.REFUNDED
            order.payment_status = OrderPaymentStatus.REFUNDED
        else:
            payment.status = PaymentRecordStatus.REFUND_PENDING
            order.payment_status = OrderPaymentStatus.REFUND_PENDING
    else:
        payment.refund_amount = _money(payment.refund_amount) + refund_amt
        payment.status = PaymentRecordStatus.REFUNDED
        order.payment_status = OrderPaymentStatus.REFUNDED

    db.add(
        Notification(
            user_id=order.customer_id,
            type="payment",
            title=f"Refund Initiated for {order.order_number}",
            message=f"A refund of ₹{refund_amt:.2f} has been initiated ({payload.reason or 'customer request'}).",
            link="/payments",
        )
    )
    audit_repo.write_audit_log(
        db,
        action="payment.refund_initiated",
        entity_type="payment",
        entity_id=str(payment.id),
        actor_id=actor.id,
        details={"amount": f"{refund_amt:.2f}", "reason": payload.reason},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(payment)
    return _serialize_payment(payment, order, customer)


# ---------------------------------------------------------------------------
# Coupons & Public Offers
# ---------------------------------------------------------------------------
def list_public_offers(db: Session) -> list[PublicOfferOut]:
    now = _utcnow_naive()
    coupons = repo.list_coupons(db, active_only=True, now=now)
    offers: list[PublicOfferOut] = []
    for c in coupons:
        if c.usage_limit is not None and c.used_count >= c.usage_limit:
            continue
        disc_label = (
            f"{int(c.discount_value)}% OFF"
            if c.discount_type == DiscountType.PERCENT
            else f"₹{int(c.discount_value)} OFF"
        )
        offers.append(
            PublicOfferOut(
                id=c.id,
                code=c.code,
                title=c.description or f"Save {disc_label} with {c.code}",
                description=c.description or f"Apply {c.code} at checkout on orders above ₹{c.min_order_amount:.0f}.",
                badge="Active Offer",
                discount_label=disc_label,
                min_order_amount=_money(c.min_order_amount),
                max_discount=_money(c.max_discount) if c.max_discount is not None else None,
                valid_until=f"Valid until {c.valid_until.strftime('%d %b %Y')}",
            )
        )
    return offers


def validate_coupon_for_customer(
    db: Session, customer: User, payload: CouponValidateRequest
) -> CouponValidateResponse:
    coupon = catalog_repo.get_coupon_by_code(db, payload.code)
    now = _utcnow_naive()
    subtotal = _money(payload.subtotal)

    if coupon is None or not coupon.is_active:
        return CouponValidateResponse(
            valid=False, code=payload.code, discount_amount=Decimal("0.00"), message="Invalid or inactive coupon code"
        )
    if now < coupon.valid_from or now > coupon.valid_until:
        return CouponValidateResponse(
            valid=False, code=coupon.code, discount_amount=Decimal("0.00"), message="This coupon has expired"
        )
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return CouponValidateResponse(
            valid=False, code=coupon.code, discount_amount=Decimal("0.00"), message="Coupon usage limit reached"
        )
    if subtotal < _money(coupon.min_order_amount):
        return CouponValidateResponse(
            valid=False,
            code=coupon.code,
            discount_amount=Decimal("0.00"),
            message=f"Minimum order of ₹{coupon.min_order_amount:.2f} required",
        )
    if catalog_repo.count_coupon_usages_for_user(db, coupon.id, customer.id) >= coupon.per_user_limit:
        return CouponValidateResponse(
            valid=False,
            code=coupon.code,
            discount_amount=Decimal("0.00"),
            message="You have already used this coupon the maximum number of times",
        )

    if coupon.discount_type == DiscountType.PERCENT:
        raw = _money(subtotal * _money(coupon.discount_value) / HUNDRED)
        if coupon.max_discount is not None:
            raw = min(raw, _money(coupon.max_discount))
        discount = min(raw, subtotal)
    else:
        discount = min(_money(coupon.discount_value), subtotal)

    return CouponValidateResponse(
        valid=True,
        code=coupon.code,
        discount_type=coupon.discount_type,
        discount_value=_money(coupon.discount_value),
        discount_amount=discount,
        message=f"Coupon applied: you save ₹{discount:.2f}",
    )


def list_admin_coupons(db: Session) -> list[CouponOut]:
    return [CouponOut.model_validate(c) for c in repo.list_coupons(db, active_only=False)]


def create_coupon(
    db: Session, payload: CouponCreate, *, actor: User, ip_address: str | None = None
) -> CouponOut:
    if catalog_repo.get_coupon_by_code(db, payload.code) is not None:
        raise ConflictError(f"Coupon code '{payload.code}' already exists", code="COUPON_EXISTS")
    coupon = Coupon(
        code=payload.code,
        description=payload.description,
        discount_type=payload.discount_type,
        discount_value=_money(payload.discount_value),
        max_discount=_money(payload.max_discount) if payload.max_discount is not None else None,
        min_order_amount=_money(payload.min_order_amount),
        valid_from=payload.valid_from.replace(tzinfo=None),
        valid_until=payload.valid_until.replace(tzinfo=None),
        usage_limit=payload.usage_limit,
        per_user_limit=payload.per_user_limit,
        is_active=payload.is_active,
    )
    db.add(coupon)
    db.flush()
    audit_repo.write_audit_log(
        db,
        action="coupon.created",
        entity_type="coupon",
        entity_id=str(coupon.id),
        actor_id=actor.id,
        details={"code": coupon.code, "discount_type": str(coupon.discount_type)},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(coupon)
    return CouponOut.model_validate(coupon)


def update_coupon(
    db: Session,
    coupon_id: int,
    payload: CouponUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CouponOut:
    coupon = repo.get_coupon_by_id(db, coupon_id)
    if coupon is None:
        raise NotFoundError("Coupon not found", code="COUPON_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for field, val in updates.items():
        if field in ("discount_value", "max_discount", "min_order_amount") and val is not None:
            setattr(coupon, field, _money(val))
        elif field in ("valid_from", "valid_until") and val is not None:
            setattr(coupon, field, val.replace(tzinfo=None))
        else:
            setattr(coupon, field, val)

    if coupon.valid_until <= coupon.valid_from:
        raise BadRequestError("Expiry date must be after start date", code="INVALID_DATES")
    if coupon.discount_type == DiscountType.PERCENT and _money(coupon.discount_value) > HUNDRED:
        raise BadRequestError("Percentage discount cannot exceed 100%", code="INVALID_DISCOUNT")

    audit_repo.write_audit_log(
        db,
        action="coupon.updated",
        entity_type="coupon",
        entity_id=str(coupon.id),
        actor_id=actor.id,
        details={"code": coupon.code, "fields": sorted(updates.keys())},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(coupon)
    return CouponOut.model_validate(coupon)


def delete_coupon(
    db: Session, coupon_id: int, *, actor: User, ip_address: str | None = None
) -> None:
    coupon = repo.get_coupon_by_id(db, coupon_id)
    if coupon is None:
        raise NotFoundError("Coupon not found", code="COUPON_NOT_FOUND")
    coupon.is_active = False
    coupon.deleted_at = _utcnow_naive()
    audit_repo.write_audit_log(
        db,
        action="coupon.deleted",
        entity_type="coupon",
        entity_id=str(coupon.id),
        actor_id=actor.id,
        details={"code": coupon.code},
        ip_address=ip_address,
    )
    db.commit()
