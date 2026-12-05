"""Phase 10 automated tests: reviews, support tickets, notifications, SMTP triggers, public CMS & settings."""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select

from app.core.config import get_settings
from app.models import Order, ServicePrice
from app.models.enums import OrderStatus, RoleCode
from app.services import email_service


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create_booking(client, headers: dict[str, str], db_session, key: str = "p10-b1") -> dict:
    addr = client.post(
        "/api/v1/addresses",
        headers=headers,
        json={
            "label": "home",
            "contact_name": "Kavya Menon",
            "contact_phone": "9845088111",
            "line1": "88B Koramangala 5th Block",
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


def test_reviews_require_delivered_order_and_admin_moderation_controls_testimonials(
    client, db_session, create_user_with_role
):
    settings = get_settings()
    customer = create_user_with_role(
        RoleCode.CUSTOMER, email="kavya@example.com", phone="9845088111", full_name="Kavya Menon"
    )
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    booking = _create_booking(client, cust_headers, db_session)
    order_id = booking["order"]["id"]

    # Blocked before delivery
    early = client.post(
        f"/api/v1/orders/{order_id}/review",
        headers=cust_headers,
        json={"rating": 5, "comment": "Super clean blazers!"},
    )
    assert early.status_code == 400

    # Mark order delivered directly for review test
    order = db_session.get(Order, order_id)
    order.status = OrderStatus.DELIVERED
    db_session.commit()

    created = client.post(
        f"/api/v1/orders/{order_id}/review",
        headers=cust_headers,
        json={"rating": 5, "comment": "Super clean blazers and punctual pickup!"},
    )
    assert created.status_code == 201, created.text
    rev_id = created.json()["id"]

    # Duplicate blocked
    dup = client.post(
        f"/api/v1/orders/{order_id}/review",
        headers=cust_headers,
        json={"rating": 4, "comment": "Second try"},
    )
    assert dup.status_code == 409

    # Appears in public testimonials
    pub = client.get("/api/v1/public/testimonials")
    assert pub.status_code == 200
    assert any(t["customer_name"] == "Kavya Menon" and t["rating"] == 5 for t in pub.json())

    # Admin hides review -> removed from public testimonials
    hidden = client.patch(
        f"/api/v1/admin/reviews/{rev_id}",
        headers=admin_headers,
        json={"is_published": False},
    )
    assert hidden.status_code == 200
    assert hidden.json()["is_published"] is False

    pub2 = client.get("/api/v1/public/testimonials").json()
    assert not any(t["id"] == rev_id for t in pub2)


def test_support_tickets_internal_notes_notifications_and_email_dispatch(
    client, monkeypatch, create_user_with_role
):
    settings = get_settings()
    sent_emails: list[dict] = []

    def fake_send_email(*, to_email: str, subject: str, body_text: str) -> bool:
        sent_emails.append({"to": to_email, "subject": subject, "body": body_text})
        return True

    monkeypatch.setattr(email_service, "send_email", fake_send_email)

    customer = create_user_with_role(
        RoleCode.CUSTOMER, email="ticket.cust@example.com", phone="9845088222", full_name="Rohan Das"
    )
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    # Customer opens a support ticket
    created = client.post(
        "/api/v1/tickets",
        headers=cust_headers,
        json={
            "subject": "Need gentler detergent for silk kurta",
            "category": "order",
            "priority": "high",
            "message": "Please ensure hydrocarbon dry clean is used for my festive silk kurta.",
        },
    )
    assert created.status_code == 201, created.text
    ticket_id = created.json()["id"]
    assert created.json()["ticket_number"].startswith("TKT-")

    # Admin adds an internal note (hidden from customer) + a public reply (notifies & emails customer)
    note_res = client.post(
        f"/api/v1/admin/tickets/{ticket_id}/messages",
        headers=admin_headers,
        json={"message": "Internal: alerted dry clean operator", "is_internal": True},
    )
    assert note_res.status_code == 200
    assert len(note_res.json()["messages"]) == 2

    reply_res = client.post(
        f"/api/v1/admin/tickets/{ticket_id}/messages",
        headers=admin_headers,
        json={"message": "Noted! We have tagged your silk kurta for gentle care.", "is_internal": False},
    )
    assert reply_res.status_code == 200
    assert reply_res.json()["status"] == "in_progress"
    assert any(m["to"] == "ticket.cust@example.com" for m in sent_emails)

    # Customer sees public reply, NOT internal note
    cust_detail = client.get(f"/api/v1/tickets/{ticket_id}", headers=cust_headers)
    assert cust_detail.status_code == 200
    msgs = cust_detail.json()["messages"]
    assert len(msgs) == 2
    assert all(not m["is_internal"] for m in msgs)

    # Customer notifications reflect the reply, then read-all clears unread count
    unread = client.get("/api/v1/notifications/unread-count", headers=cust_headers).json()
    assert unread["unread_count"] >= 1
    notif_list = client.get("/api/v1/notifications?unread=true", headers=cust_headers).json()
    assert len(notif_list) >= 1

    read_one = client.post(
        f"/api/v1/notifications/{notif_list[0]['id']}/read", headers=cust_headers
    )
    assert read_one.status_code == 200
    assert read_one.json()["is_read"] is True

    read_all = client.post("/api/v1/notifications/read-all", headers=cust_headers)
    assert read_all.status_code == 204
    assert client.get("/api/v1/notifications/unread-count", headers=cust_headers).json()["unread_count"] == 0

    # Admin marks ticket resolved
    resolved = client.patch(
        f"/api/v1/admin/tickets/{ticket_id}",
        headers=admin_headers,
        json={"status": "resolved"},
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"


def test_public_contact_newsletter_and_admin_cms_settings_crud(client, create_user_with_role):
    settings = get_settings()
    ops_admin = create_user_with_role(RoleCode.ADMIN, email="cms.admin@example.com", phone="9845088333")
    ops_headers = _login_headers(client, ops_admin.email)
    super_headers = _login_headers(
        client, settings.SEED_SUPER_ADMIN_EMAIL, settings.SEED_SUPER_ADMIN_PASSWORD
    )

    # Public Contact Us
    contact = client.post(
        "/api/v1/public/contact",
        json={
            "name": "Devika Rao",
            "email": "devika@example.com",
            "phone": "9845088444",
            "subject": "Corporate bulk laundry inquiry",
            "message": "We need weekly pickup for 40 boutique hotel rooms in Whitefield.",
        },
    )
    assert contact.status_code == 201, contact.text
    msg_id = contact.json()["id"]

    upd_contact = client.patch(
        f"/api/v1/admin/contact-messages/{msg_id}",
        headers=ops_headers,
        json={"status": "replied"},
    )
    assert upd_contact.status_code == 200
    assert upd_contact.json()["status"] == "replied"

    # Public Newsletter (idempotent)
    n1 = client.post("/api/v1/public/newsletter", json={"email": "fresh@example.com"})
    n2 = client.post("/api/v1/public/newsletter", json={"email": "FRESH@example.com"})
    assert n1.status_code == 201 and n2.status_code == 201
    assert n1.json()["id"] == n2.json()["id"]
    subs = client.get("/api/v1/admin/newsletter-subscribers", headers=ops_headers).json()
    assert any(s["email"] == "fresh@example.com" for s in subs)

    # Service Areas CRUD + live public pincode check
    area = client.post(
        "/api/v1/admin/service-areas",
        headers=ops_headers,
        json={
            "pincode": "411001",
            "area_name": "Camp",
            "city": "Pune",
            "state": "Maharashtra",
            "is_active": True,
        },
    )
    assert area.status_code == 201, area.text
    check = client.get("/api/v1/public/service-areas/check", params={"pincode": "411001"})
    assert check.status_code == 200
    assert check.json()["serviceable"] is True
    assert client.delete(f"/api/v1/admin/service-areas/{area.json()['id']}", headers=ops_headers).status_code == 204

    # Banners CRUD + /public/banners
    banner = client.post(
        "/api/v1/admin/banners",
        headers=ops_headers,
        json={
            "title": "Monsoon Dry Clean Sale",
            "subtitle": "Flat 20% off jackets & woollens",
            "cta_text": "Book Now",
            "cta_link": "/book",
            "is_active": True,
        },
    )
    assert banner.status_code == 201
    pub_banners = client.get("/api/v1/public/banners").json()
    assert any(b["title"] == "Monsoon Dry Clean Sale" for b in pub_banners)
    assert client.delete(f"/api/v1/admin/banners/{banner.json()['id']}", headers=ops_headers).status_code == 204

    # FAQs CRUD + /public/faqs
    faq = client.post(
        "/api/v1/admin/faqs",
        headers=ops_headers,
        json={
            "question": "Do you clean wedding sherwanis?",
            "answer": "Yes, our Premium Fabric Care specialists dry-clean delicate embroidery.",
            "category": "Fabric Care",
            "sort_order": 99,
        },
    )
    assert faq.status_code == 201
    pub_faqs = client.get("/api/v1/public/faqs").json()
    assert any(f["question"] == "Do you clean wedding sherwanis?" for f in pub_faqs)
    assert client.delete(f"/api/v1/admin/faqs/{faq.json()['id']}", headers=ops_headers).status_code == 204

    # Business Settings: regular admin blocked on critical key 'tax_rate', allowed on general key
    denied_tax = client.put(
        "/api/v1/admin/settings/tax_rate",
        headers=ops_headers,
        json={"value": 12},
    )
    assert denied_tax.status_code == 403

    ok_tax = client.put(
        "/api/v1/admin/settings/tax_rate",
        headers=super_headers,
        json={"value": 18, "is_public": True},
    )
    assert ok_tax.status_code == 200
    ok_phone = client.put(
        "/api/v1/admin/settings/support_hours",
        headers=ops_headers,
        json={"value": "7 AM – 10 PM Daily", "is_public": True},
    )
    assert ok_phone.status_code == 200
    pub_settings = client.get("/api/v1/public/settings").json()
    assert pub_settings["support_hours"] == "7 AM – 10 PM Daily"
