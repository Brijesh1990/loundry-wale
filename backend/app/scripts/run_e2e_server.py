"""Isolated E2E test server launcher for Playwright browser verification.

Creates a fresh temporary SQLite database, seeds all catalog/slots/roles plus
deterministic E2E staff accounts, blocks outbound SMTP, stubs only the external
Razorpay order-creation HTTP call while preserving REAL server-side HMAC-SHA256
signature verification, and serves FastAPI on http://127.0.0.1:8000.

NEVER used in production.
"""

from __future__ import annotations

import atexit
import os
import secrets
import tempfile
from datetime import date
from pathlib import Path

# Configure deterministic test environment before importing app modules.
_TMP_DIR = Path(tempfile.mkdtemp(prefix="lw_e2e_"))
_DB_FILE = _TMP_DIR / "e2e.sqlite"

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_FILE.as_posix()}"
os.environ["RAZORPAY_KEY_ID"] = "rzp_test_e2e_key"
os.environ["RAZORPAY_KEY_SECRET"] = "e2e_rzp_secret_123456"
os.environ["RAZORPAY_WEBHOOK_SECRET"] = "e2e_webhook_secret_123456"
os.environ["SMTP_HOST"] = ""
os.environ["COOKIE_SECURE"] = "false"
os.environ["CORS_ORIGINS"] = "http://127.0.0.1:5179,http://localhost:5179,http://127.0.0.1:5173,http://localhost:5173"

import uvicorn
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import generate_referral_code, hash_password, normalize_indian_phone
from app.main import create_app
from app.models import Base, Role, StaffProfile, User
from app.models.enums import RoleCode
from app.scripts.seed import seed_all
from app.services import email_service, razorpay_client


def _cleanup() -> None:
    try:
        if _DB_FILE.exists():
            _DB_FILE.unlink()
        if _TMP_DIR.exists():
            _TMP_DIR.rmdir()
    except OSError:
        pass


atexit.register(_cleanup)


def build_e2e_app():
    get_settings.cache_clear()
    engine = create_engine(
        f"sqlite:///{_DB_FILE.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_conn, _record) -> None:
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    with SessionLocal() as db:
        seed_all(db)

        def ensure_staff(role_code: str, name: str, email: str, phone: str, emp_code: str) -> None:
            if db.scalar(select(User).where(User.email == email)):
                return
            role = db.scalar(select(Role).where(Role.code == role_code))
            assert role is not None
            user = User(
                role_id=role.id,
                full_name=name,
                email=email,
                phone=normalize_indian_phone(phone),
                password_hash=hash_password("StrongPass@123"),
                is_active=True,
                referral_code=generate_referral_code("E2E"),
            )
            db.add(user)
            db.flush()
            db.add(
                StaffProfile(
                    user_id=user.id,
                    employee_code=emp_code,
                    vehicle_number="KA01E2E01" if role_code == RoleCode.DELIVERY_STAFF else None,
                    service_pincodes=["560034", "560102", "560038"],
                    is_available=True,
                    joined_on=date.today(),
                )
            )

        ensure_staff(
            RoleCode.SUPER_ADMIN,
            "E2E Super Admin",
            "e2e.admin@loundrywale.in",
            "9845000001",
            "LW-ADM-E2E001",
        )
        ensure_staff(
            RoleCode.DELIVERY_STAFF,
            "Ravi E2E Rider",
            "e2e.rider@loundrywale.in",
            "9845000002",
            "LW-DEL-E2E001",
        )
        ensure_staff(
            RoleCode.LAUNDRY_OPERATOR,
            "Kiran E2E Operator",
            "e2e.operator@loundrywale.in",
            "9845000003",
            "LW-OPR-E2E001",
        )
        db.commit()

    # Keep SMTP offline and stub only external Razorpay order creation HTTP call;
    # HMAC-SHA256 verification stays 100% real.
    email_service.send_email = lambda **_kwargs: False

    def _fake_create_order(*, amount_paise: int, receipt: str, notes=None):
        return {
            "id": f"order_e2e_{secrets.token_hex(6)}",
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
            "status": "created",
            "notes": notes or {},
        }

    razorpay_client.create_order = _fake_create_order

    app = create_app()

    def _override_db():
        db = SessionLocal()
        try:
            yield db
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    return app


if __name__ == "__main__":
    port = int(os.environ.get("E2E_PORT", "8009"))
    uvicorn.run(build_e2e_app(), host="127.0.0.1", port=port, log_level="warning")
