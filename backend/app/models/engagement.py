"""Reviews, support tickets, notifications, audit logs, settings, and public content."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    BigIntPK,
    BigIntUnsigned,
    CreatedAtMixin,
    IntPK,
    TimestampMixin,
)
from app.models.enums import ContactStatus, TicketCategory, TicketPriority, TicketStatus

_INNODB = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_0900_ai_ci"}


class Review(TimestampMixin, Base):
    __tablename__ = "reviews"
    __table_args__ = (
        Index("ix_reviews_customer_id", "customer_id"),
        Index("ix_reviews_is_published", "is_published"),
        CheckConstraint("rating >= 1 AND rating <= 5", name="rating_between_1_and_5"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    order_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("orders.id"), unique=True, nullable=False
    )
    customer_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    rating: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    comment: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)


class SupportTicket(TimestampMixin, Base):
    __tablename__ = "support_tickets"
    __table_args__ = (
        Index("ix_support_tickets_customer_id", "customer_id"),
        Index("ix_support_tickets_status", "status"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    ticket_number: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    order_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("orders.id", ondelete="SET NULL"), nullable=True
    )
    subject: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(30), default=TicketCategory.GENERAL, nullable=False)
    priority: Mapped[str] = mapped_column(String(10), default=TicketPriority.MEDIUM, nullable=False)
    status: Mapped[str] = mapped_column(String(15), default=TicketStatus.OPEN, nullable=False)
    assigned_to_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    messages: Mapped[list["TicketMessage"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", order_by="TicketMessage.created_at"
    )


class TicketMessage(CreatedAtMixin, Base):
    __tablename__ = "ticket_messages"
    __table_args__ = (
        Index("ix_ticket_messages_ticket_id", "ticket_id"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    ticket_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False
    )
    sender_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey("users.id"), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_internal: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)

    ticket: Mapped["SupportTicket"] = relationship(back_populates="messages")


class Notification(CreatedAtMixin, Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_user_read", "user_id", "is_read"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    user_id: Mapped[int] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(String(500), nullable=False)
    link: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)


class AuditLog(CreatedAtMixin, Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_entity", "entity_type", "entity_id"),
        Index("ix_audit_logs_created_at", "created_at"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    actor_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False)
    entity_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)


class ApplicationSetting(TimestampMixin, Base):
    __tablename__ = "application_settings"
    __table_args__ = (_INNODB,)

    id: Mapped[IntPK]
    key: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    value: Mapped[Any] = mapped_column(JSON, nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    updated_by_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class Banner(TimestampMixin, Base):
    __tablename__ = "banners"
    __table_args__ = (_INNODB,)

    id: Mapped[IntPK]
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    subtitle: Mapped[str | None] = mapped_column(String(255), nullable=True)
    cta_text: Mapped[str | None] = mapped_column(String(60), nullable=True)
    cta_link: Mapped[str | None] = mapped_column(String(255), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)


class Faq(TimestampMixin, Base):
    __tablename__ = "faqs"
    __table_args__ = (_INNODB,)

    id: Mapped[IntPK]
    question: Mapped[str] = mapped_column(String(255), nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="General", nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)


class ContactMessage(TimestampMixin, Base):
    __tablename__ = "contact_messages"
    __table_args__ = (
        Index("ix_contact_messages_status", "status"),
        _INNODB,
    )

    id: Mapped[BigIntPK]
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(15), nullable=False)
    subject: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=ContactStatus.NEW, nullable=False)


class NewsletterSubscriber(TimestampMixin, Base):
    __tablename__ = "newsletter_subscribers"
    __table_args__ = (_INNODB,)

    id: Mapped[BigIntPK]
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
