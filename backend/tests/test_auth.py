"""Phase 4 automated tests: Auth, Argon2, JWT, refresh rotation/reuse, CSRF, RBAC, rate limits."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import jwt
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.models import AuditLog, RefreshToken, User
from app.models.enums import RoleCode
from app.services import email_service
from tests.conftest import CSRF_HEADERS


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# Registration & validation
# ---------------------------------------------------------------------------
def test_register_customer_success_and_argon2_storage(client, db_session):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ananya Deshmukh",
            "email": "Ananya@Example.com",
            "phone": "9845012345",
            "password": "FreshWash@2026",
        },
    )
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["email"] == "ananya@example.com"
    assert body["phone"] == "+919845012345"
    assert body["role"] == RoleCode.CUSTOMER
    assert body["referral_code"].startswith("LW")

    row = db_session.scalar(select(User).where(User.email == "ananya@example.com"))
    assert row is not None
    assert row.password_hash != "FreshWash@2026"
    assert row.password_hash.startswith("$argon2")


def test_register_links_referral_and_blocks_duplicates(client):
    first = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Referrer One",
            "email": "ref1@example.com",
            "phone": "9811111111",
            "password": "FreshWash@2026",
        },
    )
    assert first.status_code == 201
    ref_code = first.json()["referral_code"]

    second = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Friend Two",
            "email": "ref2@example.com",
            "phone": "+91 9822222222",
            "password": "FreshWash@2026",
            "referral_code": ref_code,
        },
    )
    assert second.status_code == 201

    # Duplicate email -> 409
    dup_email = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Dup Email",
            "email": "ref1@example.com",
            "phone": "9833333333",
            "password": "FreshWash@2026",
        },
    )
    assert dup_email.status_code == 409
    assert dup_email.json()["code"] == "EMAIL_EXISTS"

    # Duplicate normalized phone -> 409
    dup_phone = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Dup Phone",
            "email": "unique@example.com",
            "phone": "+919811111111",
            "password": "FreshWash@2026",
        },
    )
    assert dup_phone.status_code == 409
    assert dup_phone.json()["code"] == "PHONE_EXISTS"

    # Verify referral count via /users/me/referral
    login = client.post("/api/v1/auth/login", json={"email": "ref1@example.com", "password": "FreshWash@2026"})
    token = login.json()["access_token"]
    ref_res = client.get("/api/v1/users/me/referral", headers=_auth_header(token))
    assert ref_res.status_code == 200
    assert ref_res.json() == {"referral_code": ref_code, "referred_count": 1}


@pytest.mark.parametrize(
    "phone,password",
    [
        ("5876543210", "FreshWash@2026"),  # invalid Indian phone prefix
        ("98765", "FreshWash@2026"),  # too short phone
        ("9876543210", "weak"),  # weak password
        ("9876543210", "nouppercase1!"),  # missing uppercase
        ("9876543210", "NoDigitHere!"),  # missing digit
        ("9876543210", "customer@2026A"),  # contains email local-part
    ],
)
def test_register_validation_rejects_bad_inputs(client, phone, password):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bad Input",
            "email": "customer@example.com",
            "phone": phone,
            "password": password,
        },
    )
    assert res.status_code == 422


# ---------------------------------------------------------------------------
# Login, cookies, account status, portal matching
# ---------------------------------------------------------------------------
def test_login_issues_jwt_and_httponly_refresh_cookie(client, create_user_with_role):
    create_user_with_role(RoleCode.CUSTOMER, email="cust@example.com", password="Customer@123")
    res = client.post("/api/v1/auth/login", json={"email": "cust@example.com", "password": "Customer@123"})
    assert res.status_code == 200
    data = res.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 900
    assert data["user"]["role"] == RoleCode.CUSTOMER

    set_cookie = res.headers.get("set-cookie", "").lower()
    assert "lw_refresh=" in set_cookie
    assert "httponly" in set_cookie
    assert "path=/api/v1/auth" in set_cookie

    me = client.get("/api/v1/auth/me", headers=_auth_header(data["access_token"]))
    assert me.status_code == 200
    assert me.json()["email"] == "cust@example.com"


def test_login_rejects_wrong_password_inactive_user_and_wrong_portal(client, create_user_with_role):
    create_user_with_role(RoleCode.CUSTOMER, email="active@example.com", password="Customer@123")
    create_user_with_role(RoleCode.CUSTOMER, email="inactive@example.com", password="Customer@123", is_active=False)

    bad = client.post("/api/v1/auth/login", json={"email": "active@example.com", "password": "Wrong@123"})
    missing = client.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "Wrong@123"})
    assert bad.status_code == 401
    assert missing.status_code == 401
    assert bad.json()["detail"] == missing.json()["detail"]

    deactivated = client.post("/api/v1/auth/login", json={"email": "inactive@example.com", "password": "Customer@123"})
    assert deactivated.status_code == 403
    assert deactivated.json()["code"] == "ACCOUNT_INACTIVE"

    wrong_portal = client.post(
        "/api/v1/auth/login",
        json={"email": "active@example.com", "password": "Customer@123", "portal": "admin"},
    )
    assert wrong_portal.status_code == 403
    assert wrong_portal.json()["code"] == "PORTAL_MISMATCH"


# ---------------------------------------------------------------------------
# Refresh token rotation, reuse detection, CSRF, logout
# ---------------------------------------------------------------------------
def test_refresh_rotation_and_reuse_detection_revokes_family(client, create_user_with_role, db_session):
    create_user_with_role(RoleCode.CUSTOMER, email="rot@example.com", password="Customer@123")
    login_res = client.post("/api/v1/auth/login", json={"email": "rot@example.com", "password": "Customer@123"})
    assert login_res.status_code == 200
    cookie1 = client.cookies.get("lw_refresh")
    assert cookie1

    # Rotate once -> gets cookie2
    r1 = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert r1.status_code == 200
    cookie2 = client.cookies.get("lw_refresh")
    assert cookie2 and cookie2 != cookie1

    # Attacker replays revoked cookie1 -> triggers TOKEN_REUSE_DETECTED & revokes family!
    client.cookies.set("lw_refresh", cookie1, path="/api/v1/auth")
    replay = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert replay.status_code == 401
    assert replay.json()["code"] == "TOKEN_REUSE_DETECTED"

    # Even legitimate cookie2 from the compromised family is now rejected!
    client.cookies.set("lw_refresh", cookie2, path="/api/v1/auth")
    after = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert after.status_code == 401

    audit = db_session.scalar(select(AuditLog).where(AuditLog.action == "auth.refresh_reuse_detected"))
    assert audit is not None


def test_csrf_protection_enforced_on_refresh_and_logout(client, create_user_with_role):
    create_user_with_role(RoleCode.CUSTOMER, email="csrf@example.com", password="Customer@123")
    client.post("/api/v1/auth/login", json={"email": "csrf@example.com", "password": "Customer@123"})

    no_header = client.post("/api/v1/auth/refresh")
    assert no_header.status_code == 403
    assert no_header.json()["code"] == "CSRF_FAILED"

    bad_origin = client.post(
        "/api/v1/auth/refresh",
        headers={"X-Requested-With": "LoundryWale", "Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["code"] == "CSRF_ORIGIN_DENIED"

    ok = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert ok.status_code == 200


def test_logout_and_logout_all_revoke_sessions(client, create_user_with_role, db_session):
    user = create_user_with_role(RoleCode.CUSTOMER, email="out@example.com", password="Customer@123")
    l1 = client.post("/api/v1/auth/login", json={"email": "out@example.com", "password": "Customer@123"})
    token = l1.json()["access_token"]
    cookie_device1 = client.cookies.get("lw_refresh")

    # Single logout revokes device1 cookie
    out = client.post("/api/v1/auth/logout", headers=CSRF_HEADERS)
    assert out.status_code == 200
    client.cookies.set("lw_refresh", cookie_device1, path="/api/v1/auth")
    assert client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS).status_code == 401

    # Log in on two devices then call logout-all
    client.post("/api/v1/auth/login", json={"email": "out@example.com", "password": "Customer@123"})
    client.post("/api/v1/auth/login", json={"email": "out@example.com", "password": "Customer@123"})
    out_all = client.post("/api/v1/auth/logout-all", headers=_auth_header(token))
    assert out_all.status_code == 200

    active_tokens = db_session.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
    ).all()
    assert len(active_tokens) == 0


# ---------------------------------------------------------------------------
# Forgot password, reset password, change password, profile update
# ---------------------------------------------------------------------------
def test_forgot_and_reset_password_flow(client, create_user_with_role, monkeypatch):
    create_user_with_role(RoleCode.CUSTOMER, email="resetme@example.com", password="OldPassword@1")
    captured: dict[str, str] = {}

    def _fake_send(*, to_email: str, full_name: str, reset_url: str) -> bool:
        captured["to"] = to_email
        captured["url"] = reset_url
        return True

    monkeypatch.setattr(email_service, "send_password_reset_email", _fake_send)

    # Non-existent email returns same 202
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "ghost@example.com"})
    assert unknown.status_code == 202
    assert "url" not in captured

    # Existing email dispatches reset link
    known = client.post("/api/v1/auth/forgot-password", json={"email": "resetme@example.com"})
    assert known.status_code == 202
    assert known.json() == unknown.json()
    assert "token=" in captured["url"]
    raw_token = captured["url"].split("token=", 1)[1]

    # Reset password succeeds once
    rst = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "NewPassword@2"},
    )
    assert rst.status_code == 200

    # Token cannot be reused
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "AnotherPass@3"},
    )
    assert reuse.status_code == 400

    # Old password fails, new password succeeds
    assert client.post("/api/v1/auth/login", json={"email": "resetme@example.com", "password": "OldPassword@1"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "resetme@example.com", "password": "NewPassword@2"}).status_code == 200


def test_profile_update_and_change_password(client, create_user_with_role):
    create_user_with_role(RoleCode.CUSTOMER, email="prof@example.com", phone="9876511111", password="OldPassword@1")
    login = client.post("/api/v1/auth/login", json={"email": "prof@example.com", "password": "OldPassword@1"})
    token = login.json()["access_token"]

    upd = client.patch(
        "/api/v1/users/me",
        headers=_auth_header(token),
        json={"full_name": "Updated Name", "phone": "9876522222"},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Updated Name"
    assert upd.json()["phone"] == "+919876522222"

    # Wrong current password rejected
    bad_cp = client.post(
        "/api/v1/auth/change-password",
        headers=_auth_header(token),
        json={"current_password": "Wrong@123", "new_password": "NewPassword@2"},
    )
    assert bad_cp.status_code == 400

    # Same password rejected
    same_cp = client.post(
        "/api/v1/auth/change-password",
        headers=_auth_header(token),
        json={"current_password": "OldPassword@1", "new_password": "OldPassword@1"},
    )
    assert same_cp.status_code == 400

    # Valid password change succeeds
    ok_cp = client.post(
        "/api/v1/auth/change-password",
        headers=_auth_header(token),
        json={"current_password": "OldPassword@1", "new_password": "NewPassword@2"},
    )
    assert ok_cp.status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": "prof@example.com", "password": "NewPassword@2"}).status_code == 200


# ---------------------------------------------------------------------------
# RBAC enforcement across all 5 roles & expired/tampered JWT checks
# ---------------------------------------------------------------------------
def test_rbac_enforced_across_all_five_roles(client, create_user_with_role):
    tokens: dict[str, str] = {}
    for role in (
        RoleCode.SUPER_ADMIN,
        RoleCode.ADMIN,
        RoleCode.CUSTOMER,
        RoleCode.DELIVERY_STAFF,
        RoleCode.LAUNDRY_OPERATOR,
    ):
        u = create_user_with_role(role, password="RolePass@123")
        r = client.post("/api/v1/auth/login", json={"email": u.email, "password": "RolePass@123"})
        assert r.status_code == 200
        tokens[role] = r.json()["access_token"]

    # Unauthenticated -> 401
    assert client.get("/api/v1/auth/portal/admin").status_code == 401

    # Admin portal: super_admin + admin only
    assert client.get("/api/v1/auth/portal/admin", headers=_auth_header(tokens[RoleCode.SUPER_ADMIN])).status_code == 200
    assert client.get("/api/v1/auth/portal/admin", headers=_auth_header(tokens[RoleCode.ADMIN])).status_code == 200
    assert client.get("/api/v1/auth/portal/admin", headers=_auth_header(tokens[RoleCode.CUSTOMER])).status_code == 403
    assert client.get("/api/v1/auth/portal/admin", headers=_auth_header(tokens[RoleCode.DELIVERY_STAFF])).status_code == 403
    assert client.get("/api/v1/auth/portal/admin", headers=_auth_header(tokens[RoleCode.LAUNDRY_OPERATOR])).status_code == 403

    # Super Admin permission (roles:manage): super_admin only (even admin gets 403)
    assert client.get("/api/v1/auth/portal/super-admin", headers=_auth_header(tokens[RoleCode.SUPER_ADMIN])).status_code == 200
    assert client.get("/api/v1/auth/portal/super-admin", headers=_auth_header(tokens[RoleCode.ADMIN])).status_code == 403

    # Delivery staff portal
    assert client.get("/api/v1/auth/portal/staff", headers=_auth_header(tokens[RoleCode.DELIVERY_STAFF])).status_code == 200
    assert client.get("/api/v1/auth/portal/staff", headers=_auth_header(tokens[RoleCode.CUSTOMER])).status_code == 403

    # Laundry operator portal
    assert client.get("/api/v1/auth/portal/operator", headers=_auth_header(tokens[RoleCode.LAUNDRY_OPERATOR])).status_code == 200
    assert client.get("/api/v1/auth/portal/operator", headers=_auth_header(tokens[RoleCode.DELIVERY_STAFF])).status_code == 403


def test_expired_and_tampered_jwt_rejected(client, create_user_with_role):
    user = create_user_with_role(RoleCode.CUSTOMER)
    settings = get_settings()
    expired = jwt.encode(
        {
            "sub": str(user.id),
            "role": RoleCode.CUSTOMER,
            "type": "access",
            "jti": "expired-1",
            "iat": int((datetime.now(UTC) - timedelta(hours=2)).timestamp()),
            "exp": int((datetime.now(UTC) - timedelta(hours=1)).timestamp()),
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    res_exp = client.get("/api/v1/auth/me", headers=_auth_header(expired))
    assert res_exp.status_code == 401
    assert res_exp.json()["code"] == "TOKEN_EXPIRED"

    res_bad = client.get("/api/v1/auth/me", headers=_auth_header("not.a.real.jwt"))
    assert res_bad.status_code == 401
    assert res_bad.json()["code"] == "INVALID_TOKEN"


def test_login_rate_limiting_triggers_429(client, create_user_with_role):
    create_user_with_role(RoleCode.CUSTOMER, email="rl@example.com", password="Customer@123")
    for _ in range(10):
        r = client.post("/api/v1/auth/login", json={"email": "rl@example.com", "password": "Wrong@123"})
        assert r.status_code == 401
    blocked = client.post("/api/v1/auth/login", json={"email": "rl@example.com", "password": "Wrong@123"})
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "RATE_LIMITED"
    assert "retry-after" in blocked.headers
