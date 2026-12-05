"""Database engine, session factory and FastAPI session dependency.

The engine is created lazily so the application can start (and report a
"not_configured" health state) before database credentials are provided.
"""

from __future__ import annotations

import logging
from collections.abc import Generator
from functools import lru_cache
from typing import Any

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _connect_args(url: str) -> dict[str, Any]:
    if not url.lower().startswith("mysql"):
        return {}
    settings = get_settings()
    args: dict[str, Any] = {"connect_timeout": 10, "charset": "utf8mb4"}
    if settings.DB_SSL_CA:
        args["ssl"] = {"ca": settings.DB_SSL_CA}
    elif settings.DB_SSL_REQUIRED:
        # Encrypt the connection using the system trust store.
        args["ssl"] = {"check_hostname": True}
    return args


def build_engine(url: str, *, pooled: bool = True) -> Engine:
    """Create an engine for the given database URL.

    ``pooled=False`` uses ``NullPool`` (migrations, one-off scripts).
    """
    settings = get_settings()
    connect_args = _connect_args(url)
    if not pooled:
        return create_engine(url, poolclass=NullPool, echo=settings.DB_ECHO, connect_args=connect_args)
    return create_engine(
        url,
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        pool_recycle=settings.DB_POOL_RECYCLE_SECONDS,
        pool_pre_ping=True,
        echo=settings.DB_ECHO,
        connect_args=connect_args,
    )


@lru_cache
def get_engine() -> Engine:
    settings = get_settings()
    if not settings.database_configured:
        raise RuntimeError("DATABASE_URL is not configured")
    return build_engine(settings.DATABASE_URL)


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(), autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding one session per request.

    Services own commit boundaries; any unhandled exception rolls back.
    """
    session = get_session_factory()()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database() -> str:
    """Return ``up``, ``down`` or ``not_configured`` without leaking details."""
    if not get_settings().database_configured:
        return "not_configured"
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        return "up"
    except Exception as exc:  # noqa: BLE001 - health check must never raise
        logger.warning("Database health check failed: %s", exc.__class__.__name__)
        return "down"
