"""Admin CRUD endpoints for categories, services, images, and dynamic INR pricing."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip
from app.dependencies.auth import require_permissions
from app.models import User
from app.schemas.catalog import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    ServiceCreate,
    ServiceOut,
    ServicePriceCreate,
    ServicePriceOut,
    ServicePriceUpdate,
    ServiceUpdate,
)
from app.services import catalog_service

router = APIRouter(prefix="/admin", tags=["Admin – Catalog & Pricing"])

_manage_services = require_permissions("services:manage")


# --- Categories ------------------------------------------------------------
@router.get("/categories", response_model=list[CategoryOut], summary="List all categories (incl. inactive)")
def admin_list_categories(
    _: User = Depends(_manage_services), db: Session = Depends(get_db)
) -> list[CategoryOut]:
    return catalog_service.list_admin_categories(db)


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> CategoryOut:
    return catalog_service.create_category(db, payload, actor=actor, ip_address=client_ip(request))


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: int,
    payload: CategoryUpdate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> CategoryOut:
    return catalog_service.update_category(
        db, category_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_category(
    category_id: int,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> None:
    catalog_service.delete_category(db, category_id, actor=actor, ip_address=client_ip(request))


# --- Services --------------------------------------------------------------
@router.get("/services", response_model=list[ServiceOut], summary="List all services (incl. inactive)")
def admin_list_services(
    category_id: int | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100),
    _: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> list[ServiceOut]:
    return catalog_service.list_admin_services(db, category_id=category_id, q=q)


@router.post("/services", response_model=ServiceOut, status_code=status.HTTP_201_CREATED)
def admin_create_service(
    payload: ServiceCreate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> ServiceOut:
    return catalog_service.create_service(db, payload, actor=actor, ip_address=client_ip(request))


@router.get("/services/{service_id}", response_model=ServiceOut)
def admin_get_service(
    service_id: int, _: User = Depends(_manage_services), db: Session = Depends(get_db)
) -> ServiceOut:
    return catalog_service.get_admin_service(db, service_id)


@router.patch("/services/{service_id}", response_model=ServiceOut)
def admin_update_service(
    service_id: int,
    payload: ServiceUpdate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> ServiceOut:
    return catalog_service.update_service(
        db, service_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.delete("/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_service(
    service_id: int,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> None:
    catalog_service.delete_service(db, service_id, actor=actor, ip_address=client_ip(request))


@router.post("/services/{service_id}/image", response_model=ServiceOut, summary="Upload service image (PNG/JPEG/WEBP, <=2MB)")
async def admin_upload_service_image(
    service_id: int,
    request: Request,
    file: UploadFile = File(...),
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> ServiceOut:
    raw_bytes = await file.read(catalog_service.MAX_IMAGE_BYTES + 1)
    return catalog_service.upload_service_image(
        db, service_id, raw_bytes, actor=actor, ip_address=client_ip(request)
    )


# --- Dynamic Service Prices ------------------------------------------------
@router.get("/services/{service_id}/prices", response_model=list[ServicePriceOut])
def admin_list_service_prices(
    service_id: int, _: User = Depends(_manage_services), db: Session = Depends(get_db)
) -> list[ServicePriceOut]:
    return catalog_service.list_service_prices(db, service_id)


@router.post(
    "/services/{service_id}/prices",
    response_model=ServicePriceOut,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_service_price(
    service_id: int,
    payload: ServicePriceCreate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> ServicePriceOut:
    return catalog_service.create_service_price(
        db, service_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.patch("/prices/{price_id}", response_model=ServicePriceOut)
def admin_update_service_price(
    price_id: int,
    payload: ServicePriceUpdate,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> ServicePriceOut:
    return catalog_service.update_service_price(
        db, price_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.delete("/prices/{price_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_service_price(
    price_id: int,
    request: Request,
    actor: User = Depends(_manage_services),
    db: Session = Depends(get_db),
) -> None:
    catalog_service.delete_service_price(db, price_id, actor=actor, ip_address=client_ip(request))
