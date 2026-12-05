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
    except Exception as exc:  # noqa: BLE001 - never crash application workflow on SMTP errors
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


def send_booking_confirmation_email(
    *,
    to_email: str,
    full_name: str,
    booking_number: str,
    order_number: str,
    pickup_window: str,
    total_inr: str,
) -> bool:
    """Notify customer when a laundry pickup booking is confirmed."""
    subject = f"Booking Confirmed – {booking_number} | Loundry Wale"
    body = (
        f"Hi {full_name},\n\n"
        f"Your doorstep laundry pickup is confirmed!\n"
        f"Booking #: {booking_number}\n"
        f"Order #: {order_number}\n"
        f"Pickup Window: {pickup_window}\n"
        f"Total Amount: ₹{total_inr}\n\n"
        "Track your laundry live anytime from your Loundry Wale dashboard.\n\n"
        "— Loundry Wale (Your Laundry, Our Responsibility.)"
    )
    return send_email(to_email=to_email, subject=subject, body_text=body)


def send_order_status_email(
    *,
    to_email: str,
    full_name: str,
    order_number: str,
    status_label: str,
    note: str | None = None,
) -> bool:
    """Notify customer on key order lifecycle milestones."""
    subject = f"Order {order_number} Update: {status_label} | Loundry Wale"
    extra = f"\nNote: {note}\n" if note else "\n"
    body = (
        f"Hi {full_name},\n\n"
        f"Your Loundry Wale order {order_number} is now: {status_label}.{extra}\n"
        "Log in to your dashboard for the live tracking timeline and GST invoice.\n\n"
        "— Loundry Wale Team"
    )
    return send_email(to_email=to_email, subject=subject, body_text=body)


def send_payment_receipt_email(
    *,
    to_email: str,
    full_name: str,
    order_number: str,
    amount_inr: str,
    reference: str,
) -> bool:
    """Notify customer when a payment is verified and captured."""
    subject = f"Payment Receipt ₹{amount_inr} – {order_number} | Loundry Wale"
    body = (
        f"Hi {full_name},\n\n"
        f"Thank you! We received your payment of ₹{amount_inr} for order {order_number}.\n"
        f"Transaction Reference: {reference}\n\n"
        "Your GST invoice is available in your Loundry Wale portal.\n\n"
        "— Loundry Wale Team"
    )
    return send_email(to_email=to_email, subject=subject, body_text=body)


def send_ticket_reply_email(
    *,
    to_email: str,
    full_name: str,
    ticket_number: str,
    ticket_subject: str,
    reply_message: str,
) -> bool:
    """Notify customer when support replies to their ticket."""
    subject = f"Support Reply [{ticket_number}]: {ticket_subject}"
    body = (
        f"Hi {full_name},\n\n"
        f"Our customer care team replied to your ticket {ticket_number}:\n\n"
        f"{reply_message}\n\n"
        "Sign in to Loundry Wale to view the full thread or send a follow-up.\n\n"
        "— Loundry Wale Support"
    )
    return send_email(to_email=to_email, subject=subject, body_text=body)
