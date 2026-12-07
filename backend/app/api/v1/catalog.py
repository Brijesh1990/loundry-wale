"""Public catalog, authoritative price calculator, pincode check, and media endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.core.rate_limit import rate_limit
from app.dependencies.auth import get_optional_user
from app.models import User
from app.repositories import catalog_repository as repo
from app.schemas.catalog import (
    CategoryOut,
    PriceCalculationRequest,
    PriceCalculationResponse,
    ServiceAreaCheckResponse,
    ServiceOut,
)
from app.services import catalog_service

router = APIRouter(tags=["Catalog & Pricing"])
_PUBLIC_CACHE = "public, max-age=60, stale-while-revalidate=300"


@router.get("/categories", response_model=list[CategoryOut], summary="List active service categories")
def list_categories(response: Response, db: Session = Depends(get_db)) -> list[CategoryOut]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return catalog_service.list_public_categories(db)


@router.get("/services", response_model=list[ServiceOut], summary="List active services with INR pricing")
def list_services(
    response: Response,
    category: str | None = Query(default=None, description="Filter by category slug"),
    featured: bool | None = Query(default=None),
    express: bool | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
) -> list[ServiceOut]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return catalog_service.list_public_services(
        db, category_slug=category, featured=featured, express_only=express, q=q
    )


@router.get("/services/{slug}", response_model=ServiceOut, summary="Get service detail and active price card")
def get_service_detail(
    slug: str, response: Response, db: Session = Depends(get_db)
) -> ServiceOut:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return catalog_service.get_public_service(db, slug)


@router.post(
    "/pricing/calculate",
    response_model=PriceCalculationResponse,
    dependencies=[Depends(rate_limit(60, 60, scope="pricing_calculate"))],
    summary="Calculate authoritative INR order estimate from database prices",
)
def calculate_price(
    payload: PriceCalculationRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
) -> PriceCalculationResponse:
    return catalog_service.calculate_pricing(db, payload, current_user=current_user)


@router.get(
    "/public/service-areas/check",
    response_model=ServiceAreaCheckResponse,
    summary="Check whether a 6-digit Indian pincode is serviceable",
)
def check_service_area(
    response: Response,
    pincode: str = Query(..., pattern=r"^[1-9]\d{5}$"),
    db: Session = Depends(get_db),
) -> ServiceAreaCheckResponse:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return catalog_service.check_pincode_serviceability(db, pincode)


@router.get("/media/{media_id}", summary="Serve persistent uploaded service image")
def read_media(media_id: int, db: Session = Depends(get_db)) -> Response:
    media = repo.get_media_by_id(db, media_id)
    if media is None:
        raise NotFoundError("Media file not found", code="MEDIA_NOT_FOUND")
    return Response(
        content=media.data,
        media_type=media.content_type,
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "ETag": f'"{media.sha256}"',
        },
    )
