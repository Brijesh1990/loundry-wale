"""Phase 6 automated tests: addresses, pickup slots, idempotent bookings, cancellations, dashboard."""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select

from app.models import Coupon, Notification, Order, OrderStatusHistory, PickupSlot, ServicePrice
from app.models.enums import OrderStatus, RoleCode


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create_address(client, headers: dict[str, str], *, pincode: str = "560102", label: str = "home") -> dict:
    res = client.post(
        "/api/v1/addresses",
        headers=headers,
        json={
            "label": label,
            "contact_name": "Meera Iyer",
            "contact_phone": "9845012345",
            "line1": "Flat 402, Palm Grove Residency",
            "line2": "27th Main, HSR Layout",
            "landmark": "Near BDA Complex",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": pincode,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


# ---------------------------------------------------------------------------
# Address book CRUD & ownership
# ---------------------------------------------------------------------------
def test_address_crud_defaults_and_ownership(client, create_user_with_role):
    cust1 = create_user_with_role(RoleCode.CUSTOMER, email="addr1@example.com")
    cust2 = create_user_with_role(RoleCode.CUSTOMER, email="addr2@example.com")
    h1 = _login_headers(client, cust1.email)
    h2 = _login_headers(client, cust2.email)

    a1 = _create_address(client, h1, pincode="560102", label="home")
    assert a1["is_default"] is True
    assert a1["is_serviceable"] is True
    assert a1["contact_phone"] == "+919845012345"

    a2 = _create_address(client, h1, pincode="800001", label="work")
    assert a2["is_default"] is False
    assert a2["is_serviceable"] is False

    # Set a2 as default
    set_def = client.post(f"/api/v1/addresses/{a2['id']}/default", headers=h1)
    assert set_def.status_code == 200
    assert set_def.json()["is_default"] is True

    # Customer 2 cannot modify or delete Customer 1's address
    assert client.patch(f"/api/v1/addresses/{a1['id']}", headers=h2, json={"city": "Hack"}).status_code == 404
    assert client.delete(f"/api/v1/addresses/{a1['id']}", headers=h2).status_code == 404

    # Deleting current default promotes the remaining address
    assert client.delete(f"/api/v1/addresses/{a2['id']}", headers=h1).status_code == 204
    remaining = client.get("/api/v1/addresses", headers=h1).json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == a1["id"]
    assert remaining[0]["is_default"] is True


# ---------------------------------------------------------------------------
# Pickup slots
# ---------------------------------------------------------------------------
def test_pickup_slots_listing(client):
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    res = client.get("/api/v1/slots", params={"date": tomorrow})
    assert res.status_code == 200
    slots = res.json()
    assert len(slots) == 5
    assert all(s["capacity"] == 10 and s["available"] == 10 and s["is_full"] is False for s in slots)

    yesterday = (date.today() - timedelta(days=1)).isoformat()
    past = client.get("/api/v1/slots", params={"date": yesterday})
    assert past.status_code == 200
    assert past.json() == []


# ---------------------------------------------------------------------------
# Transactional booking, idempotency, slot capacity, coupon & cancellation
# ---------------------------------------------------------------------------
def test_booking_creation_idempotency_and_dashboard(client, create_user_with_role, db_session):
    cust = create_user_with_role(RoleCode.CUSTOMER, email="book1@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="bookadmin@example.com")
    other = create_user_with_role(RoleCode.CUSTOMER, email="othercust@example.com")
    h_cust = _login_headers(client, cust.email)
    h_admin = _login_headers(client, admin.email)
    h_other = _login_headers(client, other.email)

    addr = _create_address(client, h_cust, pincode="560102")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[0]["id"]
    blazer = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket"))
    assert blazer is not None

    payload = {
        "items": [{"service_price_id": blazer.id, "quantity": 2}],
        "address_id": addr["id"],
        "pickup_slot_id": slot_id,
        "delivery_type": "standard",
        "special_instructions": "Please hang blazers cleanly",
        "coupon_code": "WELCOME20",
        "payment_method": "cod",
    }

    # Create booking
    res1 = client.post(
        "/api/v1/bookings",
        headers={**h_cust, "Idempotency-Key": "idem-key-001"},
        json=payload,
    )
    assert res1.status_code == 201, res1.text
    b1 = res1.json()
    assert b1["booking_number"].startswith("LW-")
    assert b1["order"]["order_number"].startswith("ORD-")
    assert b1["order"]["status"] == OrderStatus.BOOKING_CONFIRMED
    assert b1["subtotal"] == "498.00"
    assert b1["discount_amount"] == "99.60"
    assert b1["can_cancel"] is True

    # Retry with same Idempotency-Key returns same booking (200) without double booking slot!
    res2 = client.post(
        "/api/v1/bookings",
        headers={**h_cust, "Idempotency-Key": "idem-key-001"},
        json=payload,
    )
    assert res2.status_code == 200
    assert res2.json()["id"] == b1["id"]
    assert res2.json()["booking_number"] == b1["booking_number"]

    slot_row = db_session.get(PickupSlot, slot_id)
    assert slot_row.booked_count == 1
    coupon_row = db_session.scalar(select(Coupon).where(Coupon.code == "WELCOME20"))
    assert coupon_row.used_count == 1

    # OrderStatusHistory & Notification created atomically
    history = db_session.scalars(
        select(OrderStatusHistory).where(OrderStatusHistory.order_id == b1["order"]["id"])
    ).all()
    assert len(history) == 1
    assert history[0].to_status == OrderStatus.BOOKING_CONFIRMED

    notifs = db_session.scalars(select(Notification).where(Notification.user_id == cust.id)).all()
    assert len(notifs) == 1

    # Access control: other customer gets 403, admin gets 200
    assert client.get(f"/api/v1/bookings/{b1['id']}", headers=h_other).status_code == 403
    assert client.get(f"/api/v1/bookings/{b1['id']}", headers=h_admin).status_code == 200

    # Customer dashboard reflects live DB totals
    dash = client.get("/api/v1/customer/dashboard", headers=h_cust)
    assert dash.status_code == 200, dash.text
    d = dash.json()
    assert d["total_bookings"] == 1
    assert d["active_orders"] == 1
    assert d["pending_payments_count"] == 1
    assert d["pending_payments_amount"] == b1["total_amount"]
    assert d["upcoming_pickup"]["booking_number"] == b1["booking_number"]
    assert len(d["recent_bookings"]) == 1


def test_booking_validation_guards_slot_full_pincode_and_min_order(client, create_user_with_role, db_session):
    cust = create_user_with_role(RoleCode.CUSTOMER, email="guard@example.com")
    headers = _login_headers(client, cust.email)

    good_addr = _create_address(client, headers, pincode="560102")
    bad_addr = _create_address(client, headers, pincode="800001")

    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[1]["id"]
    shirt = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Shirt / T-Shirt"))
    assert shirt is not None

    # Unserviceable pincode rejected
    unserv = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-unserv"},
        json={
            "items": [{"service_price_id": shirt.id, "quantity": 10}],
            "address_id": bad_addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert unserv.status_code == 400
    assert unserv.json()["code"] == "PINCODE_NOT_SERVICEABLE"

    # Below minimum order (1 shirt = ₹25 < ₹199) rejected
    min_err = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-min"},
        json={
            "items": [{"service_price_id": shirt.id, "quantity": 1}],
            "address_id": good_addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert min_err.status_code == 400
    assert min_err.json()["code"] == "MIN_ORDER_NOT_MET"

    # Set slot capacity to 1 -> first booking succeeds, second gets 409 SLOT_FULL
    slot_row = db_session.get(PickupSlot, slot_id)
    slot_row.capacity = 1
    db_session.commit()

    first = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-slot-1"},
        json={
            "items": [{"service_price_id": shirt.id, "quantity": 10}],
            "address_id": good_addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert first.status_code == 201

    second = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-slot-2"},
        json={
            "items": [{"service_price_id": shirt.id, "quantity": 10}],
            "address_id": good_addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert second.status_code == 409
    assert second.json()["code"] == "SLOT_FULL"


def test_cancellation_releases_slot_and_coupon_and_blocks_after_pickup(
    client, create_user_with_role, db_session
):
    cust = create_user_with_role(RoleCode.CUSTOMER, email="cancel@example.com")
    headers = _login_headers(client, cust.email)
    addr = _create_address(client, headers, pincode="560102")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[2]["id"]
    blazer = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket"))
    assert blazer is not None

    created = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-cancel-1"},
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 2}],
            "address_id": addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "coupon_code": "WELCOME20",
            "payment_method": "cod",
        },
    )
    assert created.status_code == 201
    booking_id = created.json()["id"]

    # Cancel before pickup -> releases slot + coupon
    cancelled = client.post(
        f"/api/v1/bookings/{booking_id}/cancel",
        headers=headers,
        json={"reason": "Travelling out of town"},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert cancelled.json()["order"]["status"] == OrderStatus.CANCELLED
    assert cancelled.json()["can_cancel"] is False

    db_session.expire_all()
    assert db_session.get(PickupSlot, slot_id).booked_count == 0
    assert db_session.scalar(select(Coupon).where(Coupon.code == "WELCOME20")).used_count == 0

    # Book again (WELCOME20 works again!) and advance order to picked_up -> cancel now rejected!
    second = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": "k-cancel-2"},
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 2}],
            "address_id": addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "coupon_code": "WELCOME20",
            "payment_method": "cod",
        },
    )
    assert second.status_code == 201
    b2_id = second.json()["id"]
    order2 = db_session.get(Order, second.json()["order"]["id"])
    order2.status = OrderStatus.PICKED_UP
    db_session.commit()

    blocked = client.post(
        f"/api/v1/bookings/{b2_id}/cancel",
        headers=headers,
        json={"reason": "Too late"},
    )
    assert blocked.status_code == 400
    assert blocked.json()["code"] == "CANNOT_CANCEL_AFTER_PICKUP"
