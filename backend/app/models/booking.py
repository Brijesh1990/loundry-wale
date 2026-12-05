"""Bookings, frozen line items, orders, status audit history, and staff assignments."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    BigIntPK,
    BigIntUnsigned,
    CreatedAtMixin,
    IntUnsigned,
    Money,
    Percent,
    TimestampMixin,
)
from app.models.enums import (
    AssignmentStatus,
    BookingStatus,
    DeliveryType,
    OrderPaymentStatus,
    OrderStatus,
    PaymentMethod,
)

_INNODB = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_0900_ai_ci"}


class Booking(TimestampMixin, Base):
    __tablename__ = "bookings"
    __table_args__ = (
        UniqueConstraint("customer_id", "idempotency_key", name="uq_bookings_customer_idempotency"),
        Index("ix_bookings_customer_id", "customer_id"),
        Index("ix_bookings_pickup_slot_id", "pickup_slot_id"),
        Index("ix_bookings_created_at", "created_at"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    booking_number: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    address_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("user_addresses.id"), nullable=False)
    address_snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    pickup_slot_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("pickup_slots.id"), nullable=False)
    delivery_type: Mapped[str] = mapped_column(String(10), default=DeliveryType.STANDARD, nullable=False)
    special_instructions: Mapped[str | None] = mapped_column(String(500), nullable=True)
    coupon_id: Mapped[int | None] = mapped_column(
        IntUnsigned, ForeignKey("coupons.id", ondelete="SET NULL"), nullable=True
    )
    subtotal: Mapped[Money]
    express_surcharge: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    delivery_charge: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    discount_amount: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    tax_rate: Mapped[Percent] = mapped_column(
        Numeric(5, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    tax_amount: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    total_amount: Mapped[Money]
    payment_method: Mapped[str] = mapped_column(String(10), default=PaymentMethod.COD, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=BookingStatus.CONFIRMED, nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), nullable=False)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    cancellation_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    estimated_delivery_at: Mapped[datetime] = mapped_column(DateTime(timezone=False), nullable=False)

    items: Mapped[list["BookingItem"]] = relationship(
        back_populates="booking", cascade="all, delete-orphan"
    )
    order: Mapped["Order | None"] = relationship(back_populates="booking", uselist=False)


class BookingItem(Base):
    __tablename__ = "booking_items"
    __table_args__ = (
        Index("ix_booking_items_booking_id", "booking_id"),
        CheckConstraint("quantity > 0", name="quantity_positive"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    booking_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False
    )
    service_id: Mapped[int] = mapped_column(IntUnsigned, ForeignKey("services.id"), nullable=False)
    service_price_id: Mapped[int] = mapped_column(
        IntUnsigned, ForeignKey("service_prices.id"), nullable=False
    )
    service_name: Mapped[str] = mapped_column(String(120), nullable=False)
    item_name: Mapped[str] = mapped_column(String(80), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    unit_price: Mapped[Money]
    quantity: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False)
    line_total: Mapped[Money]

    booking: Mapped["Booking"] = relationship(back_populates="items")


class Order(TimestampMixin, Base):
    __tablename__ = "orders"
    __table_args__ = (
        Index("ix_orders_customer_id", "customer_id"),
        Index("ix_orders_status_created", "status", "created_at"),
        Index("ix_orders_payment_status", "payment_status"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    order_number: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    booking_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("bookings.id"), unique=True, nullable=False
    )
    customer_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), default=OrderStatus.BOOKING_CONFIRMED, nullable=False
    )
    payment_status: Mapped[str] = mapped_column(
        String(20), default=OrderPaymentStatus.PENDING, nullable=False
    )
    inspection_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    picked_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    estimated_delivery_at: Mapped[datetime] = mapped_column(DateTime(timezone=False), nullable=False)

    booking: Mapped["Booking"] = relationship(back_populates="order", lazy="joined")
    status_history: Mapped[list["OrderStatusHistory"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", order_by="OrderStatusHistory.created_at"
    )
    assignments: Mapped[list["OrderAssignment"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )


class OrderStatusHistory(CreatedAtMixin, Base):
    __tablename__ = "order_status_history"
    __table_args__ = (
        Index("ix_order_status_history_order_created", "order_id", "created_at"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    order_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False
    )
    from_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    to_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_by_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_internal: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)

    order: Mapped["Order"] = relationship(back_populates="status_history")


class OrderAssignment(TimestampMixin, Base):
    __tablename__ = "order_assignments"
    __table_args__ = (
        Index("ix_order_assignments_order_id", "order_id"),
        Index("ix_order_assignments_staff_status", "staff_id", "status"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    order_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False
    )
    staff_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    assignment_type: Mapped[str] = mapped_column(String(10), nullable=False)
    status: Mapped[str] = mapped_column(String(12), default=AssignmentStatus.ASSIGNED, nullable=False)
    assigned_by_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    order: Mapped["Order"] = relationship(back_populates="assignments")
