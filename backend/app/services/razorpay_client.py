"""Razorpay REST API client (httpx) and constant-time HMAC-SHA256 signature verification.

Uses test-mode keys by default; rejects live keys outside production.
Never touches or stores payment card information.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Any

import httpx

from app.core.config import get_settings
from app.core.exceptions import AppError, BadRequestError

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"
_PLACEHOLDER_KEYS = {"", "your_key_id", "your_key_secret", "your_webhook_secret", "your_public_test_key"}


def has_configured_credentials() -> bool:
    """Return True when non-placeholder Razorpay Key ID & Secret are set."""
    settings = get_settings()
    key_id = settings.RAZORPAY_KEY_ID.strip()
    key_secret = settings.RAZORPAY_KEY_SECRET.strip()
    return key_id not in _PLACEHOLDER_KEYS and key_secret not in _PLACEHOLDER_KEYS


def simulator_enabled() -> bool:
    """Return True only when test-card simulation is opted in and no real Razorpay keys exist."""
    settings = get_settings()
    return bool(settings.PAYMENT_TEST_SIMULATOR_ENABLED and not has_configured_credentials())


def _ensure_razorpay_credentials() -> tuple[str, str]:
    settings = get_settings()
    key_id = settings.RAZORPAY_KEY_ID.strip()
    key_secret = settings.RAZORPAY_KEY_SECRET.strip()
    if key_id in _PLACEHOLDER_KEYS or key_secret in _PLACEHOLDER_KEYS:
        raise AppError(
            "Online payments (Razorpay) are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (or enable PAYMENT_TEST_SIMULATOR_ENABLED=true for sandbox test cards).",
            status_code=503,
            code="RAZORPAY_NOT_CONFIGURED",
        )
    if key_id.startswith("rzp_live_") and not settings.is_production:
        raise BadRequestError(
            "Production Razorpay keys (rzp_live_*) are blocked outside APP_ENV=production. Use rzp_test_* keys.",
            code="LIVE_KEY_BLOCKED_IN_NON_PROD",
        )
    return key_id, key_secret


def get_signing_secret(*, gateway_order_id: str | None = None) -> str:
    """Resolve the HMAC-SHA256 secret matching either real Razorpay or an opted-in simulator order."""
    if has_configured_credentials():
        return get_settings().RAZORPAY_KEY_SECRET.strip()
    if simulator_enabled() and (gateway_order_id or "").startswith("order_sim_"):
        return f"{get_settings().SECRET_KEY}:razorpay-simulator"
    raise AppError(
        "Online payments (Razorpay) are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        status_code=503,
        code="RAZORPAY_NOT_CONFIGURED",
    )


def sign_payment_signature(*, razorpay_order_id: str, razorpay_payment_id: str, key_secret: str) -> str:
    """Compute HMAC-SHA256(order_id|payment_id, key_secret)."""
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    return hmac.new(key_secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def verify_payment_signature(
    *,
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    key_secret: str,
) -> bool:
    """Verify Razorpay Checkout callback signature: HMAC-SHA256(order_id|payment_id, key_secret)."""
    if not razorpay_signature or not key_secret:
        return False
    expected = sign_payment_signature(
        razorpay_order_id=razorpay_order_id,
        razorpay_payment_id=razorpay_payment_id,
        key_secret=key_secret,
    )
    return hmac.compare_digest(expected, razorpay_signature.strip())


def verify_webhook_signature(*, raw_body: bytes, signature: str, webhook_secret: str) -> bool:
    """Verify Razorpay webhook header ``X-Razorpay-Signature`` against raw request body."""
    if not signature or not webhook_secret or webhook_secret in _PLACEHOLDER_KEYS:
        return False
    expected = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip())


def create_order(*, amount_paise: int, receipt: str, notes: dict[str, str] | None = None) -> dict[str, Any]:
    """Create a Razorpay order in INR (amount strictly in paise)."""
    if simulator_enabled():
        return {
            "id": f"order_sim_{secrets.token_hex(8)}",
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt[:40],
            "mode": "test_simulator",
        }
    key_id, key_secret = _ensure_razorpay_credentials()
    payload: dict[str, Any] = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(
                f"{RAZORPAY_API_BASE}/orders",
                auth=(key_id, key_secret),
                json=payload,
            )
    except httpx.HTTPError as exc:
        raise AppError(
            "Unable to reach Razorpay payment gateway. Please try again.",
            status_code=502,
            code="GATEWAY_UNREACHABLE",
        ) from exc

    if res.status_code >= 400:
        raise AppError(
            "Payment gateway rejected order creation. Check Razorpay test credentials.",
            status_code=502,
            code="GATEWAY_ORDER_FAILED",
        )
    return res.json()


def create_refund(
    *, gateway_payment_id: str, amount_paise: int, notes: dict[str, str] | None = None
) -> dict[str, Any]:
    """Initiate a full or partial refund through Razorpay Refunds API."""
    if simulator_enabled() and gateway_payment_id.startswith("pay_sim_"):
        return {
            "id": f"rfnd_sim_{secrets.token_hex(8)}",
            "amount": amount_paise,
            "status": "processed",
            "mode": "test_simulator",
        }
    key_id, key_secret = _ensure_razorpay_credentials()
    payload: dict[str, Any] = {"amount": amount_paise, "notes": notes or {}}
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(
                f"{RAZORPAY_API_BASE}/payments/{gateway_payment_id}/refund",
                auth=(key_id, key_secret),
                json=payload,
            )
    except httpx.HTTPError as exc:
        raise AppError(
            "Unable to reach Razorpay refund API.",
            status_code=502,
            code="GATEWAY_UNREACHABLE",
        ) from exc

    if res.status_code >= 400:
        raise AppError(
            "Payment gateway rejected refund request.",
            status_code=502,
            code="GATEWAY_REFUND_FAILED",
        )
    return res.json()
