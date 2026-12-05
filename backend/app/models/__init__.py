"""SQLAlchemy 2.x models package.

Every model is imported here so ``Base.metadata`` contains all 33 tables for
Alembic migrations and schema inspection.
"""

from app.models.auth import (
    PasswordResetToken,
    Permission,
    RefreshToken,
    Role,
    RolePermission,
    StaffProfile,
    User,
    UserAddress,
)
from app.models.base import Base, CreatedAtMixin, SoftDeleteMixin, TimestampMixin
from app.models.booking import (
    Booking,
    BookingItem,
    Order,
    OrderAssignment,
    OrderStatusHistory,
)
from app.models.catalog import (
    PickupSlot,
    Service,
    ServiceArea,
    ServiceCategory,
    ServicePrice,
)
from app.models.engagement import (
    ApplicationSetting,
    AuditLog,
    Banner,
    ContactMessage,
    Faq,
    NewsletterSubscriber,
    Notification,
    Review,
    SupportTicket,
    TicketMessage,
)
from app.models.media import MediaFile
from app.models.payment import Coupon, CouponUsage, Payment, PaymentEvent

__all__ = [
    "ApplicationSetting",
    "AuditLog",
    "Banner",
    "Base",
    "Booking",
    "BookingItem",
    "ContactMessage",
    "Coupon",
    "CouponUsage",
    "CreatedAtMixin",
    "Faq",
    "MediaFile",
    "NewsletterSubscriber",
    "Notification",
    "Order",
    "OrderAssignment",
    "OrderStatusHistory",
    "PasswordResetToken",
    "Payment",
    "PaymentEvent",
    "Permission",
    "PickupSlot",
    "RefreshToken",
    "Review",
    "Role",
    "RolePermission",
    "Service",
    "ServiceArea",
    "ServiceCategory",
    "ServicePrice",
    "SoftDeleteMixin",
    "StaffProfile",
    "SupportTicket",
    "TicketMessage",
    "TimestampMixin",
    "User",
    "UserAddress",
]
