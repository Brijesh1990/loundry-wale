"""Pydantic v2 schemas for order management, tracking timelines, assignments, staff & operator APIs."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.enums import AssignmentType, OrderStatus
from app.schemas.booking import BookingItemOut, PickupSlotOut
from app.schemas.catalog import MoneyStr


class OrderHistoryItemOut(BaseModel):
    id: int
    from_status: str | None
    to_status: str
    changed_by_name: str | None = None
    note: str | None = None
    is_internal: bool = False
    created_at: datetime


class OrderAssignmentOut(BaseModel):
    id: int
    order_id: int
    staff_id: int
    staff_name: str
    staff_phone: str
    staff_role: str
    assignment_type: str
    status: str
    accepted_at: datetime | None = None
    completed_at: datetime | None = None
    notes: str | None = None
    created_at: datetime


class OrderTrackingOut(BaseModel):
    order_id: int
    order_number: str
    booking_id: int
    booking_number: str
    status: str
    payment_status: str
    payment_method: str
    delivery_type: str
    pickup_slot: PickupSlotOut
    address_snapshot: dict[str, Any]
    special_instructions: str | None = None
    estimated_delivery_at: datetime
    picked_up_at: datetime | None = None
    delivered_at: datetime | None = None
    subtotal: MoneyStr
    express_surcharge: MoneyStr
    delivery_charge: MoneyStr
    discount_amount: MoneyStr
    tax_rate: MoneyStr
    tax_amount: MoneyStr
    total_amount: MoneyStr
    assigned_rider_name: str | None = None
    items: list[BookingItemOut]
    timeline: list[OrderHistoryItemOut]


class InvoiceOut(BaseModel):
    invoice_number: str
    issued_at: datetime
    business_name: str
    business_address: str
    business_phone: str
    business_email: str
    order_number: str
    booking_number: str
    customer_name: str
    customer_email: str
    customer_phone: str
    address_snapshot: dict[str, Any]
    payment_method: str
    payment_status: str
    delivery_type: str
    items: list[BookingItemOut]
    subtotal: MoneyStr
    express_surcharge: MoneyStr
    delivery_charge: MoneyStr
    discount_amount: MoneyStr
    tax_rate: MoneyStr
    tax_amount: MoneyStr
    total_amount: MoneyStr
    currency: str = "INR"


class AdminOrderSummaryOut(BaseModel):
    id: int
    order_number: str
    booking_id: int
    booking_number: str
    customer_id: int
    customer_name: str
    customer_phone: str
    status: str
    payment_status: str
    payment_method: str
    delivery_type: str
    total_amount: MoneyStr
    pickup_date: date
    pickup_window: str
    city: str
    pincode: str
    estimated_delivery_at: datetime
    created_at: datetime


class PaginatedAdminOrdersOut(BaseModel):
    items: list[AdminOrderSummaryOut]
    total: int
    page: int
    page_size: int
    pages: int


class AdminOrderDetailOut(BaseModel):
    id: int
    order_number: str
    booking_id: int
    booking_number: str
    customer_id: int
    customer_name: str
    customer_email: str
    customer_phone: str
    status: str
    payment_status: str
    payment_method: str
    delivery_type: str
    inspection_notes: str | None = None
    special_instructions: str | None = None
    address_snapshot: dict[str, Any]
    pickup_slot: PickupSlotOut
    subtotal: MoneyStr
    express_surcharge: MoneyStr
    delivery_charge: MoneyStr
    discount_amount: MoneyStr
    tax_rate: MoneyStr
    tax_amount: MoneyStr
    total_amount: MoneyStr
    picked_up_at: datetime | None = None
    delivered_at: datetime | None = None
    estimated_delivery_at: datetime
    created_at: datetime
    items: list[BookingItemOut]
    assignments: list[OrderAssignmentOut]
    history: list[OrderHistoryItemOut]
    next_statuses: list[str]


class StaffOptionOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: str


class AssignStaffRequest(BaseModel):
    staff_id: int = Field(..., gt=0)
    assignment_type: AssignmentType
    notes: str | None = Field(default=None, max_length=500)


class OrderStatusUpdateRequest(BaseModel):
    to_status: OrderStatus
    note: str | None = Field(default=None, max_length=500)
    is_internal: bool = False


class OrderNoteRequest(BaseModel):
    note: str = Field(..., min_length=2, max_length=500)


class InspectionNotesRequest(BaseModel):
    inspection_notes: str = Field(..., min_length=2, max_length=2000)


class StaffTaskOut(BaseModel):
    assignment_id: int
    assignment_type: str
    assignment_status: str
    order_id: int
    order_number: str
    booking_number: str
    order_status: str
    payment_method: str
    payment_status: str
    total_amount: MoneyStr
    customer_name: str
    customer_phone: str
    address_snapshot: dict[str, Any]
    pickup_date: date
    pickup_window: str
    special_instructions: str | None = None
    next_statuses: list[str]
    can_collect_cod: bool
    accepted_at: datetime | None = None
    completed_at: datetime | None = None
    notes: str | None = None


class StaffDashboardOut(BaseModel):
    assigned_pickups: int
    assigned_deliveries: int
    pending_tasks: int
    completed_tasks: int


class OperatorDashboardOut(BaseModel):
    received_at_facility: int
    inspection_in_progress: int
    washing: int
    drying: int
    ironing: int
    quality_check: int
    ready_for_delivery: int
    total_in_facility: int


class OperatorOrderOut(BaseModel):
    order_id: int
    order_number: str
    booking_number: str
    status: str
    delivery_type: str
    inspection_notes: str | None = None
    special_instructions: str | None = None
    estimated_delivery_at: datetime
    items: list[BookingItemOut]
    next_statuses: list[str]
