"""Health check endpoints."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Response, status
from pydantic import BaseModel

from app.core import database
from app.core.config import get_settings

router = APIRouter(tags=["Health"])


class HealthResponse(BaseModel):
    status: str
    app: str
    version: str
    environment: str
    database: str
    time: datetime


@router.get("/health", response_model=HealthResponse, summary="Application and database health")
def health(response: Response) -> HealthResponse:
    """Report service health. Returns 503 when the database is not reachable.

    Connection details are never included in the response.
    """
    settings = get_settings()
    db_state = database.check_database()
    healthy = db_state == "up"
    if not healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(
        status="ok" if healthy else "degraded",
        app=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.APP_ENV,
        database=db_state,
        time=datetime.now(UTC),
    )
