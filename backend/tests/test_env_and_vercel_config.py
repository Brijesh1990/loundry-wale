"""Phase 15–16 verification tests: Vercel SPA config, .env.example hygiene, and startup env validation."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import Settings

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_vercel_json_spa_routing_and_security_headers():
    vercel_path = REPO_ROOT / "frontend" / "vercel.json"
    cfg = json.loads(vercel_path.read_text(encoding="utf-8"))

    assert cfg["framework"] == "vite"
    assert cfg["buildCommand"] == "npm run build"
    assert cfg["outputDirectory"] == "dist"

    rewrites = cfg.get("rewrites", [])
    assert any(r.get("source") == "/(.*)" and r.get("destination") == "/index.html" for r in rewrites)

    header_rules = {rule["source"]: {h["key"]: h["value"] for h in rule["headers"]} for rule in cfg.get("headers", [])}
    assert "immutable" in header_rules["/assets/(.*)"]["Cache-Control"]
    assert "no-store" in header_rules["/index.html"]["Cache-Control"]
    assert header_rules["/(.*)"]["X-Frame-Options"] == "DENY"
    assert header_rules["/(.*)"]["X-Content-Type-Options"] == "nosniff"
    assert "max-age=31536000" in header_rules["/(.*)"]["Strict-Transport-Security"]


def test_frontend_env_example_contains_only_public_vite_variables():
    lines = [
        line.strip()
        for line in (REPO_ROOT / "frontend" / ".env.example").read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    keys = [line.split("=", 1)[0].strip() for line in lines]
    assert set(keys) == {"VITE_API_BASE_URL", "VITE_APP_NAME", "VITE_RAZORPAY_KEY_ID"}
    for key in keys:
        assert key.startswith("VITE_")


def test_backend_env_example_documents_all_required_phase16_variables():
    text = (REPO_ROOT / "backend" / ".env.example").read_text(encoding="utf-8")
    required_keys = (
        "APP_NAME",
        "APP_ENV",
        "SECRET_KEY",
        "DATABASE_URL",
        "JWT_SECRET_KEY",
        "JWT_ACCESS_TOKEN_EXPIRE_MINUTES",
        "JWT_REFRESH_TOKEN_EXPIRE_DAYS",
        "FRONTEND_URL",
        "CORS_ORIGINS",
        "RAZORPAY_KEY_ID",
        "RAZORPAY_KEY_SECRET",
        "RAZORPAY_WEBHOOK_SECRET",
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_USERNAME",
        "SMTP_PASSWORD",
    )
    for key in required_keys:
        assert f"{key}=" in text, f"Missing {key} in backend/.env.example"


def test_production_startup_validation_rejects_template_db_weak_jwt_and_incomplete_integrations():
    valid_base = dict(
        _env_file=None,
        APP_ENV="production",
        SECRET_KEY="s" * 40,
        JWT_SECRET_KEY="j" * 40,
        DATABASE_URL="mysql+pymysql://appuser:RealStrongPass@db.cloud.example:3306/loundry_wale",
        FRONTEND_URL="https://loundry-wale.vercel.app",
        CORS_ORIGINS="https://loundry-wale.vercel.app",
        REFRESH_COOKIE_SECURE=True,
    )

    # Valid baseline succeeds.
    assert Settings(**valid_base).is_production is True

    # Rejects template placeholder DATABASE_URL.
    with pytest.raises(ValidationError):
        Settings(**{**valid_base, "DATABASE_URL": "mysql+pymysql://USER:PASSWORD@HOST:3306/DATABASE"})

    # Rejects unsafe JWT algorithm.
    with pytest.raises(ValidationError):
        Settings(**{**valid_base, "JWT_ALGORITHM": "none"})

    # Rejects SameSite=none without Secure=true.
    with pytest.raises(ValidationError):
        Settings(_env_file=None, APP_ENV="development", REFRESH_COOKIE_SAMESITE="none", REFRESH_COOKIE_SECURE=False)

    # Rejects RAZORPAY_KEY_ID without non-placeholder secret.
    with pytest.raises(ValidationError):
        Settings(**{**valid_base, "RAZORPAY_KEY_ID": "rzp_test_123456", "RAZORPAY_KEY_SECRET": "your_key_secret"})

    # Rejects SMTP_HOST without SMTP_FROM_EMAIL.
    with pytest.raises(ValidationError):
        Settings(**{**valid_base, "SMTP_HOST": "smtp.sendgrid.net", "SMTP_FROM_EMAIL": ""})

    # Rejects PAYMENT_TEST_SIMULATOR_ENABLED=true alongside live Razorpay keys.
    with pytest.raises(ValidationError):
        Settings(
            **{
                **valid_base,
                "RAZORPAY_KEY_ID": "rzp_live_abc123456",
                "RAZORPAY_KEY_SECRET": "live_secret_123456",
                "PAYMENT_TEST_SIMULATOR_ENABLED": True,
            }
        )
