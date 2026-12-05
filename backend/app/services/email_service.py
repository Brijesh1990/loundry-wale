"""Transactional email service (SMTP STARTTLS in prod; safe log fallback in dev/test)."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger("app.email")


def send_email(*, to_email: str, subject: str, body_text: str) -> bool:
    """Send a plain-text email via SMTP when configured; log safely otherwise."""
    settings = get_settings()
    if not settings.smtp_configured:
        if settings.APP_ENV == "development":
            logger.info("[DEV EMAIL] to=%s subject=%r body=%s", to_email, subject, body_text)
        else:
            logger.info("[EMAIL SKIPPED - SMTP not configured] to=%s subject=%r", to_email, subject)
        return False

    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:  # noqa: BLE001 - never crash background email dispatch
        logger.error("SMTP delivery failed (%s) for subject=%r", exc.__class__.__name__, subject)
        return False


def send_password_reset_email(*, to_email: str, full_name: str, reset_url: str) -> bool:
    """Dispatch a single-use password reset link valid for 30 minutes."""
    subject = "Reset your Loundry Wale password"
    body = (
        f"Hi {full_name},\n\n"
        "We received a request to reset your Loundry Wale password.\n"
        f"Use this single-use link within 30 minutes:\n{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email.\n\n"
        "— Loundry Wale Team"
    )
    return send_email(to_email=to_email, subject=subject, body_text=body)
