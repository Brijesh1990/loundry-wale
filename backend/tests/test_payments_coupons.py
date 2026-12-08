"""Phase 8 automated tests: Razorpay test-mode orders, HMAC verification, idempotent webhooks, refunds, coupons."""

from __future__ import annotations

import hashlib
import hmac
import json
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select

from app.core.config import get_settings
from app.models import PaymentEvent, ServicePrice
from app.models.enums import OrderPaymentStatus, PaymentRecordStatus, RoleCode
from app.services import razorpay_client


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create_online_order(client, headers: dict[str, str], db_session, *, method: str = "online") -> dict:
    addr = client.post(
        "/api/v1/addresses",
        headers=headers,
        json={
            "label": "home",
            "contact_name": "Neha Kapoor",
            "contact_phone": "9845077665",
            "line1": "21B, Koramangala 4th Block",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560034",
        },
    ).json()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[0]["id"]
    blazer = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket"))
    res = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": f"pay-{method}-{addr['id']}"},
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 2}],
            "address_id": addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": method,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def _sign_checkout(order_id: str, payment_id: str, secret: str) -> str:
    return hmac.new(secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()


def _sign_webhook(raw: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()


# ---------------------------------------------------------------------------
# Razorpay Order Creation, HMAC Verification & Refund Workflow
# ---------------------------------------------------------------------------
def test_razorpay_live_key_blocked_in_non_prod(monkeypatch):
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_live_blocked123")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "live_secret_123")
    get_settings.cache_clear()
    try:
        try:
            razorpay_client._ensure_razorpay_credentials()
            assert False, "Expected live key rejection outside production"
        except Exception as exc:
            assert getattr(exc, "code", "") == "LIVE_KEY_BLOCKED_IN_NON_PROD"
    finally:
        get_settings.cache_clear()


def test_razorpay_checkout_hmac_verification_and_refund(
    client, create_user_with_role, db_session, monkeypatch
):
    test_secret = "test_razorpay_secret_xyz"
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_loundry123")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", test_secret)
    get_settings.cache_clear()

    monkeypatch.setattr(
        razorpay_client,
        "create_order",
        lambda *, amount_paise, receipt, notes=None: {
            "id": "order_RzpTest0001",
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
        },
    )
    monkeypatch.setattr(
        razorpay_client,
        "create_refund",
        lambda *, gateway_payment_id, amount_paise, notes=None: {
            "id": "rfnd_RzpTest0001",
            "amount": amount_paise,
            "status": "pending",
        },
    )

    cust = create_user_with_role(RoleCode.CUSTOMER, email="paycust@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="payadmin@example.com")
    h_cust = _login_headers(client, cust.email)
    h_admin = _login_headers(client, admin.email)

    booking = _create_online_order(client, h_cust, db_session, method="online")
    order_id = booking["order"]["id"]

    # 1. Create Razorpay order -> amount computed strictly from DB
    created = client.post("/api/v1/payments/razorpay/order", headers=h_cust, json={"order_id": order_id})
    assert created.status_code == 201, created.text
    ord_data = created.json()
    assert ord_data["razorpay_order_id"] == "order_RzpTest0001"
    assert ord_data["amount"] == booking["total_amount"]
    assert ord_data["amount_paise"] == int(round(float(booking["total_amount"]) * 100))

    # 2. Fake/tampered signature from frontend MUST BE REJECTED!
    bad_verify = client.post(
        "/api/v1/payments/razorpay/verify",
        headers=h_cust,
        json={
            "razorpay_order_id": "order_RzpTest0001",
            "razorpay_payment_id": "pay_RzpFake999",
            "razorpay_signature": "0" * 64,
        },
    )
    assert bad_verify.status_code == 400
    assert bad_verify.json()["code"] == "INVALID_PAYMENT_SIGNATURE"

    # Order payment status is STILL pending after forged attempt
    track_before = client.get(f"/api/v1/orders/{order_id}/tracking", headers=h_cust).json()
    assert track_before["payment_status"] == OrderPaymentStatus.PENDING

    # 3. Genuine backend-verified HMAC signature marks payment captured + order paid
    valid_sig = _sign_checkout("order_RzpTest0001", "pay_RzpValid001", test_secret)
    good_verify = client.post(
        "/api/v1/payments/razorpay/verify",
        headers=h_cust,
        json={
            "razorpay_order_id": "order_RzpTest0001",
            "razorpay_payment_id": "pay_RzpValid001",
            "razorpay_signature": valid_sig,
        },
    )
    assert good_verify.status_code == 200, good_verify.text
    pay_data = good_verify.json()
    assert pay_data["status"] == PaymentRecordStatus.CAPTURED
    assert pay_data["gateway_payment_id"] == "pay_RzpValid001"

    # Payment history lists the verified payment
    hist = client.get("/api/v1/payments", headers=h_cust).json()
    assert hist["total"] == 1 and hist["items"][0]["status"] == PaymentRecordStatus.CAPTURED

    # 4. Admin initiates partial refund via Razorpay Refunds API
    refund = client.post(
        f"/api/v1/admin/payments/{pay_data['id']}/refund",
        headers=h_admin,
        json={"amount": "100.00", "reason": "Delayed express turnaround"},
    )
    assert refund.status_code == 200, refund.text
    assert refund.json()["status"] == PaymentRecordStatus.REFUND_PENDING
    assert refund.json()["refund_amount"] == "100.00"
    assert refund.json()["gateway_refund_id"] == "rfnd_RzpTest0001"
    get_settings.cache_clear()


# ---------------------------------------------------------------------------
# Idempotent Razorpay Webhook Verification & Sanitization
# ---------------------------------------------------------------------------
def test_razorpay_webhook_signature_idempotency_and_sanitization(
    client, create_user_with_role, db_session, monkeypatch
):
    webhook_secret = "whsec_loundry_test_789"
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_wh123")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_sec_wh123")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", webhook_secret)
    get_settings.cache_clear()

    monkeypatch.setattr(
        razorpay_client,
        "create_order",
        lambda *, amount_paise, receipt, notes=None: {"id": "order_WhOrder01", "amount": amount_paise},
    )

    cust = create_user_with_role(RoleCode.CUSTOMER, email="whcust@example.com")
    h_cust = _login_headers(client, cust.email)
    booking = _create_online_order(client, h_cust, db_session, method="online")
    order_id = booking["order"]["id"]
    client.post("/api/v1/payments/razorpay/order", headers=h_cust, json={"order_id": order_id})

    webhook_payload = {
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": "pay_WhCaptured01",
                    "order_id": "order_WhOrder01",
                    "amount": 58764,
                    "card": {"last4": "1111", "network": "Visa"},  # must be stripped!
                }
            }
        },
    }
    raw = json.dumps(webhook_payload).encode("utf-8")

    # Invalid webhook signature -> 400
    bad = client.post(
        "/api/v1/payments/razorpay/webhook",
        content=raw,
        headers={"X-Razorpay-Signature": "bad_sig", "X-Razorpay-Event-Id": "evt_001"},
    )
    assert bad.status_code == 400

    # Valid signature -> processed
    sig = _sign_webhook(raw, webhook_secret)
    ok = client.post(
        "/api/v1/payments/razorpay/webhook",
        content=raw,
        headers={"X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": "evt_001"},
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "processed"

    # Duplicate webhook with same event ID -> ignored idempotently!
    dup = client.post(
        "/api/v1/payments/razorpay/webhook",
        content=raw,
        headers={"X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": "evt_001"},
    )
    assert dup.status_code == 200
    assert dup.json()["status"] == "duplicate_ignored"

    # Stored payload stripped sensitive card object
    evt = db_session.scalar(select(PaymentEvent).where(PaymentEvent.gateway_event_id == "evt_001"))
    assert evt is not None
    assert "card" not in evt.payload["payload"]["payment"]["entity"]
    get_settings.cache_clear()


# ---------------------------------------------------------------------------
# Coupons CRUD, Public Offers & Customer Validation
# ---------------------------------------------------------------------------
def test_coupon_crud_validation_and_public_offers(client, create_user_with_role):
    cust = create_user_with_role(RoleCode.CUSTOMER, email="cpncust@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="cpnadmin@example.com")
    h_cust = _login_headers(client, cust.email)
    h_admin = _login_headers(client, admin.email)

    # Customer cannot create coupons
    now = datetime.now(UTC)
    coupon_payload = {
        "code": "MONSOON25",
        "description": "25% off monsoon express dry clean",
        "discount_type": "percent",
        "discount_value": "25.00",
        "max_discount": "250.00",
        "min_order_amount": "400.00",
        "valid_from": (now - timedelta(hours=1)).isoformat(),
        "valid_until": (now + timedelta(days=30)).isoformat(),
        "usage_limit": 50,
        "per_user_limit": 1,
        "is_active": True,
    }
    assert client.post("/api/v1/admin/coupons", headers=h_cust, json=coupon_payload).status_code == 403

    created = client.post("/api/v1/admin/coupons", headers=h_admin, json=coupon_payload)
    assert created.status_code == 201, created.text
    cid = created.json()["id"]

    # Public offers includes MONSOON25
    offers = client.get("/api/v1/public/offers").json()
    assert any(o["code"] == "MONSOON25" for o in offers)

    # Customer validates coupon (below min -> invalid; above min -> capped at ₹250)
    low = client.post("/api/v1/coupons/validate", headers=h_cust, json={"code": "monsoon25", "subtotal": "200.00"})
    assert low.status_code == 200 and low.json()["valid"] is False

    good = client.post("/api/v1/coupons/validate", headers=h_cust, json={"code": "monsoon25", "subtotal": "1200.00"})
    assert good.status_code == 200
    assert good.json()["valid"] is True
    assert good.json()["discount_amount"] == "250.00"

    # Admin disables coupon -> customer validation now returns valid=False
    assert client.patch(f"/api/v1/admin/coupons/{cid}", headers=h_admin, json={"is_active": False}).status_code == 200
    disabled = client.post("/api/v1/coupons/validate", headers=h_cust, json={"code": "MONSOON25", "subtotal": "1200.00"})
    assert disabled.json()["valid"] is False

    # Soft delete
    assert client.delete(f"/api/v1/admin/coupons/{cid}", headers=h_admin).status_code == 204


# ---------------------------------------------------------------------------
# Razorpay Test-Card Sandbox Configuration (PAYMENT_TEST_SIMULATOR_ENABLED)
# ---------------------------------------------------------------------------
def test_razorpay_test_card_simulator_flow(client, create_user_with_role, db_session, monkeypatch):
    cust = create_user_with_role(RoleCode.CUSTOMER, email="simcust@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="simadmin@example.com")
    h_cust = _login_headers(client, cust.email)
    h_admin = _login_headers(client, admin.email)

    booking = _create_online_order(client, h_cust, db_session, method="online")
    order_id = booking["order"]["id"]

    # Default (PAYMENT_TEST_SIMULATOR_ENABLED=false, no Razorpay keys) -> 503
    monkeypatch.setenv("RAZORPAY_KEY_ID", "")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "")
    monkeypatch.setenv("PAYMENT_TEST_SIMULATOR_ENABLED", "false")
    get_settings.cache_clear()
    unconf = client.post("/api/v1/payments/razorpay/order", headers=h_cust, json={"order_id": order_id})
    assert unconf.status_code == 503
    assert unconf.json()["code"] == "RAZORPAY_NOT_CONFIGURED"

    # Opt-in simulator enabled -> creates order_sim_* and signs test-card success/failure via HMAC-SHA256
    monkeypatch.setenv("PAYMENT_TEST_SIMULATOR_ENABLED", "true")
    get_settings.cache_clear()
    try:
        created = client.post("/api/v1/payments/razorpay/order", headers=h_cust, json={"order_id": order_id})
        assert created.status_code == 201, created.text
        sim_ord = created.json()
        assert sim_ord["mode"] == "test_simulator"
        assert sim_ord["key_id"] == "rzp_test_simulator"
        assert sim_ord["razorpay_order_id"].startswith("order_sim_")

        # Failure scenario records declined attempt without marking order paid
        fail_res = client.post(
            "/api/v1/payments/razorpay/simulator/authorize",
            headers=h_cust,
            json={
                "razorpay_order_id": sim_ord["razorpay_order_id"],
                "outcome": "failure",
                "card_last4": "0002",
            },
        )
        assert fail_res.status_code == 200, fail_res.text
        assert fail_res.json()["outcome"] == "failure"

        # Tampered signature is still rejected strictly (400)
        tamper = client.post(
            "/api/v1/payments/razorpay/verify",
            headers=h_cust,
            json={
                "razorpay_order_id": sim_ord["razorpay_order_id"],
                "razorpay_payment_id": "pay_sim_fake999",
                "razorpay_signature": "0" * 64,
            },
        )
        assert tamper.status_code == 400

        # Valid test-card success issues HMAC signature and verifies cleanly
        ok_auth = client.post(
            "/api/v1/payments/razorpay/simulator/authorize",
            headers=h_cust,
            json={
                "razorpay_order_id": sim_ord["razorpay_order_id"],
                "outcome": "success",
                "card_last4": "1111",
            },
        )
        assert ok_auth.status_code == 200, ok_auth.text
        auth_data = ok_auth.json()
        assert auth_data["outcome"] == "success"
        assert auth_data["razorpay_payment_id"].startswith("pay_sim_")

        verified = client.post(
            "/api/v1/payments/razorpay/verify",
            headers=h_cust,
            json={
                "razorpay_order_id": auth_data["razorpay_order_id"],
                "razorpay_payment_id": auth_data["razorpay_payment_id"],
                "razorpay_signature": auth_data["razorpay_signature"],
            },
        )
        assert verified.status_code == 200, verified.text
        pay_data = verified.json()
        assert pay_data["status"] == PaymentRecordStatus.CAPTURED

        # Refund works cleanly for pay_sim_* payments too
        refunded = client.post(
            f"/api/v1/admin/payments/{pay_data['id']}/refund",
            headers=h_admin,
            json={"reason": "Simulator test refund"},
        )
        assert refunded.status_code == 200, refunded.text
        assert refunded.json()["gateway_refund_id"].startswith("rfnd_sim_")
        assert refunded.json()["status"] == PaymentRecordStatus.REFUNDED
    finally:
        get_settings.cache_clear()
