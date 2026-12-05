"""Phase 9 automated tests: DB-driven admin analytics, customer/staff CRUD, slots, CSV reports."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.config import get_settings
from app.models import ServicePrice
from app.models.enums import RoleCode


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create_booking(client, headers: dict[str, str], db_session, key: str = "p9-b1") -> dict:
    addr = client.post(
        "/api/v1/addresses",
        headers=headers,
        json={
            "label": "home",
            "contact_name": "Ananya Sharma",
            "contact_phone": "9845099112",
            "line1": "77A, Indiranagar 100ft Rd",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560038",
        },
    ).json()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[0]["id"]
    blazer = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket")
    )
    res = client.post(
        "/api/v1/bookings",
        headers={**headers, "Idempotency-Key": key},
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 2}],
            "address_id": addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_admin_analytics_endpoints_reflect_real_db_data_and_enforce_rbac(
    client, db_session, create_user_with_role
):
    settings = get_settings()
    customer = create_user_with_role(RoleCode.CUSTOMER, email="ananya@example.com", phone="9845099112")
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    # Customer blocked from admin analytics
    assert client.get("/api/v1/admin/dashboard/summary", headers=cust_headers).status_code == 403

    booking = _create_booking(client, cust_headers, db_session)
    # Mark COD payment settled so revenue reflects actual DB payment
    payments = client.get("/api/v1/admin/payments", headers=admin_headers).json()["items"]
    assert len(payments) >= 1
    mark = client.post(
        f"/api/v1/admin/payments/{payments[0]['id']}/mark-paid", headers=admin_headers
    )
    assert mark.status_code == 200

    summary = client.get("/api/v1/admin/dashboard/summary", headers=admin_headers)
    assert summary.status_code == 200
    sdata = summary.json()
    assert Decimal(sdata["total_revenue"]) == Decimal(booking["total_amount"])
    assert sdata["total_customers"] >= 1
    assert sdata["total_bookings"] >= 1
    assert sdata["active_orders"] >= 1

    rev = client.get("/api/v1/admin/dashboard/revenue?months=6", headers=admin_headers)
    assert rev.status_code == 200
    assert len(rev.json()) == 6
    assert sum(Decimal(p["revenue"]) for p in rev.json()) == Decimal(booking["total_amount"])

    wk = client.get("/api/v1/admin/dashboard/bookings?days=7", headers=admin_headers)
    assert wk.status_code == 200
    assert len(wk.json()) == 7
    assert sum(p["bookings"] for p in wk.json()) >= 1

    pop = client.get("/api/v1/admin/dashboard/service-popularity", headers=admin_headers)
    assert pop.status_code == 200
    assert len(pop.json()) >= 1

    dist = client.get("/api/v1/admin/dashboard/status-distribution", headers=admin_headers)
    assert dist.status_code == 200
    assert any(row["status"] == "booking_confirmed" and row["count"] >= 1 for row in dist.json())

    activity = client.get("/api/v1/admin/dashboard/recent-activity", headers=admin_headers)
    assert activity.status_code == 200
    assert len(activity.json()) >= 1


def test_admin_customer_management_and_status_toggle(client, db_session, create_user_with_role):
    settings = get_settings()
    customer = create_user_with_role(RoleCode.CUSTOMER, email="cust.p9@example.com", phone="9845099223")
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )
    _create_booking(client, cust_headers, db_session, key="p9-cust-b1")

    listed = client.get("/api/v1/admin/customers", params={"q": "cust.p9"}, headers=admin_headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["total_bookings"] == 1

    detail = client.get(f"/api/v1/admin/customers/{customer.id}", headers=admin_headers)
    assert detail.status_code == 200
    assert len(detail.json()["addresses"]) == 1
    assert len(detail.json()["recent_bookings"]) == 1

    # Deactivate customer
    deact = client.patch(
        f"/api/v1/admin/customers/{customer.id}/status",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    # Deactivated customer cannot sign in
    blocked = client.post(
        "/api/v1/auth/login", json={"email": customer.email, "password": "StrongPass@123"}
    )
    assert blocked.status_code == 403

    # Reactivate customer
    react = client.patch(
        f"/api/v1/admin/customers/{customer.id}/status",
        headers=admin_headers,
        json={"is_active": True},
    )
    assert react.status_code == 200
    assert react.json()["is_active"] is True


def test_staff_crud_and_super_admin_guard(client, create_user_with_role):
    settings = get_settings()
    regular_admin = create_user_with_role(RoleCode.ADMIN, email="ops.admin@example.com", phone="9845099334")
    ops_headers = _login_headers(client, regular_admin.email)
    super_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    # Regular admin can create delivery staff & laundry operator
    rider = client.post(
        "/api/v1/admin/staff",
        headers=ops_headers,
        json={
            "full_name": "Suresh Rider",
            "email": "suresh.rider@loundrywale.in",
            "phone": "9845099445",
            "password": "StrongPass@123",
            "role_code": "delivery_staff",
            "vehicle_number": "KA01AB1234",
            "service_pincodes": ["560102", "560034"],
        },
    )
    assert rider.status_code == 201, rider.text
    rider_data = rider.json()
    assert rider_data["employee_code"].startswith("LW-DEL-")
    assert rider_data["vehicle_number"] == "KA01AB1234"

    # Regular admin cannot create another Admin (Super Admin only)
    denied = client.post(
        "/api/v1/admin/staff",
        headers=ops_headers,
        json={
            "full_name": "Shadow Admin",
            "email": "shadow.admin@loundrywale.in",
            "phone": "9845099556",
            "password": "StrongPass@123",
            "role_code": "admin",
        },
    )
    assert denied.status_code == 403

    # Super Admin can create Admin
    new_admin = client.post(
        "/api/v1/admin/staff",
        headers=super_headers,
        json={
            "full_name": "Regional Admin",
            "email": "regional.admin@loundrywale.in",
            "phone": "9845099556",
            "password": "StrongPass@123",
            "role_code": "admin",
        },
    )
    assert new_admin.status_code == 201

    # Update & toggle rider status
    upd = client.patch(
        f"/api/v1/admin/staff/{rider_data['id']}",
        headers=ops_headers,
        json={"is_available": False, "vehicle_number": "KA01CD9999"},
    )
    assert upd.status_code == 200
    assert upd.json()["is_available"] is False
    assert upd.json()["vehicle_number"] == "KA01CD9999"

    listed = client.get("/api/v1/admin/staff", params={"role": "delivery_staff"}, headers=ops_headers)
    assert listed.status_code == 200
    assert any(s["id"] == rider_data["id"] for s in listed.json())


def test_pickup_slots_bookings_reports_csv_and_sidebar_views(client, db_session, create_user_with_role):
    settings = get_settings()
    customer = create_user_with_role(RoleCode.CUSTOMER, email="rep.cust@example.com", phone="9845099667")
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )
    _create_booking(client, cust_headers, db_session, key="p9-rep-b1")

    # Bookings list
    bks = client.get("/api/v1/admin/bookings", headers=admin_headers)
    assert bks.status_code == 200
    assert bks.json()["total"] >= 1

    # Bulk-generate slots for future window (beyond seeded 14 days)
    future_start = date.today() + timedelta(days=20)
    future_end = future_start + timedelta(days=1)
    gen = client.post(
        "/api/v1/admin/slots/generate",
        headers=admin_headers,
        json={
            "date_from": future_start.isoformat(),
            "date_to": future_end.isoformat(),
            "capacity": 12,
        },
    )
    assert gen.status_code == 200
    assert gen.json()["created_count"] == 10

    # Idempotent re-generation skips duplicates
    gen2 = client.post(
        "/api/v1/admin/slots/generate",
        headers=admin_headers,
        json={
            "date_from": future_start.isoformat(),
            "date_to": future_end.isoformat(),
            "capacity": 12,
        },
    )
    assert gen2.status_code == 200
    assert gen2.json()["created_count"] == 0
    assert gen2.json()["skipped_count"] == 10

    slots = client.get(
        "/api/v1/admin/slots",
        params={"date_from": future_start.isoformat(), "date_to": future_end.isoformat()},
        headers=admin_headers,
    ).json()
    assert len(slots) == 10
    upd_slot = client.patch(
        f"/api/v1/admin/slots/{slots[0]['id']}",
        headers=admin_headers,
        json={"capacity": 20, "is_active": False},
    )
    assert upd_slot.status_code == 200
    assert upd_slot.json()["capacity"] == 20
    assert upd_slot.json()["is_active"] is False

    del_slot = client.delete(f"/api/v1/admin/slots/{slots[0]['id']}", headers=admin_headers)
    assert del_slot.status_code == 204

    # Revenue & Orders reports (JSON + CSV)
    rev_json = client.get("/api/v1/admin/reports/revenue", headers=admin_headers)
    assert rev_json.status_code == 200
    rev_csv = client.get("/api/v1/admin/reports/revenue?format=csv", headers=admin_headers)
    assert rev_csv.status_code == 200
    assert "text/csv" in rev_csv.headers["content-type"]
    assert "Net Revenue INR" in rev_csv.text

    ord_csv = client.get("/api/v1/admin/reports/orders?format=csv", headers=admin_headers)
    assert ord_csv.status_code == 200
    assert "Order Number" in ord_csv.text

    # Audit logs & Phase-10 DB-backed sidebar views
    assert client.get("/api/v1/admin/audit-logs", headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/reviews", headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/tickets", headers=admin_headers).status_code == 200
    settings_res = client.get("/api/v1/admin/settings", headers=admin_headers)
    assert settings_res.status_code == 200
    assert len(settings_res.json()) >= 1
