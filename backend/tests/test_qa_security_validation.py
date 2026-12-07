"""Phase 11 QA suite: validation errors, SQLi/XSS security, IDOR isolation & DB consistency."""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select

from app.core.config import get_settings
from app.models import Coupon, PickupSlot, ServicePrice
from app.models.enums import RoleCode


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create_customer_booking(client, headers: dict[str, str], db_session, *, key: str, coupon: str | None = None) -> dict:
    addr = client.post(
        "/api/v1/addresses",
        headers=headers,
        json={
            "label": "home",
            "contact_name": "<script>alert('xss')</script> Aarav",
            "contact_phone": "9845077111",
            "line1": "101 MG Road <b>Suite</b>",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560034",
        },
    ).json()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[0]["id"]
    blazer = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket")
    )
    body = {
        "items": [{"service_price_id": blazer.id, "quantity": 2}],
        "address_id": addr["id"],
        "pickup_slot_id": slot_id,
        "delivery_type": "standard",
        "payment_method": "cod",
    }
    if coupon:
        body["coupon_code"] = coupon
    res = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": key},
        json=body,
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_structured_validation_errors_across_forms_and_tampering(client, db_session, create_user_with_role):
    settings = get_settings()
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    # 1. Invalid Indian phone & weak password on registration
    bad_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bad User",
            "email": "bad@example.com",
            "phone": "1234567890",
            "password": "weak",
        },
    )
    assert bad_reg.status_code == 422
    assert bad_reg.json()["code"] == "VALIDATION_ERROR"

    # 2. Invalid 6-digit pincode on public service area checker
    bad_pin = client.get("/api/v1/public/service-areas/check", params={"pincode": "000123"})
    assert bad_pin.status_code == 422

    # 3. Price calculator rejects client-supplied price/total tampering (extra='forbid')
    blazer = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket")
    )
    tampered = client.post(
        "/api/v1/pricing/calculate",
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 1, "unit_price": "1.00"}],
            "delivery_type": "standard",
        },
    )
    assert tampered.status_code == 422

    # 4. Zero/negative quantity rejected
    bad_qty = client.post(
        "/api/v1/pricing/calculate",
        json={"items": [{"service_price_id": blazer.id, "quantity": 0}], "delivery_type": "standard"},
    )
    assert bad_qty.status_code == 422

    # 5. Admin coupon rejects >100% percentage and inverted date range
    bad_coupon = client.post(
        "/api/v1/admin/coupons",
        headers=admin_headers,
        json={
            "code": "OVER150",
            "discount_type": "percent",
            "discount_value": "150.00",
            "min_order_amount": "100.00",
            "valid_from": "2026-12-10T00:00:00",
            "valid_until": "2026-12-01T00:00:00",
        },
    )
    assert bad_coupon.status_code == 422


def test_sql_injection_safety_and_html_invoice_xss_escaping(client, db_session, create_user_with_role):
    settings = get_settings()
    customer = create_user_with_role(
        RoleCode.CUSTOMER,
        email="xss.cust@example.com",
        phone="9845077111",
        full_name="<script>alert(1)</script> Aarav",
    )
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    booking = _create_customer_booking(client, cust_headers, db_session, key="qa-xss-1")
    order_id = booking["order"]["id"]

    # Printable HTML invoice must escape all script/HTML tags
    html_res = client.get(f"/api/v1/orders/{order_id}/invoice?format=html", headers=cust_headers)
    assert html_res.status_code == 200
    assert "<script>" not in html_res.text
    assert "&lt;script&gt;" in html_res.text

    # SQL injection strings across search endpoints must never crash or dump unauthorized data
    sqli = "' OR '1'='1'; DROP TABLE users; --"
    for path in [
        "/api/v1/services",
        "/api/v1/admin/orders",
        "/api/v1/admin/customers",
        "/api/v1/admin/bookings",
        "/api/v1/admin/payments",
    ]:
        res = client.get(path, params={"q": sqli}, headers=admin_headers)
        assert res.status_code == 200, f"Failed on {path}: {res.text}"

    # Verify users table still intact after SQLi attempts
    assert client.get("/api/v1/admin/customers", headers=admin_headers).json()["total"] >= 1


def test_cross_customer_idor_isolation_enforced(client, db_session, create_user_with_role):
    cust_a = create_user_with_role(RoleCode.CUSTOMER, email="idor.a@example.com", phone="9845077221")
    cust_b = create_user_with_role(RoleCode.CUSTOMER, email="idor.b@example.com", phone="9845077222")
    headers_a = _login_headers(client, cust_a.email)
    headers_b = _login_headers(client, cust_b.email)

    booking_a = _create_customer_booking(client, headers_a, db_session, key="qa-idor-a")
    booking_id = booking_a["id"]
    order_id = booking_a["order"]["id"]
    addr_id = client.get("/api/v1/addresses", headers=headers_a).json()[0]["id"]
    ticket_a = client.post(
        "/api/v1/tickets",
        headers=headers_a,
        json={"subject": "Private ticket", "category": "general", "message": "Only for A"},
    ).json()

    # Customer B cannot access, cancel, track, invoice, pay, or reply to Customer A's resources
    assert client.get(f"/api/v1/bookings/{booking_id}", headers=headers_b).status_code == 403
    assert (
        client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=headers_b, json={"reason": "hijack"}).status_code
        == 403
    )
    assert client.get(f"/api/v1/orders/{order_id}/tracking", headers=headers_b).status_code == 403
    assert client.get(f"/api/v1/orders/{order_id}/invoice", headers=headers_b).status_code == 403
    assert (
        client.post("/api/v1/payments/razorpay/order", headers=headers_b, json={"order_id": order_id}).status_code
        == 403
    )
    assert (
        client.post(f"/api/v1/orders/{order_id}/review", headers=headers_b, json={"rating": 1}).status_code
        == 403
    )
    assert client.delete(f"/api/v1/addresses/{addr_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/tickets/{ticket_a['id']}", headers=headers_b).status_code == 403
    assert (
        client.post(
            f"/api/v1/tickets/{ticket_a['id']}/messages",
            headers=headers_b,
            json={"message": "intrusion"},
        ).status_code
        == 403
    )


def test_database_consistency_on_cancellation_and_invalid_order_jump(
    client, db_session, create_user_with_role
):
    settings = get_settings()
    customer = create_user_with_role(RoleCode.CUSTOMER, email="consist@example.com", phone="9845077333")
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    booking = _create_customer_booking(
        client, cust_headers, db_session, key="qa-consist-1", coupon="WELCOME20"
    )
    slot_id = booking["pickup_slot"]["id"]
    order_id = booking["order"]["id"]

    # Invalid direct jump from booking_confirmed -> delivered must fail (400)
    bad_jump = client.post(
        f"/api/v1/admin/orders/{order_id}/status",
        headers=admin_headers,
        json={"to_status": "delivered"},
    )
    assert bad_jump.status_code == 400

    slot_before = db_session.get(PickupSlot, slot_id)
    coupon_before = db_session.scalar(select(Coupon).where(Coupon.code == "WELCOME20"))
    booked_before = slot_before.booked_count
    used_before = coupon_before.used_count
    assert booked_before >= 1
    assert used_before >= 1

    # Cancel booking -> releases slot capacity & coupon usage atomically
    cancel_res = client.post(
        f"/api/v1/bookings/{booking['id']}/cancel",
        headers=cust_headers,
        json={"reason": "Change of plans"},
    )
    assert cancel_res.status_code == 200
    db_session.expire_all()
    assert db_session.get(PickupSlot, slot_id).booked_count == booked_before - 1
    assert db_session.scalar(select(Coupon).where(Coupon.code == "WELCOME20")).used_count == used_before - 1
