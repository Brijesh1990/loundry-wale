"""Phase 1 smoke tests: health endpoint, security headers, config validation."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core import database
from app.core.config import Settings


def test_health_reports_db_up(client, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "up")
    for path in ("/health", "/api/v1/health"):
        res = client.get(path)
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database"] == "up"
        assert body["app"] == "Loundry Wale"


def test_health_reports_db_down_with_503(client, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "down")
    res = client.get("/health")
    assert res.status_code == 503
    assert res.json()["status"] == "degraded"


def test_health_never_leaks_connection_details(client, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "down")
    text = client.get("/health").text.lower()
    for leak in ("mysql", "password", "pymysql", "@"):
        assert leak not in text


def test_security_headers_present(client, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "up")
    res = client.get("/health")
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert "x-request-id" in res.headers


def test_cors_allows_only_configured_origin(client, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "up")
    ok = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    bad = client.get("/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in bad.headers


def test_openapi_docs_available(client):
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/docs").status_code == 200


def test_production_rejects_insecure_settings():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, APP_ENV="production")


def test_production_accepts_secure_settings():
    s = Settings(
        _env_file=None,
        APP_ENV="production",
        SECRET_KEY="a" * 40,
        JWT_SECRET_KEY="b" * 40,
        DATABASE_URL="mysql+pymysql://u:p@db.example:3306/lw",
        FRONTEND_URL="https://loundry-wale.vercel.app",
        CORS_ORIGINS="https://loundry-wale.vercel.app",
        REFRESH_COOKIE_SECURE=True,
    )
    assert s.cors_origins_list == ["https://loundry-wale.vercel.app"]
