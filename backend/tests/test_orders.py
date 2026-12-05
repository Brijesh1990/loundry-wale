"""Phase 7 automated tests: 13-status state machine, admin assignments, staff/operator queues, tracking & invoices."""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select

from app.models import ServicePrice
from app.models.enums import OrderPaymentStatus, OrderStatus, RoleCode


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _seed_booking_and_order(client, cust_headers: dict[str, str], db_session) -> tuple[int, int]:
    addr = client.post(
        "/api/v1/addresses",
        headers=cust_headers,
        json={
            "label": "home",
            "contact_name": "Arjun Mehta",
            "contact_phone": "9845099887",
            "line1": "14B, Indiranagar 100ft Rd",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560038",
        },
    ).json()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    slot_id = client.get("/api/v1/slots", params={"date": tomorrow}).json()[0]["id"]
    blazer = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket"))
    res = client.post(
        "/api/v1/bookings",
        headers={**cust_headers, "Idempotency-Key": f"ord-test-{slot_id}-{addr['id']}"},
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 2}],
            "address_id": addr["id"],
            "pickup_slot_id": slot_id,
            "delivery_type": "standard",
            "payment_method": "cod",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["id"], data["order"]["id"]


def test_complete_end_to_end_order_lifecycle_across_all_roles(client, create_user_with_role, db_session):
    customer = create_user_with_role(RoleCode.CUSTOMER, email="e2e_cust@example.com", full_name="Arjun Mehta")
    other_cust = create_user_with_role(RoleCode.CUSTOMER, email="e2e_other@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="e2e_admin@example.com", full_name="Priya Ops")
    rider1 = create_user_with_role(RoleCode.DELIVERY_STAFF, email="rider1@example.com", full_name="Ravi Rider")
    rider2 = create_user_with_role(RoleCode.DELIVERY_STAFF, email="rider2@example.com", full_name="Unassigned Rider")
    operator = create_user_with_role(RoleCode.LAUNDRY_OPERATOR, email="op1@example.com", full_name="Kiran Operator")

    h_cust = _login_headers(client, customer.email)
    h_other = _login_headers(client, other_cust.email)
    h_admin = _login_headers(client, admin.email)
    h_r1 = _login_headers(client, rider1.email)
    h_r2 = _login_headers(client, rider2.email)
    h_op = _login_headers(client, operator.email)

    _, order_id = _seed_booking_and_order(client, h_cust, db_session)

    # 1. Admin searches orders & assigns rider1 for pickup -> auto-moves to pickup_assigned
    listed = client.get("/api/v1/admin/orders", headers=h_admin, params={"q": "Arjun"})
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    assigned = client.post(
        f"/api/v1/admin/orders/{order_id}/assign",
        headers=h_admin,
        json={"staff_id": rider1.id, "assignment_type": "pickup", "notes": "Call 10 mins before arrival"},
    )
    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["status"] == OrderStatus.PICKUP_ASSIGNED

    # 2. Unassigned rider2 cannot touch this order
    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/status",
            headers=h_r2,
            json={"to_status": OrderStatus.PICKED_UP},
        ).status_code
        == 403
    )

    # 3. Rider1 views dashboard, accepts task, adds internal note, picks up & drops at facility
    dash = client.get("/api/v1/staff/dashboard", headers=h_r1).json()
    assert dash["assigned_pickups"] == 1 and dash["pending_tasks"] == 1

    tasks = client.get("/api/v1/staff/tasks", headers=h_r1).json()
    assert len(tasks) == 1
    asgn_id = tasks[0]["assignment_id"]
    assert client.post(f"/api/v1/staff/tasks/{asgn_id}/accept", headers=h_r1).status_code == 200

    # Internal note must be hidden from customer tracking!
    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/notes",
            headers=h_r1,
            json={"note": "INTERNAL: gate code 4421"},
        ).status_code
        == 200
    )

    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/status",
            headers=h_r1,
            json={"to_status": OrderStatus.PICKED_UP, "note": "Picked up 2 blazers"},
        ).status_code
        == 200
    )
    # Illegal transition by staff (skipping to washing) blocked
    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/status",
            headers=h_r1,
            json={"to_status": OrderStatus.WASHING},
        ).status_code
        == 400
    )
    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/status",
            headers=h_r1,
            json={"to_status": OrderStatus.RECEIVED_AT_FACILITY},
        ).status_code
        == 200
    )
    # Pickup task moved to completed history
    assert len(client.get("/api/v1/staff/history", headers=h_r1).json()) == 1

    # 4. Laundry operator inspects, processes (including QC -> washing rework!), and marks Ready
    op_dash = client.get("/api/v1/operator/dashboard", headers=h_op).json()
    assert op_dash["received_at_facility"] == 1

    assert (
        client.patch(
            f"/api/v1/operator/orders/{order_id}/inspection",
            headers=h_op,
            json={"inspection_notes": "Minor cuff stain pre-treated with eco solvent"},
        ).status_code
        == 200
    )

    for next_stage in (
        OrderStatus.INSPECTION_IN_PROGRESS,
        OrderStatus.WASHING,
        OrderStatus.DRYING,
        OrderStatus.IRONING,
        OrderStatus.QUALITY_CHECK,
        OrderStatus.WASHING,  # rework allowed from QC!
        OrderStatus.DRYING,
        OrderStatus.QUALITY_CHECK,
        OrderStatus.READY_FOR_DELIVERY,
    ):
        r = client.post(
            f"/api/v1/operator/orders/{order_id}/status",
            headers=h_op,
            json={"to_status": next_stage},
        )
        assert r.status_code == 200, f"Failed transitioning to {next_stage}: {r.text}"

    # Operator cannot dispatch for delivery
    assert (
        client.post(
            f"/api/v1/operator/orders/{order_id}/status",
            headers=h_op,
            json={"to_status": OrderStatus.OUT_FOR_DELIVERY},
        ).status_code
        == 400
    )

    # 5. Admin assigns rider1 for delivery -> out for delivery -> COD collected -> delivered
    assert (
        client.post(
            f"/api/v1/admin/orders/{order_id}/assign",
            headers=h_admin,
            json={"staff_id": rider1.id, "assignment_type": "delivery"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/staff/orders/{order_id}/status",
            headers=h_r1,
            json={"to_status": OrderStatus.OUT_FOR_DELIVERY},
        ).status_code
        == 200
    )
    cod = client.post(f"/api/v1/staff/orders/{order_id}/collect-cod", headers=h_r1)
    assert cod.status_code == 200
    assert cod.json()["payment_status"] == OrderPaymentStatus.PAID

    delivered = client.post(
        f"/api/v1/staff/orders/{order_id}/status",
        headers=h_r1,
        json={"to_status": OrderStatus.DELIVERED, "note": "Handed over to customer"},
    )
    assert delivered.status_code == 200
    assert delivered.json()["status"] == OrderStatus.DELIVERED

    # 6. Customer tracking hides internal notes; admin detail shows them; other customer gets 403
    assert client.get(f"/api/v1/orders/{order_id}/tracking", headers=h_other).status_code == 403
    track = client.get(f"/api/v1/orders/{order_id}/tracking", headers=h_cust).json()
    assert track["status"] == OrderStatus.DELIVERED
    assert track["payment_status"] == OrderPaymentStatus.PAID
    assert all("gate code 4421" not in (e["note"] or "") for e in track["timeline"])

    admin_detail = client.get(f"/api/v1/admin/orders/{order_id}", headers=h_admin).json()
    assert any("gate code 4421" in (e["note"] or "") for e in admin_detail["history"])
    assert admin_detail["next_statuses"] == []

    # 7. Invoices (JSON + printable HTML)
    inv_json = client.get(f"/api/v1/orders/{order_id}/invoice", headers=h_cust)
    assert inv_json.status_code == 200
    assert inv_json.json()["invoice_number"].startswith("INV-")
    assert inv_json.json()["payment_status"] == OrderPaymentStatus.PAID

    inv_html = client.get(f"/api/v1/orders/{order_id}/invoice", headers=h_cust, params={"format": "html"})
    assert inv_html.status_code == 200
    assert "Tax Invoice INV-" in inv_html.text


def test_state_machine_rejects_invalid_skips_and_wrong_role_assignment(
    client, create_user_with_role, db_session
):
    customer = create_user_with_role(RoleCode.CUSTOMER, email="sm_cust@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="sm_admin@example.com")
    operator = create_user_with_role(RoleCode.LAUNDRY_OPERATOR, email="sm_op@example.com")

    h_cust = _login_headers(client, customer.email)
    h_admin = _login_headers(client, admin.email)
    _, order_id = _seed_booking_and_order(client, h_cust, db_session)

    # Cannot skip directly from booking_confirmed -> delivered
    skip = client.post(
        f"/api/v1/admin/orders/{order_id}/status",
        headers=h_admin,
        json={"to_status": OrderStatus.DELIVERED},
    )
    assert skip.status_code == 400
    assert skip.json()["code"] == "INVALID_STATUS_TRANSITION"

    # Cannot assign a laundry_operator to a pickup assignment
    bad_role = client.post(
        f"/api/v1/admin/orders/{order_id}/assign",
        headers=h_admin,
        json={"staff_id": operator.id, "assignment_type": "pickup"},
    )
    assert bad_role.status_code == 400
    assert bad_role.json()["code"] == "ROLE_MISMATCH"
