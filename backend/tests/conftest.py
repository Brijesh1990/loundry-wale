"""Shared pytest fixtures supporting live MySQL 8 test DB with SQLite fallback."""

from __future__ import annotations

import os
from collections.abc import Callable, Generator

# Force isolated test environment with deterministic defaults when no local .env exists (e.g. GitHub Actions CI).
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("SECRET_KEY", "test-secret-key-at-least-32-characters-long-001")
os.environ.setdefault("JWT_SECRET_KEY", "test-jwt-secret-key-at-least-32-characters-002")
os.environ.setdefault("SEED_SUPER_ADMIN_EMAIL", "ci.admin@example.com")
os.environ.setdefault("SEED_SUPER_ADMIN_PASSWORD", "CiAdmin!Pass123")
os.environ.setdefault("SEED_SUPER_ADMIN_PHONE", "9876543210")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import build_engine, get_db
from app.core.rate_limit import reset_rate_limiter
from app.core.security import generate_referral_code, hash_password, normalize_indian_phone
from app.main import create_app
from app.models import Base, Role, User
from app.scripts.seed import seed_all
from app.services import email_service

CSRF_HEADERS = {"X-Requested-With": "LoundryWale", "Origin": "http://localhost:5173"}


def _detect_test_engine() -> tuple[Engine, str]:
    """Connect to TEST_DATABASE_URL (MySQL 8) when configured, else SQLite in-memory."""
    get_settings.cache_clear()
    url = get_settings().TEST_DATABASE_URL.strip()
    if url and "USER:PASSWORD" not in url and "@HOST:" not in url:
        try:
            eng = build_engine(url, pooled=False)
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            return eng, "mysql"
        except Exception:
            pass

    eng = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(eng, "connect")
    def _enable_sqlite_fk(dbapi_conn, _record) -> None:
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return eng, "sqlite-fallback"


@pytest.fixture(autouse=True)
def _block_outbound_smtp_in_tests(monkeypatch: pytest.MonkeyPatch) -> None:
    """Prevent pytest runs from sending real SMTP emails even when .env has SMTP credentials."""
    monkeypatch.setattr(email_service, "send_email", lambda **_kwargs: False)


@pytest.fixture(scope="session")
def test_db_info() -> Generator[tuple[Engine, str], None, None]:
    engine, backend_name = _detect_test_engine()
    yield engine, backend_name
    engine.dispose()


@pytest.fixture()
def db_session(test_db_info: tuple[Engine, str]) -> Generator[Session, None, None]:
    """Freshly migrated & seeded database session isolated per test."""
    engine, _ = test_db_info
    reset_rate_limiter()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with SessionLocal() as session:
        seed_all(session)
        session.commit()
        yield session


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """FastAPI TestClient wired to the isolated test DB session."""
    get_settings.cache_clear()
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        except Exception:
            db_session.rollback()
            raise

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def create_user_with_role(db_session: Session) -> Callable[..., User]:
    """Factory fixture to insert users for any of the 5 RBAC roles."""
    counter = {"n": 1}

    def _factory(
        role_code: str,
        *,
        email: str | None = None,
        phone: str | None = None,
        password: str = "StrongPass@123",
        full_name: str = "Test User",
        is_active: bool = True,
    ) -> User:
        idx = counter["n"]
        counter["n"] += 1
        role = db_session.scalar(select(Role).where(Role.code == role_code))
        assert role is not None, f"Role {role_code} not seeded"
        user = User(
            role_id=role.id,
            full_name=full_name,
            email=(email or f"{role_code}{idx}@example.com").lower(),
            phone=normalize_indian_phone(phone or f"9876500{idx:03d}"),
            password_hash=hash_password(password),
            is_active=is_active,
            referral_code=generate_referral_code("LW"),
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
        return user

    return _factory
