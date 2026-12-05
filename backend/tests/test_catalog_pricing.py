"""Phase 5 automated tests: catalog APIs, authoritative INR pricing engine, image uploads, admin CRUD."""

from __future__ import annotations

from sqlalchemy import select

from app.models import AuditLog, Service, ServicePrice
from app.models.enums import RoleCode

# Minimal valid 1x1 PNG bytes (magic bytes + IHDR/IDAT/IEND)
VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc```\x00\x00\x00\x04\x00\x01"
    b"\xf6\x178U\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _login_headers(client, email: str, password: str = "StrongPass@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


# ---------------------------------------------------------------------------
# Public catalog & service area checks
# ---------------------------------------------------------------------------
def test_public_categories_and_services_filters(client):
    cats = client.get("/api/v1/categories")
    assert cats.status_code == 200
    assert len(cats.json()) == 8
    assert all(c["service_count"] == 1 for c in cats.json())

    all_svcs = client.get("/api/v1/services")
    assert all_svcs.status_code == 200
    assert len(all_svcs.json()) == 8

    express_svcs = client.get("/api/v1/services", params={"express": True})
    assert express_svcs.status_code == 200
    assert all(s["is_express_available"] for s in express_svcs.json())
    assert len(express_svcs.json()) == 6

    search = client.get("/api/v1/services", params={"q": "sneaker"})
    assert search.status_code == 200
    assert [s["slug"] for s in search.json()] == ["shoe-cleaning"]

    detail = client.get("/api/v1/services/wash-and-iron")
    assert detail.status_code == 200
    assert detail.json()["starting_price"] == "25.00"
    assert len(detail.json()["prices"]) == 4

    assert client.get("/api/v1/services/does-not-exist").status_code == 404


def test_pincode_service_area_check(client):
    ok = client.get("/api/v1/public/service-areas/check", params={"pincode": "560102"})
    assert ok.status_code == 200
    assert ok.json()["serviceable"] is True
    assert ok.json()["city"] == "Bengaluru"

    nope = client.get("/api/v1/public/service-areas/check", params={"pincode": "800001"})
    assert nope.status_code == 200
    assert nope.json()["serviceable"] is False

    invalid = client.get("/api/v1/public/service-areas/check", params={"pincode": "012345"})
    assert invalid.status_code == 422


# ---------------------------------------------------------------------------
# Authoritative backend pricing engine
# ---------------------------------------------------------------------------
def test_pricing_calculator_exact_inr_math_and_min_order(client, db_session):
    shirt = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Shirt / T-Shirt"))
    assert shirt is not None

    # 5 shirts x ₹25 = ₹125.00; delivery ₹49 (< ₹499); GST 18% of ₹174 = ₹31.32; total ₹205.32
    res = client.post(
        "/api/v1/pricing/calculate",
        json={"items": [{"service_price_id": shirt.id, "quantity": 5}], "delivery_type": "standard"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["currency"] == "INR"
    assert body["subtotal"] == "125.00"
    assert body["express_surcharge"] == "0.00"
    assert body["delivery_charge"] == "49.00"
    assert body["discount"] == "0.00"
    assert body["tax_rate"] == "18.00"
    assert body["tax_amount"] == "31.32"
    assert body["total"] == "205.32"
    assert body["min_order_required"] == "199.00"
    assert body["min_order_ok"] is False
    assert body["estimated_turnaround_hours"] == 48


def test_pricing_calculator_rejects_client_supplied_prices(client, db_session):
    shirt = db_session.scalar(select(ServicePrice).where(ServicePrice.item_name == "Shirt / T-Shirt"))
    assert shirt is not None

    tampered = client.post(
        "/api/v1/pricing/calculate",
        json={
            "items": [{"service_price_id": shirt.id, "quantity": 5, "unit_price": "1.00"}],
            "delivery_type": "standard",
        },
    )
    assert tampered.status_code == 422


def test_pricing_calculator_express_free_delivery_and_coupons(client, db_session):
    blazer = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Formal Blazer / Jacket")
    )
    carpet = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Synthetic / Tufted Carpet")
    )
    sneakers = db_session.scalar(
        select(ServicePrice).where(ServicePrice.item_name == "Canvas / Sports Sneakers")
    )
    assert blazer and carpet and sneakers

    # 3 blazers x ₹249 = ₹747.00 -> free delivery (>= ₹499); express 50% = ₹373.50;
    # WELCOME20 = 20% of 747 = ₹149.40 (under ₹200 cap); taxable = 747 + 373.50 - 149.40 = 971.10;
    # GST 18% = 174.80; total = 1145.90
    res = client.post(
        "/api/v1/pricing/calculate",
        json={
            "items": [{"service_price_id": blazer.id, "quantity": 3}],
            "delivery_type": "express",
            "coupon_code": "welcome20",
        },
    )
    assert res.status_code == 200, res.text
    b = res.json()
    assert b["subtotal"] == "747.00"
    assert b["express_surcharge"] == "373.50"
    assert b["delivery_charge"] == "0.00"
    assert b["discount"] == "149.40"
    assert b["coupon"]["code"] == "WELCOME20"
    assert b["tax_amount"] == "174.80"
    assert b["total"] == "1145.90"
    assert b["estimated_turnaround_hours"] == 24

    # Fixed coupon SHOESPA100 on 2 pairs sneakers (₹498)
    shoe_res = client.post(
        "/api/v1/pricing/calculate",
        json={
            "items": [{"service_price_id": sneakers.id, "quantity": 2}],
            "delivery_type": "standard",
            "coupon_code": "SHOESPA100",
        },
    )
    assert shoe_res.status_code == 200
    assert shoe_res.json()["discount"] == "100.00"

    # Coupon below minimum order -> graceful message, discount ₹0.00
    low = client.post(
        "/api/v1/pricing/calculate",
        json={
            "items": [{"service_price_id": sneakers.id, "quantity": 1}],
            "delivery_type": "standard",
            "coupon_code": "SHOESPA100",
        },
    )
    assert low.status_code == 200
    assert low.json()["discount"] == "0.00"
    assert low.json()["coupon"] is None
    assert "Minimum order" in low.json()["coupon_message"]

    # Non-express service (Carpet Cleaning) rejects express delivery
    bad_express = client.post(
        "/api/v1/pricing/calculate",
        json={"items": [{"service_price_id": carpet.id, "quantity": 20}], "delivery_type": "express"},
    )
    assert bad_express.status_code == 400
    assert bad_express.json()["code"] == "EXPRESS_NOT_AVAILABLE"


# ---------------------------------------------------------------------------
# Admin Catalog & Pricing CRUD + RBAC + Image Upload
# ---------------------------------------------------------------------------
def test_admin_catalog_crud_rbac_and_live_price_reflection(client, create_user_with_role, db_session):
    customer = create_user_with_role(RoleCode.CUSTOMER, email="cust5@example.com")
    admin = create_user_with_role(RoleCode.ADMIN, email="admin5@example.com")
    cust_headers = _login_headers(client, customer.email)
    admin_headers = _login_headers(client, admin.email)

    # RBAC: customer cannot access admin catalog endpoints
    assert client.get("/api/v1/admin/services", headers=cust_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/categories",
            headers=cust_headers,
            json={"name": "Unauthorized Cat"},
        ).status_code
        == 403
    )

    # Admin creates category -> service -> price -> updates price -> calculator reflects live DB price
    cat_res = client.post(
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "Bag & Luggage Spa", "description": "Luxury handbag & trolley restoration"},
    )
    assert cat_res.status_code == 201, cat_res.text
    cat_id = cat_res.json()["id"]
    assert cat_res.json()["slug"] == "bag-luggage-spa"

    svc_res = client.post(
        "/api/v1/admin/services",
        headers=admin_headers,
        json={
            "category_id": cat_id,
            "name": "Leather Handbag Care",
            "short_description": "Gentle hand conditioning and stain care for leather handbags.",
            "pricing_unit": "per_piece",
            "min_order_amount": "399.00",
            "turnaround_hours_standard": 72,
            "turnaround_hours_express": 36,
            "is_express_available": True,
        },
    )
    assert svc_res.status_code == 201, svc_res.text
    svc_id = svc_res.json()["id"]

    # Cannot delete category while service exists
    assert client.delete(f"/api/v1/admin/categories/{cat_id}", headers=admin_headers).status_code == 409

    price_res = client.post(
        f"/api/v1/admin/services/{svc_id}/prices",
        headers=admin_headers,
        json={"item_name": "Medium Leather Tote", "unit": "piece", "unit_price": "450.00"},
    )
    assert price_res.status_code == 201
    price_id = price_res.json()["id"]

    # Update price to ₹500 and verify calculator uses authoritative ₹500 immediately
    upd_price = client.patch(
        f"/api/v1/admin/prices/{price_id}",
        headers=admin_headers,
        json={"unit_price": "500.00"},
    )
    assert upd_price.status_code == 200
    assert upd_price.json()["unit_price"] == "500.00"

    quote = client.post(
        "/api/v1/pricing/calculate",
        json={"items": [{"service_price_id": price_id, "quantity": 1}], "delivery_type": "standard"},
    )
    assert quote.status_code == 200
    assert quote.json()["subtotal"] == "500.00"
    assert quote.json()["delivery_charge"] == "0.00"

    # Soft-delete service, then category deletes cleanly
    assert client.delete(f"/api/v1/admin/services/{svc_id}", headers=admin_headers).status_code == 204
    assert client.get("/api/v1/services/leather-handbag-care").status_code == 404
    assert client.delete(f"/api/v1/admin/categories/{cat_id}", headers=admin_headers).status_code == 204

    audit = db_session.scalar(select(AuditLog).where(AuditLog.action == "service.created"))
    assert audit is not None


def test_admin_service_image_upload_validates_magic_bytes_and_serves_media(
    client, create_user_with_role, db_session
):
    admin = create_user_with_role(RoleCode.ADMIN, email="imgadmin@example.com")
    headers = _login_headers(client, admin.email)
    svc = db_session.scalar(select(Service).where(Service.slug == "wash-and-fold"))
    assert svc is not None

    # Reject forged SVG/HTML masquerading as image/png
    bad = client.post(
        f"/api/v1/admin/services/{svc.id}/image",
        headers=headers,
        files={"file": ("evil.png", b"<svg onload=alert(1)></svg>", "image/png")},
    )
    assert bad.status_code == 400
    assert bad.json()["code"] == "INVALID_IMAGE_TYPE"

    # Reject > 2 MB payload
    huge = client.post(
        f"/api/v1/admin/services/{svc.id}/image",
        headers=headers,
        files={"file": ("big.png", VALID_PNG_BYTES + b"\x00" * (2 * 1024 * 1024), "image/png")},
    )
    assert huge.status_code == 400
    assert huge.json()["code"] == "FILE_TOO_LARGE"

    # Valid PNG succeeds and is served via /api/v1/media/{id}
    ok = client.post(
        f"/api/v1/admin/services/{svc.id}/image",
        headers=headers,
        files={"file": ("wash.png", VALID_PNG_BYTES, "image/png")},
    )
    assert ok.status_code == 200, ok.text
    media_id = ok.json()["image_media_id"]
    assert media_id is not None
    assert ok.json()["image_url"] == f"/api/v1/media/{media_id}"

    served = client.get(f"/api/v1/media/{media_id}")
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/png"
    assert "immutable" in served.headers["cache-control"]
    assert served.content == VALID_PNG_BYTES
