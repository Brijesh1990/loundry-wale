"""Phase 12 security hardening & performance optimization regression tests."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter


def test_security_headers_and_request_id_sanitization(client):
    # Valid X-Request-ID is echoed back cleanly.
    res_ok = client.get("/api/v1/categories", headers={"X-Request-ID": "req-abc_123.4"})
    assert res_ok.status_code == 200
    assert res_ok.headers["x-request-id"] == "req-abc_123.4"
    assert res_ok.headers["x-content-type-options"] == "nosniff"
    assert res_ok.headers["x-frame-options"] == "DENY"
    assert res_ok.headers["x-permitted-cross-domain-policies"] == "none"
    assert res_ok.headers["cross-origin-resource-policy"] == "same-site"
    assert res_ok.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"

    # Malicious / oversized X-Request-ID is discarded and replaced with a fresh UUID hex.
    res_bad = client.get(
        "/api/v1/categories",
        headers={"X-Request-ID": "evil<script>alert(1)</script>"},
    )
    assert res_bad.status_code == 200
    assert res_bad.headers["x-request-id"] != "evil<script>alert(1)</script>"
    assert len(res_bad.headers["x-request-id"]) == 32


def test_public_caching_vs_private_no_store_and_gzip(client):
    public_endpoints = [
        "/api/v1/categories",
        "/api/v1/services",
        "/api/v1/public/offers",
        "/api/v1/public/settings",
        "/api/v1/public/banners",
        "/api/v1/public/faqs",
        "/api/v1/public/testimonials",
        "/api/v1/public/service-areas/check?pincode=560034",
    ]
    for path in public_endpoints:
        res = client.get(path, headers={"Accept-Encoding": "gzip"})
        assert res.status_code == 200, f"Failed for {path}"
        cc = res.headers.get("cache-control", "")
        assert "public" in cc and "max-age=60" in cc, f"Expected public cache on {path}, got {cc!r}"

    # Verify GZip compression activates on larger JSON responses (/services).
    svc_res = client.get("/api/v1/services", headers={"Accept-Encoding": "gzip"})
    assert svc_res.status_code == 200
    assert svc_res.headers.get("content-encoding") == "gzip"

    # Private/authenticated endpoints must default to Cache-Control: no-store.
    priv_res = client.get("/api/v1/auth/me")
    assert priv_res.status_code == 401
    assert priv_res.headers.get("cache-control") == "no-store"


def test_rate_limiter_enforces_bounded_memory():
    limiter = SlidingWindowRateLimiter(max_buckets=5)
    for i in range(40):
        limiter.check(f"scope:10.0.0.{i}", max_requests=5, window_seconds=60)
    # Bounded memory cap ensures spoofed IP floods cannot grow unboundedly.
    assert len(limiter._buckets) <= 6


def test_production_config_requires_https_origins_and_frontend_url():
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            APP_ENV="production",
            SECRET_KEY="a" * 40,
            JWT_SECRET_KEY="b" * 40,
            DATABASE_URL="mysql+pymysql://u:p@db.example:3306/lw",
            FRONTEND_URL="http://localhost:5173",
            CORS_ORIGINS="https://loundry-wale.vercel.app",
            REFRESH_COOKIE_SECURE=True,
        )

    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            APP_ENV="production",
            SECRET_KEY="a" * 40,
            JWT_SECRET_KEY="b" * 40,
            DATABASE_URL="mysql+pymysql://u:p@db.example:3306/lw",
            FRONTEND_URL="https://loundry-wale.vercel.app",
            CORS_ORIGINS="http://insecure.example",
            REFRESH_COOKIE_SECURE=True,
        )
