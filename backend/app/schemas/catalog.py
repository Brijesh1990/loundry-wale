"""Pydantic v2 schemas for service categories, services, prices, and server-side price calculation."""

from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator, model_validator

from app.models.enums import DeliveryType, ItemUnit, PricingUnit

MoneyStr = Annotated[
    Decimal,
    PlainSerializer(lambda v: f"{v:.2f}", return_type=str, when_used="json"),
]

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.strip().lower()).strip("-")
    if not slug:
        raise ValueError("Unable to derive a valid slug")
    return slug


# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------
class CategoryBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    slug: str | None = Field(default=None, max_length=90)
    description: str | None = Field(default=None, max_length=2000)
    icon: str | None = Field(default=None, max_length=50)
    sort_order: int = Field(default=0, ge=0, le=9999)
    is_active: bool = True

    @field_validator("slug")
    @classmethod
    def _check_slug(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().lower()
        if not SLUG_RE.match(cleaned):
            raise ValueError("Slug must contain lowercase letters, numbers, and hyphens only")
        return cleaned


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    slug: str | None = Field(default=None, max_length=90)
    description: str | None = Field(default=None, max_length=2000)
    icon: str | None = Field(default=None, max_length=50)
    sort_order: int | None = Field(default=None, ge=0, le=9999)
    is_active: bool | None = None

    @field_validator("slug")
    @classmethod
    def _check_slug(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().lower()
        if not SLUG_RE.match(cleaned):
            raise ValueError("Slug must contain lowercase letters, numbers, and hyphens only")
        return cleaned


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str | None
    icon: str | None
    sort_order: int
    is_active: bool
    service_count: int = 0


# ---------------------------------------------------------------------------
# Service Prices
# ---------------------------------------------------------------------------
class ServicePriceCreate(BaseModel):
    item_name: str = Field(..., min_length=2, max_length=80)
    unit: ItemUnit = ItemUnit.PIECE
    unit_price: Decimal = Field(..., gt=Decimal("0.00"), le=Decimal("99999.99"))
    is_active: bool = True
    sort_order: int = Field(default=0, ge=0, le=9999)

    @field_validator("item_name")
    @classmethod
    def _clean_item_name(cls, v: str) -> str:
        return " ".join(v.strip().split())


class ServicePriceUpdate(BaseModel):
    item_name: str | None = Field(default=None, min_length=2, max_length=80)
    unit: ItemUnit | None = None
    unit_price: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"))
    is_active: bool | None = None
    sort_order: int | None = Field(default=None, ge=0, le=9999)


class ServicePriceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_id: int
    item_name: str
    unit: str
    unit_price: MoneyStr
    is_active: bool
    sort_order: int


# ---------------------------------------------------------------------------
# Services
# ---------------------------------------------------------------------------
class ServiceCreate(BaseModel):
    category_id: int = Field(..., gt=0)
    name: str = Field(..., min_length=2, max_length=120)
    slug: str | None = Field(default=None, max_length=140)
    short_description: str = Field(..., min_length=5, max_length=255)
    description: str | None = Field(default=None, max_length=5000)
    image_url: str | None = Field(default=None, max_length=500)
    pricing_unit: PricingUnit = PricingUnit.PER_PIECE
    min_order_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), le=Decimal("99999.99"))
    turnaround_hours_standard: int = Field(default=48, ge=4, le=720)
    turnaround_hours_express: int | None = Field(default=None, ge=2, le=240)
    is_express_available: bool = False
    is_active: bool = True
    is_featured: bool = False
    sort_order: int = Field(default=0, ge=0, le=9999)

    @field_validator("slug")
    @classmethod
    def _check_slug(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().lower()
        if not SLUG_RE.match(cleaned):
            raise ValueError("Slug must contain lowercase letters, numbers, and hyphens only")
        return cleaned

    @model_validator(mode="after")
    def _check_express(self) -> "ServiceCreate":
        if self.is_express_available and not self.turnaround_hours_express:
            raise ValueError("Express turnaround hours are required when express is enabled")
        if (
            self.turnaround_hours_express is not None
            and self.turnaround_hours_express >= self.turnaround_hours_standard
        ):
            raise ValueError("Express turnaround must be faster than standard turnaround")
        return self


class ServiceUpdate(BaseModel):
    category_id: int | None = Field(default=None, gt=0)
    name: str | None = Field(default=None, min_length=2, max_length=120)
    slug: str | None = Field(default=None, max_length=140)
    short_description: str | None = Field(default=None, min_length=5, max_length=255)
    description: str | None = Field(default=None, max_length=5000)
    image_url: str | None = Field(default=None, max_length=500)
    pricing_unit: PricingUnit | None = None
    min_order_amount: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("99999.99"))
    turnaround_hours_standard: int | None = Field(default=None, ge=4, le=720)
    turnaround_hours_express: int | None = Field(default=None, ge=2, le=240)
    is_express_available: bool | None = None
    is_active: bool | None = None
    is_featured: bool | None = None
    sort_order: int | None = Field(default=None, ge=0, le=9999)

    @field_validator("slug")
    @classmethod
    def _check_slug(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().lower()
        if not SLUG_RE.match(cleaned):
            raise ValueError("Slug must contain lowercase letters, numbers, and hyphens only")
        return cleaned


class ServiceOut(BaseModel):
    id: int
    category_id: int
    category_name: str
    category_slug: str
    name: str
    slug: str
    short_description: str
    description: str | None
    image_media_id: int | None
    image_url: str | None
    pricing_unit: str
    unit_label: str
    starting_price: MoneyStr | None
    min_order_amount: MoneyStr
    turnaround_hours_standard: int
    turnaround_hours_express: int | None
    is_express_available: bool
    is_active: bool
    is_featured: bool
    sort_order: int
    prices: list[ServicePriceOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Price Calculator (Authoritative Backend Pricing — browser never submits prices!)
# ---------------------------------------------------------------------------
class PriceCalculationItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # reject tampered unit_price/total fields!

    service_price_id: int = Field(..., gt=0)
    quantity: Decimal = Field(..., gt=Decimal("0"), le=Decimal("500"))


class PriceCalculationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[PriceCalculationItemIn] = Field(..., min_length=1, max_length=50)
    delivery_type: DeliveryType = DeliveryType.STANDARD
    coupon_code: str | None = Field(default=None, max_length=30)
    pincode: str | None = Field(default=None, max_length=6)

    @field_validator("coupon_code")
    @classmethod
    def _clean_coupon(cls, v: str | None) -> str | None:
        if not v or not v.strip():
            return None
        return v.strip().upper()

    @field_validator("pincode")
    @classmethod
    def _check_pincode(cls, v: str | None) -> str | None:
        if not v or not v.strip():
            return None
        cleaned = v.strip()
        if not PINCODE_RE.match(cleaned):
            raise ValueError("Enter a valid 6-digit Indian pincode")
        return cleaned


class PriceLineOut(BaseModel):
    service_id: int
    service_price_id: int
    service_name: str
    item_name: str
    unit: str
    unit_price: MoneyStr
    quantity: str
    line_total: MoneyStr


class AppliedCouponOut(BaseModel):
    code: str
    discount_type: str
    discount_value: MoneyStr
    discount_amount: MoneyStr


class PriceCalculationResponse(BaseModel):
    lines: list[PriceLineOut]
    delivery_type: str
    subtotal: MoneyStr
    express_surcharge: MoneyStr
    express_surcharge_percent: MoneyStr
    delivery_charge: MoneyStr
    free_delivery_threshold: MoneyStr
    discount: MoneyStr
    coupon: AppliedCouponOut | None = None
    coupon_message: str | None = None
    tax_rate: MoneyStr
    tax_amount: MoneyStr
    total: MoneyStr
    currency: str = "INR"
    min_order_required: MoneyStr
    min_order_ok: bool
    estimated_turnaround_hours: int


class ServiceAreaCheckResponse(BaseModel):
    pincode: str
    serviceable: bool
    area_name: str | None = None
    city: str | None = None
    state: str | None = None
    delivery_charge_override: MoneyStr | None = None
