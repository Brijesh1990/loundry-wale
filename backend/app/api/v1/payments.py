"""Razorpay payment, webhook, refund, public offers, and admin coupon endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip, rate_limit
from app.dependencies.auth import require_permissions, require_roles
from app.models import User
from app.models.enums import RoleCode
from app.schemas.payment import (
    CouponCreate,
    CouponOut,
    CouponUpdate,
    CouponValidateRequest,
    CouponValidateResponse,
    CreateRazorpayOrderRequest,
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
from app.services import payment_service

router = APIRouter(tags=["Payments & Coupons"])

_customer_only = require_roles(RoleCode.CUSTOMER)
_manage_payments = require_permissions("payments:manage")
_manage_coupons = require_permissions("coupons:manage")


# ---------------------------------------------------------------------------
# Customer Payments & Razorpay Test-Mode Flow
# ---------------------------------------------------------------------------
@router.get("/payments", response_model=PaginatedPaymentsOut, summary="Customer payment history")
def list_my_payments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> PaginatedPaymentsOut:
    return payment_service.list_my_payments(db, customer, page=page, page_size=page_size)


@router.post(
    "/payments/razorpay/order",
    response_model=CreateRazorpayOrderResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(20, 60, scope="razorpay_order"))],
    summary="Create Razorpay test-mode payment order from server-verified order total",
)
def create_razorpay_order(
    payload: CreateRazorpayOrderRequest,
    request: Request,
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> CreateRazorpayOrderResponse:
    return payment_service.create_razorpay_order(
        db, customer, payload.order_id, ip_address=client_ip(request)
    )


@router.post(
    "/payments/razorpay/verify",
    response_model=PaymentOut,
    dependencies=[Depends(rate_limit(20, 60, scope="razorpay_verify"))],
    summary="Verify Razorpay HMAC-SHA256 payment signature on backend",
)
def verify_razorpay_payment(
    payload: VerifyRazorpayPaymentRequest,
    request: Request,
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> PaymentOut:
    return payment_service.verify_razorpay_payment(
        db, customer, payload, ip_address=client_ip(request)
    )


@router.post(
    "/payments/razorpay/failure",
    response_model=PaymentOut,
    summary="Log client-reported checkout failure (informational only)",
)
def record_payment_failure(
    payload: RecordPaymentFailureRequest,
    request: Request,
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> PaymentOut:
    return payment_service.record_payment_failure(
        db, customer, payload, ip_address=client_ip(request)
    )


@router.post(
    "/payments/razorpay/simulator/authorize",
    response_model=SimulateRazorpayCardResponse,
    dependencies=[Depends(rate_limit(20, 60, scope="razorpay_sim"))],
    summary="Authorize a test-card success/failure when PAYMENT_TEST_SIMULATOR_ENABLED=true",
)
def authorize_simulated_card(
    payload: SimulateRazorpayCardRequest,
    request: Request,
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> SimulateRazorpayCardResponse:
    return payment_service.authorize_simulated_card(
        db, customer, payload, ip_address=client_ip(request)
    )


@router.post(
    "/payments/razorpay/webhook",
    summary="Idempotent Razorpay webhook receiver verified via X-Razorpay-Signature",
)
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str | None = Header(default=None, alias="X-Razorpay-Signature"),
    x_razorpay_event_id: str | None = Header(default=None, alias="X-Razorpay-Event-Id"),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    raw_body = await request.body()
    return payment_service.process_razorpay_webhook(
        db,
        raw_body=raw_body,
        signature=x_razorpay_signature,
        header_event_id=x_razorpay_event_id,
    )


# ---------------------------------------------------------------------------
# Public Offers & Customer Coupon Validation
# ---------------------------------------------------------------------------
@router.get("/public/offers", response_model=list[PublicOfferOut], summary="List active public offers")
def list_public_offers(response: Response, db: Session = Depends(get_db)) -> list[PublicOfferOut]:
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return payment_service.list_public_offers(db)


@router.post(
    "/coupons/validate",
    response_model=CouponValidateResponse,
    dependencies=[Depends(rate_limit(30, 60, scope="coupon_validate"))],
    summary="Validate a coupon code for the signed-in customer",
)
def validate_coupon(
    payload: CouponValidateRequest,
    customer: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> CouponValidateResponse:
    return payment_service.validate_coupon_for_customer(db, customer, payload)


# ---------------------------------------------------------------------------
# Admin Payments, Refunds & Coupon CRUD
# ---------------------------------------------------------------------------
@router.get("/admin/payments", response_model=PaginatedPaymentsOut)
def admin_list_payments(
    status_filter: str | None = Query(default=None, alias="status"),
    method: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(_manage_payments),
    db: Session = Depends(get_db),
) -> PaginatedPaymentsOut:
    return payment_service.list_admin_payments(
        db,
        status_filter=status_filter,
        method_filter=method,
        q=q,
        page=page,
        page_size=page_size,
    )


@router.post("/admin/payments/{payment_id}/mark-paid", response_model=PaymentOut)
def admin_mark_cod_paid(
    payment_id: int,
    request: Request,
    actor: User = Depends(_manage_payments),
    db: Session = Depends(get_db),
) -> PaymentOut:
    return payment_service.admin_mark_cod_paid(
        db, payment_id, actor=actor, ip_address=client_ip(request)
    )


@router.post("/admin/payments/{payment_id}/refund", response_model=PaymentOut)
def admin_refund_payment(
    payment_id: int,
    payload: RefundRequest,
    request: Request,
    actor: User = Depends(_manage_payments),
    db: Session = Depends(get_db),
) -> PaymentOut:
    return payment_service.admin_initiate_refund(
        db, payment_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.get("/admin/coupons", response_model=list[CouponOut])
def admin_list_coupons(
    _: User = Depends(_manage_coupons), db: Session = Depends(get_db)
) -> list[CouponOut]:
    return payment_service.list_admin_coupons(db)


@router.post("/admin/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def admin_create_coupon(
    payload: CouponCreate,
    request: Request,
    actor: User = Depends(_manage_coupons),
    db: Session = Depends(get_db),
) -> CouponOut:
    return payment_service.create_coupon(db, payload, actor=actor, ip_address=client_ip(request))


@router.patch("/admin/coupons/{coupon_id}", response_model=CouponOut)
def admin_update_coupon(
    coupon_id: int,
    payload: CouponUpdate,
    request: Request,
    actor: User = Depends(_manage_coupons),
    db: Session = Depends(get_db),
) -> CouponOut:
    return payment_service.update_coupon(
        db, coupon_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.delete("/admin/coupons/{coupon_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_coupon(
    coupon_id: int,
    request: Request,
    actor: User = Depends(_manage_coupons),
    db: Session = Depends(get_db),
) -> None:
    payment_service.delete_coupon(db, coupon_id, actor=actor, ip_address=client_ip(request))
