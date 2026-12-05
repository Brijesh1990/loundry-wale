"""Service catalog, configurable INR pricing, pickup slots, and serviceable pincodes."""

from __future__ import annotations

from datetime import date, time
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CHAR,
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    BigIntPK,
    BigIntUnsigned,
    IntPK,
    IntUnsigned,
    Money,
    SoftDeleteMixin,
    TimestampMixin,
)
from app.models.enums import ItemUnit, PricingUnit

_INNODB = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_0900_ai_ci"}


class ServiceCategory(TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "service_categories"
    __table_args__ = (_INNODB,)

    id: Mapped[IntPK]
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(90), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    icon: Mapped[str | None] = mapped_column(String(50), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)

    services: Mapped[list["Service"]] = relationship(back_populates="category")


class Service(TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "services"
    __table_args__ = (
        Index("ix_services_category_active", "category_id", "is_active"),
        _INNODB,
    )

    id: Mapped[IntPK]
    category_id: Mapped[int] = mapped_column(
        IntUnsigned, ForeignKey("service_categories.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(140), unique=True, nullable=False)
    short_description: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_media_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("media_files.id", ondelete="SET NULL"), nullable=True
    )
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    pricing_unit: Mapped[str] = mapped_column(String(20), default=PricingUnit.PER_PIECE, nullable=False)
    min_order_amount: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    turnaround_hours_standard: Mapped[int] = mapped_column(
        SmallInteger, default=48, server_default="48", nullable=False
    )
    turnaround_hours_express: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    is_express_available: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="0", nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)

    category: Mapped["ServiceCategory"] = relationship(back_populates="services", lazy="joined")
    prices: Mapped[list["ServicePrice"]] = relationship(
        back_populates="service", cascade="all, delete-orphan", order_by="ServicePrice.sort_order"
    )


class ServicePrice(TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "service_prices"
    __table_args__ = (
        UniqueConstraint("service_id", "item_name", name="uq_service_prices_service_item"),
        CheckConstraint("unit_price > 0", name="unit_price_positive"),
        _INNODB,
    )

    id: Mapped[IntPK]
    service_id: Mapped[int] = mapped_column(
        IntUnsigned, ForeignKey("services.id", ondelete="CASCADE"), nullable=False
    )
    item_name: Mapped[str] = mapped_column(String(80), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), default=ItemUnit.PIECE, nullable=False)
    unit_price: Mapped[Money]
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)

    service: Mapped["Service"] = relationship(back_populates="prices")


class PickupSlot(TimestampMixin, Base):
    __tablename__ = "pickup_slots"
    __table_args__ = (
        UniqueConstraint("slot_date", "start_time", name="uq_pickup_slots_date_start"),
        Index("ix_pickup_slots_date_active", "slot_date", "is_active"),
        CheckConstraint("capacity > 0", name="capacity_positive"),
        CheckConstraint("booked_count >= 0", name="booked_count_non_negative"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    slot_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    capacity: Mapped[int] = mapped_column(SmallInteger, default=10, server_default="10", nullable=False)
    booked_count: Mapped[int] = mapped_column(SmallInteger, default=0, server_default="0", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)


class ServiceArea(TimestampMixin, Base):
    __tablename__ = "service_areas"
    __table_args__ = (_INNODB,)

    id: Mapped[IntPK]
    pincode: Mapped[str] = mapped_column(CHAR(6), unique=True, nullable=False)
    area_name: Mapped[str] = mapped_column(String(120), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    delivery_charge_override: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
