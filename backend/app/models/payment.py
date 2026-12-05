"""Coupons, coupon usages, payments (zero card storage), and idempotent webhook events."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CHAR,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    BigIntPK,
    BigIntUnsigned,
    CreatedAtMixin,
    IntPK,
    IntUnsigned,
    Money,
    SoftDeleteMixin,
    TimestampMixin,
)
from app.models.enums import DiscountType, PaymentMethod, PaymentRecordStatus

_INNODB = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_0900_ai_ci"}


class Coupon(TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "coupons"
    __table_args__ = (
        CheckConstraint("discount_value > 0", name="discount_value_positive"),
        CheckConstraint("used_count >= 0", name="used_count_non_negative"),
        _INNODB,
    )

    id: Mapped[IntPK]
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    discount_type: Mapped[str] = mapped_column(String(10), default=DiscountType.PERCENT, nullable=False)
    discount_value: Mapped[Money]
    max_discount: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    min_order_amount: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=False), nullable=False)
    valid_until: Mapped[datetime] = mapped_column(DateTime(timezone=False), nullable=False)
    usage_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    per_user_limit: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)
    used_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)


class CouponUsage(CreatedAtMixin, Base):
    __tablename__ = "coupon_usages"
    __table_args__ = (
        Index("ix_coupon_usages_coupon_user", "coupon_id", "user_id"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    coupon_id: Mapped[int] = mapped_column(IntUnsigned, ForeignKey("coupons.id"), nullable=False)
    user_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    booking_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("bookings.id"), unique=True, nullable=False
    )
    discount_amount: Mapped[Money]


class Payment(TimestampMixin, Base):
    """Payment transaction record. Never stores card numbers, CVVs, or UPI PINs."""

    __tablename__ = "payments"
    __table_args__ = (
        Index("ix_payments_order_id", "order_id"),
        Index("ix_payments_customer_id", "customer_id"),
        Index("ix_payments_status", "status"),
        CheckConstraint("amount >= 0", name="amount_non_negative"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    order_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("orders.id"), nullable=False)
    customer_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    method: Mapped[str] = mapped_column(String(10), default=PaymentMethod.ONLINE, nullable=False)
    gateway: Mapped[str | None] = mapped_column(String(20), nullable=True)
    gateway_order_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    gateway_payment_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    amount: Mapped[Money]
    currency: Mapped[str] = mapped_column(CHAR(3), default="INR", server_default="INR", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=PaymentRecordStatus.CREATED, nullable=False)
    refund_amount: Mapped[Money] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    gateway_refund_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    collected_by_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    events: Mapped[list["PaymentEvent"]] = relationship(back_populates="payment")


class PaymentEvent(CreatedAtMixin, Base):
    """Idempotent log of Razorpay webhook / verification events."""

    __tablename__ = "payment_events"
    __table_args__ = (
        Index("ix_payment_events_payment_id", "payment_id"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    payment_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("payments.id", ondelete="SET NULL"), nullable=True
    )
    gateway_event_id: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    signature_valid: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)

    payment: Mapped["Payment | None"] = relationship(back_populates="events")
