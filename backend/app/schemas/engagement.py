"""Pydantic v2 schemas for Phase 10: reviews, support tickets, notifications, CMS & settings."""

from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.security import normalize_indian_phone
from app.models.enums import ContactStatus, TicketCategory, TicketPriority, TicketStatus
from app.schemas.catalog import MoneyStr

PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


# ---------------------------------------------------------------------------
# Customer Reviews & Public Testimonials
# ---------------------------------------------------------------------------
class ReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    order_number: str
    customer_id: int
    customer_name: str
    rating: int
    comment: str | None = None
    is_published: bool
    created_at: datetime


class ReviewModerateRequest(BaseModel):
    is_published: bool


class PublicTestimonialOut(BaseModel):
    id: int
    customer_name: str
    city: str
    service: str
    rating: int
    comment: str
    created_at: datetime


# ---------------------------------------------------------------------------
# Support Tickets & Threaded Messages
# ---------------------------------------------------------------------------
class TicketCreate(BaseModel):
    order_id: int | None = Field(default=None, gt=0)
    subject: str = Field(..., min_length=4, max_length=150)
    category: TicketCategory = TicketCategory.GENERAL
    priority: TicketPriority = TicketPriority.MEDIUM
    message: str = Field(..., min_length=5, max_length=2000)


class TicketMessageCreate(BaseModel):
    message: str = Field(..., min_length=2, max_length=2000)
    is_internal: bool = False


class TicketMessageOut(BaseModel):
    id: int
    sender_id: int
    sender_name: str
    sender_role: str
    message: str
    is_internal: bool
    created_at: datetime


class TicketSummaryOut(BaseModel):
    id: int
    ticket_number: str
    customer_id: int
    customer_name: str
    order_id: int | None = None
    order_number: str | None = None
    subject: str
    category: str
    priority: str
    status: str
    assigned_to_id: int | None = None
    assigned_to_name: str | None = None
    messages_count: int
    created_at: datetime
    updated_at: datetime


class TicketDetailOut(TicketSummaryOut):
    messages: list[TicketMessageOut]


class AdminTicketUpdateRequest(BaseModel):
    status: TicketStatus | None = None
    priority: TicketPriority | None = None
    assigned_to_id: int | None = None


# ---------------------------------------------------------------------------
# In-App Notifications
# ---------------------------------------------------------------------------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    title: str
    message: str
    link: str | None = None
    is_read: bool
    created_at: datetime


class UnreadCountOut(BaseModel):
    unread_count: int


# ---------------------------------------------------------------------------
# Public Contact Us & Newsletter
# ---------------------------------------------------------------------------
class ContactMessageCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    subject: str = Field(..., min_length=3, max_length=150)
    message: str = Field(..., min_length=10, max_length=2000)

    @field_validator("phone")
    @classmethod
    def _norm_phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class ContactMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str
    subject: str
    message: str
    status: str
    created_at: datetime


class ContactStatusUpdateRequest(BaseModel):
    status: ContactStatus


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr


class NewsletterSubscriberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    is_active: bool
    created_at: datetime


# ---------------------------------------------------------------------------
# Promotional Banners, FAQs, Service Areas, Business Settings
# ---------------------------------------------------------------------------
class BannerCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=140)
    subtitle: str | None = Field(default=None, max_length=255)
    cta_text: str | None = Field(default=None, max_length=60)
    cta_link: str | None = Field(default=None, max_length=255)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool = True
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    sort_order: int = 0


class BannerUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=140)
    subtitle: str | None = Field(default=None, max_length=255)
    cta_text: str | None = Field(default=None, max_length=60)
    cta_link: str | None = Field(default=None, max_length=255)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    sort_order: int | None = None


class BannerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    subtitle: str | None = None
    cta_text: str | None = None
    cta_link: str | None = None
    image_url: str | None = None
    is_active: bool
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    sort_order: int
    created_at: datetime


class FaqCreate(BaseModel):
    question: str = Field(..., min_length=5, max_length=255)
    answer: str = Field(..., min_length=5, max_length=2000)
    category: str = Field(default="General", min_length=2, max_length=60)
    sort_order: int = 0
    is_active: bool = True


class FaqUpdate(BaseModel):
    question: str | None = Field(default=None, min_length=5, max_length=255)
    answer: str | None = Field(default=None, min_length=5, max_length=2000)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    sort_order: int | None = None
    is_active: bool | None = None


class FaqOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    question: str
    answer: str
    category: str
    sort_order: int
    is_active: bool


class ServiceAreaCreate(BaseModel):
    pincode: str = Field(..., min_length=6, max_length=6)
    area_name: str = Field(..., min_length=2, max_length=120)
    city: str = Field(..., min_length=2, max_length=80)
    state: str = Field(..., min_length=2, max_length=80)
    is_active: bool = True
    delivery_charge_override: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("999.00"))

    @field_validator("pincode")
    @classmethod
    def _check_pin(cls, v: str) -> str:
        cleaned = v.strip()
        if not PINCODE_RE.match(cleaned):
            raise ValueError("Enter a valid 6-digit Indian pincode")
        return cleaned


class ServiceAreaUpdate(BaseModel):
    area_name: str | None = Field(default=None, min_length=2, max_length=120)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    is_active: bool | None = None
    delivery_charge_override: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("999.00"))


class ServiceAreaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pincode: str
    area_name: str
    city: str
    state: str
    is_active: bool
    delivery_charge_override: MoneyStr | None = None


class SettingUpdateRequest(BaseModel):
    value: Any
    is_public: bool | None = None


class SettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    value: Any
    is_public: bool
    updated_at: datetime
