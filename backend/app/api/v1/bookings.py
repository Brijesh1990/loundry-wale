"""Customer address book, pickup slots, booking creation/cancellation, and dashboard endpoints."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Header, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip, rate_limit
from app.dependencies.auth import get_current_user, require_roles
from app.models import User
from app.models.enums import RoleCode
from app.schemas.booking import (
    AddressCreate,
    AddressOut,
    AddressUpdate,
    BookingCancelRequest,
    BookingCreateRequest,
    BookingDetailOut,
    CustomerDashboardOut,
    PaginatedBookingsOut,
    PickupSlotOut,
)
from app.services import booking_service

router = APIRouter(tags=["Addresses, Slots & Bookings"])
_customer_only = require_roles(RoleCode.CUSTOMER)


# --- Customer Address Book -------------------------------------------------
@router.get("/addresses", response_model=list[AddressOut], summary="List saved pickup addresses")
def list_addresses(
    current_user: User = Depends(_customer_only), db: Session = Depends(get_db)
) -> list[AddressOut]:
    return booking_service.list_addresses(db, current_user)


@router.post("/addresses", response_model=AddressOut, status_code=status.HTTP_201_CREATED)
def create_address(
    payload: AddressCreate,
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> AddressOut:
    return booking_service.create_address(db, current_user, payload)


@router.patch("/addresses/{address_id}", response_model=AddressOut)
def update_address(
    address_id: int,
    payload: AddressUpdate,
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> AddressOut:
    return booking_service.update_address(db, current_user, address_id, payload)


@router.post("/addresses/{address_id}/default", response_model=AddressOut)
def set_default_address(
    address_id: int,
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> AddressOut:
    return booking_service.set_default_address(db, current_user, address_id)


@router.delete("/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(
    address_id: int,
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> None:
    booking_service.delete_address(db, current_user, address_id)


# --- Pickup Slots ----------------------------------------------------------
@router.get("/slots", response_model=list[PickupSlotOut], summary="List available pickup slots")
def list_pickup_slots(
    slot_date: date | None = Query(default=None, alias="date"),
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
    db: Session = Depends(get_db),
) -> list[PickupSlotOut]:
    return booking_service.list_available_slots(
        db, slot_date=slot_date, from_date=from_date, to_date=to_date
    )


# --- Bookings --------------------------------------------------------------
@router.post(
    "/bookings",
    response_model=BookingDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(20, 60, scope="booking_create"))],
    summary="Create a laundry booking transactionally (idempotent via Idempotency-Key)",
)
def create_booking(
    payload: BookingCreateRequest,
    request: Request,
    response: Response,
    idempotency_key: str = Header(..., alias="Idempotency-Key"),
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    detail, created = booking_service.create_booking(
        db,
        current_user,
        payload,
        idempotency_key=idempotency_key,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    if not created:
        response.status_code = status.HTTP_200_OK
    return detail


@router.get("/bookings", response_model=PaginatedBookingsOut, summary="List customer's bookings")
def list_my_bookings(
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> PaginatedBookingsOut:
    return booking_service.list_my_bookings(
        db, current_user, status_filter=status_filter, page=page, page_size=page_size
    )


@router.get("/bookings/{booking_id}", response_model=BookingDetailOut, summary="Get booking details")
def get_booking_detail(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    return booking_service.get_booking_detail(db, current_user, booking_id)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingDetailOut, summary="Cancel booking before pickup")
def cancel_booking(
    booking_id: int,
    payload: BookingCancelRequest,
    request: Request,
    current_user: User = Depends(_customer_only),
    db: Session = Depends(get_db),
) -> BookingDetailOut:
    return booking_service.cancel_booking(
        db,
        current_user,
        booking_id,
        payload,
        ip_address=client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )


# --- Customer Dashboard ----------------------------------------------------
@router.get("/customer/dashboard", response_model=CustomerDashboardOut, summary="Customer dashboard KPIs & recent bookings")
def read_customer_dashboard(
    current_user: User = Depends(_customer_only), db: Session = Depends(get_db)
) -> CustomerDashboardOut:
    return booking_service.get_customer_dashboard(db, current_user)
