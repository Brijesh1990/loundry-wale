"""Production startup entrypoint for Render Web Services.

Validates mandatory environment settings fail-fast, optionally runs Alembic
migrations and idempotent seeding, then hands off cleanly to Uvicorn bound to
``0.0.0.0:$PORT`` with reverse-proxy header forwarding enabled.
"""

from __future__ import annotations

import logging
import os
import subprocess
import sys

from app.core.config import get_settings

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s [render.start] %(message)s",
)
logger = logging.getLogger("render.start")


def _flag(name: str, *, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def main() -> None:
    # 1. Fail fast if production environment variables are missing or insecure.
    settings = get_settings()
    logger.info(
        "Validated configuration for %s (env=%s, db_configured=%s, ssl_required=%s)",
        settings.APP_NAME,
        settings.APP_ENV,
        settings.database_configured,
        settings.DB_SSL_REQUIRED,
    )

    # 2. Apply Alembic migrations before serving traffic (works on both Render Free & Paid plans).
    if _flag("RUN_MIGRATIONS_ON_STARTUP", default=True) and settings.database_configured:
        logger.info("Running Alembic migrations: alembic upgrade head")
        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)

    # 3. Optional one-time idempotent seed (set RUN_SEED_ON_STARTUP=true for initial bootstrap, then false).
    if _flag("RUN_SEED_ON_STARTUP", default=False) and settings.database_configured:
        logger.info("Running idempotent database seed: python -m app.scripts.seed")
        subprocess.run([sys.executable, "-m", "app.scripts.seed"], check=True)

    # 4. Launch Uvicorn on $PORT with Render proxy-header support.
    port = os.getenv("PORT", "8000")
    workers = os.getenv("WEB_CONCURRENCY", "1")
    cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "app.main:app",
        "--host",
        "0.0.0.0",
        "--port",
        port,
        "--workers",
        workers,
        "--proxy-headers",
        "--forwarded-allow-ips",
        "*",
    ]
    logger.info("Starting Uvicorn on 0.0.0.0:%s (workers=%s)", port, workers)
    if os.name == "posix":
        os.execv(sys.executable, cmd)
    raise SystemExit(subprocess.call(cmd))


if __name__ == "__main__":
    main()
