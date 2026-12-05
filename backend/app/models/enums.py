"""Shared domain enumerations stored as VARCHAR columns in MySQL."""

from __future__ import annotations

from enum import StrEnum


class RoleCode(StrEnum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    CUSTOMER = "customer"
    DELIVERY_STAFF = "delivery_staff"
    LAUNDRY_OPERATOR = "laundry_operator"


class AddressLabel(StrEnum):
    HOME = "home"
    WORK = "work"
    OTHER = "other"


class PricingUnit(StrEnum):
    PER_PIECE = "per_piece"
    PER_KG = "per_kg"
    PER_PAIR = "per_pair"
    PER_SQFT = "per_sqft"


class ItemUnit(StrEnum):
    PIECE = "piece"
    KG = "kg"
    PAIR = "pair"
    SQFT = "sqft"


class DeliveryType(StrEnum):
    STANDARD = "standard"
    EXPRESS = "express"


class PaymentMethod(StrEnum):
    COD = "cod"
    ONLINE = "online"


class BookingStatus(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    COMPLETED = "completed"


class OrderStatus(StrEnum):
    BOOKING_CONFIRMED = "booking_confirmed"
    PICKUP_ASSIGNED = "pickup_assigned"
    PICKED_UP = "picked_up"
    RECEIVED_AT_FACILITY = "received_at_facility"
    INSPECTION_IN_PROGRESS = "inspection_in_progress"
    WASHING = "washing"
    DRYING = "drying"
    IRONING = "ironing"
    QUALITY_CHECK = "quality_check"
    READY_FOR_DELIVERY = "ready_for_delivery"
    OUT_FOR_DELIVERY = "out_for_delivery"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class OrderPaymentStatus(StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUND_PENDING = "refund_pending"
    REFUNDED = "refunded"


class AssignmentType(StrEnum):
    PICKUP = "pickup"
    DELIVERY = "delivery"
    PROCESSING = "processing"


class AssignmentStatus(StrEnum):
    ASSIGNED = "assigned"
    ACCEPTED = "accepted"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PaymentRecordStatus(StrEnum):
    CREATED = "created"
    CAPTURED = "captured"
    FAILED = "failed"
    REFUND_PENDING = "refund_pending"
    REFUNDED = "refunded"


class DiscountType(StrEnum):
    PERCENT = "percent"
    FIXED = "fixed"


class TicketCategory(StrEnum):
    ORDER = "order"
    PAYMENT = "payment"
    DAMAGE = "damage"
    GENERAL = "general"


class TicketPriority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class TicketStatus(StrEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"


class ContactStatus(StrEnum):
    NEW = "new"
    READ = "read"
    REPLIED = "replied"
    ARCHIVED = "archived"
