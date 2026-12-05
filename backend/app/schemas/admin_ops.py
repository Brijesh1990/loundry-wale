"""Pydantic v2 schemas for Phase 9 admin analytics, customer/staff CRUD, slots, and reports."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.core.security import normalize_indian_phone, validate_password_strength
from app.schemas.booking import AddressOut
from app.schemas.catalog import MoneyStr

PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


# ---------------------------------------------------------------------------
# Dashboard Analytics
# ---------------------------------------------------------------------------
class DashboardSummaryOut(BaseModel):
    total_revenue: MoneyStr
    total_customers: int
    total_bookings: int
    active_orders: int
    completed_orders: int
    pending_orders: int
    cancelled_orders: int
    total_staff: int
    today_pickups: int


class MonthlyRevenuePoint(BaseModel):
    month: str  # YYYY-MM
    label: str  # e.g., "Dec 26"
    revenue: MoneyStr
    orders_count: int


class WeeklyBookingPoint(BaseModel):
    date: str  # YYYY-MM-DD
    label: str  # e.g., "Mon"
    bookings: int
    revenue: MoneyStr


class ServicePopularityItem(BaseModel):
    service_id: int
    service_name: str
    orders_count: int
    items_count: int
    revenue: MoneyStr


class StatusDistributionItem(BaseModel):
    status: str
    label: str
    count: int


class RecentActivityItem(BaseModel):
    id: str
    kind: str  # "order_status" | "audit"
    title: str
    subtitle: str | None = None
    actor_name: str | None = None
    created_at: datetime


# ---------------------------------------------------------------------------
# Customer Management
# ---------------------------------------------------------------------------
class AdminCustomerRow(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    is_active: bool
    referral_code: str
    total_bookings: int
    total_spent: MoneyStr
    last_login_at: datetime | None = None
    created_at: datetime


class PaginatedCustomersOut(BaseModel):
    items: list[AdminCustomerRow]
    total: int
    page: int
    page_size: int
    pages: int


class CustomerRecentBookingOut(BaseModel):
    id: int
    booking_number: str
    order_number: str | None = None
    status: str
    payment_status: str | None = None
    total_amount: MoneyStr
    created_at: datetime


class AdminCustomerDetailOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    is_active: bool
    referral_code: str
    total_bookings: int
    total_spent: MoneyStr
    last_login_at: datetime | None = None
    created_at: datetime
    addresses: list[AddressOut]
    recent_bookings: list[CustomerRecentBookingOut]


class UserStatusUpdateRequest(BaseModel):
    is_active: bool


# ---------------------------------------------------------------------------
# Staff Management
# ---------------------------------------------------------------------------
class StaffCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=8, max_length=128)
    role_code: str = Field(..., pattern=r"^(delivery_staff|laundry_operator|admin)$")
    vehicle_number: str | None = Field(default=None, max_length=15)
    service_pincodes: list[str] = Field(default_factory=list)
    joined_on: date | None = None

    @field_validator("phone")
    @classmethod
    def _norm_phone(cls, v: str) -> str:
        return normalize_indian_phone(v)

    @field_validator("password")
    @classmethod
    def _strong_pw(cls, v: str) -> str:
        return validate_password_strength(v)

    @field_validator("service_pincodes")
    @classmethod
    def _check_pincodes(cls, v: list[str]) -> list[str]:
        cleaned: list[str] = []
        for pin in v:
            p = pin.strip()
            if not p:
                continue
            if not PINCODE_RE.match(p):
                raise ValueError(f"Invalid 6-digit Indian pincode: {p}")
            if p not in cleaned:
                cleaned.append(p)
        return cleaned


class StaffUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=10, max_length=15)
    vehicle_number: str | None = Field(default=None, max_length=15)
    service_pincodes: list[str] | None = None
    is_available: bool | None = None

    @field_validator("phone")
    @classmethod
    def _norm_phone(cls, v: str | None) -> str | None:
        return normalize_indian_phone(v) if v is not None else None

    @field_validator("service_pincodes")
    @classmethod
    def _check_pincodes(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        cleaned: list[str] = []
        for pin in v:
            p = pin.strip()
            if not p:
                continue
            if not PINCODE_RE.match(p):
                raise ValueError(f"Invalid 6-digit Indian pincode: {p}")
            if p not in cleaned:
                cleaned.append(p)
        return cleaned


class AdminStaffOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role_code: str
    role_name: str
    is_active: bool
    employee_code: str | None = None
    vehicle_number: str | None = None
    service_pincodes: list[str] = Field(default_factory=list)
    is_available: bool = True
    joined_on: date | None = None
    active_assignments: int = 0
    completed_assignments: int = 0
    created_at: datetime


# ---------------------------------------------------------------------------
# Bookings List
# ---------------------------------------------------------------------------
class AdminBookingRow(BaseModel):
    id: int
    booking_number: str
    order_id: int | None = None
    order_number: str | None = None
    customer_id: int
    customer_name: str
    customer_phone: str
    pickup_date: date
    pickup_window: str
    delivery_type: str
    payment_method: str
    booking_status: str
    order_status: str | None = None
    payment_status: str | None = None
    total_amount: MoneyStr
    city: str
    pincode: str
    created_at: datetime


class PaginatedAdminBookingsOut(BaseModel):
    items: list[AdminBookingRow]
    total: int
    page: int
    page_size: int
    pages: int


# ---------------------------------------------------------------------------
# Pickup Slots Management
# ---------------------------------------------------------------------------
class AdminSlotOut(BaseModel):
    id: int
    slot_date: date
    start_time: time
    end_time: time
    label: str
    capacity: int
    booked_count: int
    available: int
    is_active: bool


class SlotCreateRequest(BaseModel):
    slot_date: date
    start_time: time
    end_time: time
    capacity: int = Field(default=10, ge=1, le=500)
    is_active: bool = True

    @model_validator(mode="after")
    def _check_times(self) -> "SlotCreateRequest":
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time")
        return self


class SlotGenerateRequest(BaseModel):
    date_from: date
    date_to: date
    capacity: int = Field(default=10, ge=1, le=500)

    @model_validator(mode="after")
    def _check_range(self) -> "SlotGenerateRequest":
        if self.date_to < self.date_from:
            raise ValueError("End date must be on or after start date")
        if (self.date_to - self.date_from).days > 31:
            raise ValueError("Cannot generate more than 31 days at once")
        return self


class SlotUpdateRequest(BaseModel):
    capacity: int | None = Field(default=None, ge=1, le=500)
    is_active: bool | None = None


class SlotGenerateResponse(BaseModel):
    created_count: int
    skipped_count: int


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------
class RevenueReportDay(BaseModel):
    date: str
    orders_count: int
    online_revenue: MoneyStr
    cod_revenue: MoneyStr
    refunded_amount: MoneyStr
    net_revenue: MoneyStr


class RevenueReportOut(BaseModel):
    date_from: date
    date_to: date
    total_online: MoneyStr
    total_cod: MoneyStr
    total_refunded: MoneyStr
    total_net_revenue: MoneyStr
    days: list[RevenueReportDay]


class OrderReportRow(BaseModel):
    order_number: str
    booking_number: str
    customer_name: str
    status: str
    payment_method: str
    payment_status: str
    delivery_type: str
    total_amount: MoneyStr
    created_at: datetime


class OrderReportOut(BaseModel):
    date_from: date
    date_to: date
    total_orders: int
    delivered_orders: int
    cancelled_orders: int
    gross_amount: MoneyStr
    rows: list[OrderReportRow]


# ---------------------------------------------------------------------------
# Audit Logs & Read-only Sidebar Views (Phase 10 expands interactivity)
# ---------------------------------------------------------------------------
class AuditLogOut(BaseModel):
    id: int
    actor_id: int | None = None
    actor_name: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    details: dict[str, Any] | None = None
    ip_address: str | None = None
    created_at: datetime


class PaginatedAuditLogsOut(BaseModel):
    items: list[AuditLogOut]
    total: int
    page: int
    page_size: int
    pages: int


class AdminReviewRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    order_number: str
    customer_name: str
    rating: int
    comment: str | None = None
    is_published: bool
    created_at: datetime


class AdminTicketRow(BaseModel):
    id: int
    ticket_number: str
    customer_name: str
    order_number: str | None = None
    subject: str
    category: str
    priority: str
    status: str
    messages_count: int
    created_at: datetime


class AdminSettingRow(BaseModel):
    key: str
    value: Any
    is_public: bool
    updated_at: datetime
