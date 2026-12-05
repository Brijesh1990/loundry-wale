"""Pydantic v2 schemas for Indian addresses, pickup slots, bookings, and customer dashboard."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.security import normalize_indian_phone
from app.models.enums import AddressLabel, DeliveryType, PaymentMethod
from app.schemas.catalog import MoneyStr, PriceCalculationItemIn

PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


# ---------------------------------------------------------------------------
# User Addresses
# ---------------------------------------------------------------------------
class AddressCreate(BaseModel):
    label: AddressLabel = AddressLabel.HOME
    contact_name: str = Field(..., min_length=2, max_length=120)
    contact_phone: str = Field(..., min_length=10, max_length=15)
    line1: str = Field(..., min_length=4, max_length=255)
    line2: str | None = Field(default=None, max_length=255)
    landmark: str | None = Field(default=None, max_length=120)
    city: str = Field(..., min_length=2, max_length=80)
    state: str = Field(..., min_length=2, max_length=80)
    pincode: str = Field(..., min_length=6, max_length=6)
    is_default: bool = False

    @field_validator("contact_phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_indian_phone(v)

    @field_validator("pincode")
    @classmethod
    def _pincode(cls, v: str) -> str:
        cleaned = v.strip()
        if not PINCODE_RE.match(cleaned):
            raise ValueError("Enter a valid 6-digit Indian pincode")
        return cleaned


class AddressUpdate(BaseModel):
    label: AddressLabel | None = None
    contact_name: str | None = Field(default=None, min_length=2, max_length=120)
    contact_phone: str | None = Field(default=None, min_length=10, max_length=15)
    line1: str | None = Field(default=None, min_length=4, max_length=255)
    line2: str | None = Field(default=None, max_length=255)
    landmark: str | None = Field(default=None, max_length=120)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    pincode: str | None = Field(default=None, min_length=6, max_length=6)
    is_default: bool | None = None

    @field_validator("contact_phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        return normalize_indian_phone(v) if v is not None else None

    @field_validator("pincode")
    @classmethod
    def _pincode(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not PINCODE_RE.match(cleaned):
            raise ValueError("Enter a valid 6-digit Indian pincode")
        return cleaned


class AddressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    contact_name: str
    contact_phone: str
    line1: str
    line2: str | None
    landmark: str | None
    city: str
    state: str
    pincode: str
    is_default: bool
    is_serviceable: bool = True
    created_at: datetime


# ---------------------------------------------------------------------------
# Pickup Slots
# ---------------------------------------------------------------------------
class PickupSlotOut(BaseModel):
    id: int
    slot_date: date
    start_time: time
    end_time: time
    label: str
    capacity: int
    booked_count: int
    available: int
    is_full: bool


# ---------------------------------------------------------------------------
# Bookings
# ---------------------------------------------------------------------------
class BookingCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[PriceCalculationItemIn] = Field(..., min_length=1, max_length=50)
    address_id: int = Field(..., gt=0)
    pickup_slot_id: int = Field(..., gt=0)
    delivery_type: DeliveryType = DeliveryType.STANDARD
    special_instructions: str | None = Field(default=None, max_length=500)
    coupon_code: str | None = Field(default=None, max_length=30)
    payment_method: PaymentMethod = PaymentMethod.COD

    @field_validator("coupon_code")
    @classmethod
    def _clean_coupon(cls, v: str | None) -> str | None:
        if not v or not v.strip():
            return None
        return v.strip().upper()


class BookingCancelRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=255)


class BookingItemOut(BaseModel):
    id: int
    service_id: int
    service_price_id: int
    service_name: str
    item_name: str
    unit: str
    unit_price: MoneyStr
    quantity: str
    line_total: MoneyStr


class BookingOrderSummary(BaseModel):
    id: int
    order_number: str
    status: str
    payment_status: str
    estimated_delivery_at: datetime


class BookingSummaryOut(BaseModel):
    id: int
    booking_number: str
    delivery_type: str
    payment_method: str
    status: str
    total_amount: MoneyStr
    item_count: int
    pickup_date: date
    pickup_window: str
    order_id: int | None = None
    order_number: str | None = None
    order_status: str | None = None
    payment_status: str | None = None
    can_cancel: bool = False
    estimated_delivery_at: datetime
    created_at: datetime


class BookingDetailOut(BaseModel):
    id: int
    booking_number: str
    customer_id: int
    address_snapshot: dict[str, Any]
    pickup_slot: PickupSlotOut
    delivery_type: str
    special_instructions: str | None
    subtotal: MoneyStr
    express_surcharge: MoneyStr
    delivery_charge: MoneyStr
    discount_amount: MoneyStr
    tax_rate: MoneyStr
    tax_amount: MoneyStr
    total_amount: MoneyStr
    payment_method: str
    status: str
    can_cancel: bool
    cancelled_at: datetime | None
    cancellation_reason: str | None
    estimated_delivery_at: datetime
    created_at: datetime
    items: list[BookingItemOut]
    order: BookingOrderSummary | None = None


class PaginatedBookingsOut(BaseModel):
    items: list[BookingSummaryOut]
    total: int
    page: int
    page_size: int
    pages: int


class UpcomingPickupOut(BaseModel):
    booking_id: int
    booking_number: str
    order_id: int
    order_number: str
    order_status: str
    pickup_date: date
    pickup_window: str
    city: str
    pincode: str
    total_amount: MoneyStr


class CustomerDashboardOut(BaseModel):
    total_bookings: int
    active_orders: int
    completed_orders: int
    cancelled_orders: int
    pending_payments_count: int
    pending_payments_amount: MoneyStr
    upcoming_pickup: UpcomingPickupOut | None = None
    recent_bookings: list[BookingSummaryOut]
