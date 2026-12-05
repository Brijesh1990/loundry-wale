"""Create configured MySQL databases (utf8mb4) if they do not already exist.

Usage:
    python -m app.scripts.init_db            # creates DATABASE_URL database (+ TEST_DATABASE_URL if set)
"""

from __future__ import annotations

import re

import pymysql
from sqlalchemy.engine import make_url

from app.core.config import get_settings

_SAFE_DB_NAME_RE = re.compile(r"^[A-Za-z0-9_]+$")


def ensure_database(url_str: str) -> str:
    """Create the MySQL schema referenced by ``url_str`` if missing."""
    url = make_url(url_str)
    db_name = url.database
    if not db_name or not _SAFE_DB_NAME_RE.match(db_name):
        raise ValueError(f"Unsafe or missing MySQL database name: {db_name!r}")

    settings = get_settings()
    ssl_arg = None
    if settings.DB_SSL_CA:
        ssl_arg = {"ca": settings.DB_SSL_CA}
    elif settings.DB_SSL_REQUIRED:
        ssl_arg = {"check_hostname": True}

    conn = pymysql.connect(
        host=url.host or "localhost",
        port=url.port or 3306,
        user=url.username,
        password=url.password or "",
        ssl=ssl_arg,
        connect_timeout=10,
        autocommit=True,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
            )
    finally:
        conn.close()
    return db_name


def main() -> None:
    settings = get_settings()
    if not settings.database_configured:
        raise SystemExit("DATABASE_URL is not configured in backend/.env")

    primary = ensure_database(settings.DATABASE_URL)
    print(f"Database ready: {primary}")

    if settings.TEST_DATABASE_URL.strip():
        test_db = ensure_database(settings.TEST_DATABASE_URL)
        print(f"Test database ready: {test_db}")


if __name__ == "__main__":
    main()
