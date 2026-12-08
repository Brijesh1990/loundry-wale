"""Pydantic v2 schemas for Razorpay payments, refunds, and coupon management."""

from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import DiscountType
from app.schemas.catalog import MoneyStr

COUPON_CODE_RE = re.compile(r"^[A-Z0-9_-]{3,30}$")


# ---------------------------------------------------------------------------
# Payments
# ---------------------------------------------------------------------------
class CreateRazorpayOrderRequest(BaseModel):
    order_id: int = Field(..., gt=0)


class CreateRazorpayOrderResponse(BaseModel):
    payment_id: int
    order_id: int
    order_number: str
    key_id: str
    mode: Literal["razorpay", "test_simulator"] = "razorpay"
    razorpay_order_id: str
    amount_paise: int
    amount: MoneyStr
    currency: str = "INR"
    customer_name: str
    customer_email: str
    customer_phone: str


class SimulateRazorpayCardRequest(BaseModel):
    """Strictly receives test-card scenario selection (NEVER full PAN/CVV/expiry)."""

    model_config = ConfigDict(extra="forbid")

    razorpay_order_id: str = Field(..., min_length=8, max_length=64)
    outcome: Literal["success", "failure"] = "success"
    card_brand: str = Field(default="Visa Test", min_length=2, max_length=30)
    card_last4: str = Field(default="1111", pattern=r"^\d{4}$")


class SimulateRazorpayCardResponse(BaseModel):
    outcome: Literal["success", "failure"]
    razorpay_order_id: str
    razorpay_payment_id: str | None = None
    razorpay_signature: str | None = None
    failure_reason: str | None = None


class VerifyRazorpayPaymentRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=5, max_length=64)
    razorpay_payment_id: str = Field(..., min_length=5, max_length=64)
    razorpay_signature: str = Field(..., min_length=16, max_length=128)


class RecordPaymentFailureRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=5, max_length=64)
    reason: str | None = Field(default=None, max_length=255)


class RefundRequest(BaseModel):
    amount: Decimal | None = Field(default=None, gt=Decimal("0.00"))
    reason: str | None = Field(default=None, max_length=255)


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    order_number: str
    customer_id: int
    customer_name: str | None = None
    method: str
    gateway: str | None = None
    gateway_order_id: str | None = None
    gateway_payment_id: str | None = None
    amount: MoneyStr
    currency: str
    status: str
    refund_amount: MoneyStr
    gateway_refund_id: str | None = None
    failure_reason: str | None = None
    paid_at: datetime | None = None
    created_at: datetime


class PaginatedPaymentsOut(BaseModel):
    items: list[PaymentOut]
    total: int
    page: int
    page_size: int
    pages: int


# ---------------------------------------------------------------------------
# Coupons
# ---------------------------------------------------------------------------
class CouponValidateRequest(BaseModel):
    code: str = Field(..., min_length=3, max_length=30)
    subtotal: Decimal = Field(..., ge=Decimal("0.00"))

    @field_validator("code")
    @classmethod
    def _upper(cls, v: str) -> str:
        return v.strip().upper()


class CouponValidateResponse(BaseModel):
    valid: bool
    code: str
    discount_type: str | None = None
    discount_value: MoneyStr | None = None
    discount_amount: MoneyStr
    message: str


class CouponCreate(BaseModel):
    code: str = Field(..., min_length=3, max_length=30)
    description: str | None = Field(default=None, max_length=255)
    discount_type: DiscountType = DiscountType.PERCENT
    discount_value: Decimal = Field(..., gt=Decimal("0.00"), le=Decimal("99999.99"))
    max_discount: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"))
    min_order_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), le=Decimal("99999.99"))
    valid_from: datetime
    valid_until: datetime
    usage_limit: int | None = Field(default=None, ge=1)
    per_user_limit: int = Field(default=1, ge=1, le=100)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def _check_code(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not COUPON_CODE_RE.match(cleaned):
            raise ValueError("Coupon code must be 3–30 uppercase letters, digits, '-' or '_'")
        return cleaned

    @model_validator(mode="after")
    def _check_rules(self) -> "CouponCreate":
        if self.valid_until <= self.valid_from:
            raise ValueError("Expiry date must be after start date")
        if self.discount_type == DiscountType.PERCENT and self.discount_value > Decimal("100.00"):
            raise ValueError("Percentage discount cannot exceed 100%")
        return self


class CouponUpdate(BaseModel):
    description: str | None = Field(default=None, max_length=255)
    discount_type: DiscountType | None = None
    discount_value: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"))
    max_discount: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"))
    min_order_amount: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("99999.99"))
    valid_from: datetime | None = None
    valid_until: datetime | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    per_user_limit: int | None = Field(default=None, ge=1, le=100)
    is_active: bool | None = None


class CouponOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    description: str | None
    discount_type: str
    discount_value: MoneyStr
    max_discount: MoneyStr | None
    min_order_amount: MoneyStr
    valid_from: datetime
    valid_until: datetime
    usage_limit: int | None
    per_user_limit: int
    used_count: int
    is_active: bool
    created_at: datetime


class PublicOfferOut(BaseModel):
    id: int
    code: str
    title: str
    description: str
    badge: str
    discount_label: str
    min_order_amount: MoneyStr
    max_discount: MoneyStr | None
    valid_until: str
