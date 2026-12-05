"""Phase 3 tests: SQLAlchemy schema metadata, MySQL DDL compilation, security, and live DB verification."""

from __future__ import annotations

import pytest
from sqlalchemy import Numeric, func, inspect, select, text
from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateIndex, CreateTable

from app.core.config import get_settings
from app.core.database import build_engine
from app.core.security import hash_password, normalize_indian_phone, verify_password
from app.models import Base, Payment, Role, Service, ServiceCategory, ServicePrice, User
from app.scripts.seed import seed_all

REQUIRED_24_TABLES = {
    "users",
    "roles",
    "permissions",
    "role_permissions",
    "user_addresses",
    "service_categories",
    "services",
    "service_prices",
    "pickup_slots",
    "bookings",
    "booking_items",
    "orders",
    "order_status_history",
    "staff_profiles",
    "order_assignments",
    "payments",
    "payment_events",
    "coupons",
    "coupon_usages",
    "reviews",
    "support_tickets",
    "notifications",
    "audit_logs",
    "application_settings",
}

SUPPORTING_9_TABLES = {
    "refresh_tokens",
    "password_reset_tokens",
    "service_areas",
    "ticket_messages",
    "media_files",
    "banners",
    "faqs",
    "contact_messages",
    "newsletter_subscribers",
}


def test_all_33_tables_registered_in_metadata():
    registered = set(Base.metadata.tables.keys())
    assert REQUIRED_24_TABLES.issubset(registered)
    assert SUPPORTING_9_TABLES.issubset(registered)
    assert len(registered) == 33


def test_mysql8_ddl_compiles_for_every_table():
    dialect = mysql.dialect()
    for table in Base.metadata.sorted_tables:
        ddl = str(CreateTable(table).compile(dialect=dialect))
        assert f"CREATE TABLE {table.name}" in ddl or f"CREATE TABLE `{table.name}`" in ddl
        assert "InnoDB" in ddl
        for idx in table.indexes:
            idx_ddl = str(CreateIndex(idx).compile(dialect=dialect))
            assert "CREATE" in idx_ddl


def test_money_columns_use_decimal_numeric():
    money_targets = [
        ("service_prices", "unit_price"),
        ("bookings", "subtotal"),
        ("bookings", "total_amount"),
        ("booking_items", "unit_price"),
        ("booking_items", "line_total"),
        ("payments", "amount"),
        ("coupons", "discount_value"),
    ]
    for table_name, col_name in money_targets:
        col = Base.metadata.tables[table_name].c[col_name]
        assert isinstance(col.type, Numeric), f"{table_name}.{col_name} must use DECIMAL/Numeric"
        assert col.type.precision == 10 and col.type.scale == 2


def test_payments_table_never_stores_card_details():
    cols = set(Payment.__table__.columns.keys())
    forbidden = {"card_number", "cvv", "cvc", "expiry", "card_expiry", "pan", "upi_pin"}
    assert cols.isdisjoint(forbidden)


def test_argon2_password_hashing_and_indian_phone_normalization():
    hashed = hash_password("Loundry@2026!")
    assert hashed != "Loundry@2026!"
    assert hashed.startswith("$argon2")
    assert verify_password("Loundry@2026!", hashed) is True
    assert verify_password("WrongPass@1", hashed) is False
    assert normalize_indian_phone("9876543210") == "+919876543210"
    assert normalize_indian_phone("+91 9876543210") == "+919876543210"
    with pytest.raises(ValueError):
        normalize_indian_phone("5123456789")


def test_alembic_initial_migration_upgrade_downgrade_roundtrip(tmp_path):
    """Verify the Alembic migration upgrades, creates all 33 tables, and downgrades cleanly."""
    from pathlib import Path

    from alembic import command
    from alembic.config import Config
    from sqlalchemy import create_engine

    db_file = tmp_path / "alembic_roundtrip.db"
    url = f"sqlite:///{db_file.as_posix()}"
    ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    cfg = Config(str(ini_path))
    cfg.attributes["database_url"] = url

    command.upgrade(cfg, "head")
    eng = create_engine(url)
    try:
        tables = set(inspect(eng).get_table_names())
        assert REQUIRED_24_TABLES.issubset(tables)
        assert SUPPORTING_9_TABLES.issubset(tables)
    finally:
        eng.dispose()

    command.downgrade(cfg, "base")
    eng2 = create_engine(url)
    try:
        remaining = set(inspect(eng2).get_table_names()) - {"alembic_version"}
        assert remaining == set()
    finally:
        eng2.dispose()


def _reachable_test_mysql_url() -> str | None:
    """Return TEST_DATABASE_URL only if configured with real host and reachable."""
    get_settings.cache_clear()
    settings = get_settings()
    url = settings.TEST_DATABASE_URL.strip()
    if not url or "USER:PASSWORD" in url or "@HOST:" in url:
        return None
    try:
        engine = build_engine(url, pooled=False)
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        engine.dispose()
        return url
    except Exception:
        return None


def test_live_mysql_schema_and_idempotent_seed():
    """Verify full table creation, FK constraints, and idempotent seeding on real MySQL."""
    url = _reachable_test_mysql_url()
    if url is None:
        pytest.skip("Live MySQL TEST_DATABASE_URL not configured/reachable yet")

    from sqlalchemy.orm import sessionmaker

    engine = build_engine(url, pooled=False)
    try:
        Base.metadata.drop_all(engine)
        Base.metadata.create_all(engine)

        inspector = inspect(engine)
        db_tables = set(inspector.get_table_names())
        assert REQUIRED_24_TABLES.issubset(db_tables)
        assert SUPPORTING_9_TABLES.issubset(db_tables)

        SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
        with SessionLocal() as session:
            first = seed_all(session)
            session.commit()
            assert first["roles_added"] == 5
            assert first["categories_added"] == 8
            assert first["services_added"] == 8
            assert first["prices_added"] >= 20
            assert first["pickup_slots_added"] == 70

            # Second run must be completely idempotent (0 new rows).
            second = seed_all(session)
            session.commit()
            assert all(v == 0 for v in second.values()), f"Seed not idempotent: {second}"

            assert session.scalar(select(func.count(Role.id))) == 5
            assert session.scalar(select(func.count(ServiceCategory.id))) == 8
            assert session.scalar(select(func.count(Service.id))) == 8
            assert session.scalar(select(func.count(ServicePrice.id))) >= 20

            # Verify no seeded user stores plain-text passwords.
            users = session.scalars(select(User)).all()
            for u in users:
                assert u.password_hash.startswith("$argon2")
    finally:
        engine.dispose()
