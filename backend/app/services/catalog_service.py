"""Business logic for service catalog, authoritative INR pricing engine, image uploads, and admin CRUD."""

from __future__ import annotations

import hashlib
from collections import defaultdict
from datetime import UTC, datetime
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models import MediaFile, Service, ServiceCategory, ServicePrice, User
from app.models.enums import DeliveryType, DiscountType
from app.repositories import auth_repository as audit_repo
from app.repositories import catalog_repository as repo
from app.schemas.catalog import (
    AppliedCouponOut,
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    PriceCalculationRequest,
    PriceCalculationResponse,
    PriceLineOut,
    ServiceAreaCheckResponse,
    ServiceCreate,
    ServiceOut,
    ServicePriceCreate,
    ServicePriceOut,
    ServicePriceUpdate,
    ServiceUpdate,
    slugify,
)

TWO_PLACES = Decimal("0.01")
HUNDRED = Decimal("100")
MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 MB

PRICING_SETTING_KEYS = [
    "tax.gst_rate",
    "pricing.express_surcharge_percent",
    "pricing.delivery_charge",
    "pricing.free_delivery_threshold",
]


def _money(value: Decimal | int | float | str) -> Decimal:
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _format_qty(qty: Decimal) -> str:
    normalized = qty.normalize()
    text = format(normalized, "f")
    return text.rstrip("0").rstrip(".") if "." in text else text


def _utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _detect_image_type(data: bytes) -> tuple[str, str]:
    """Validate uploaded image via magic bytes (PNG, JPEG, WEBP only)."""
    if len(data) == 0:
        raise BadRequestError("Uploaded image file is empty", code="EMPTY_FILE")
    if len(data) > MAX_IMAGE_BYTES:
        raise BadRequestError("Image file must be 2 MB or smaller", code="FILE_TOO_LARGE")
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "jpg"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp", "webp"
    raise BadRequestError(
        "Unsupported image format. Only PNG, JPEG, and WEBP files are accepted.",
        code="INVALID_IMAGE_TYPE",
    )


def serialize_category(category: ServiceCategory, service_count: int = 0) -> CategoryOut:
    return CategoryOut(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        icon=category.icon,
        sort_order=category.sort_order,
        is_active=category.is_active,
        service_count=service_count,
    )


def serialize_price(price: ServicePrice) -> ServicePriceOut:
    return ServicePriceOut(
        id=price.id,
        service_id=price.service_id,
        item_name=price.item_name,
        unit=price.unit,
        unit_price=_money(price.unit_price),
        is_active=price.is_active,
        sort_order=price.sort_order,
    )


def serialize_service(service: Service, *, include_inactive_prices: bool = False) -> ServiceOut:
    visible_prices = [
        p
        for p in sorted(service.prices, key=lambda x: (x.sort_order, x.id))
        if p.deleted_at is None and (include_inactive_prices or p.is_active)
    ]
    active_prices = [p for p in visible_prices if p.is_active]
    starting = min((_money(p.unit_price) for p in active_prices), default=None)
    unit_label = active_prices[0].unit if active_prices else service.pricing_unit.replace("per_", "")
    resolved_image_url = (
        f"{get_settings().API_V1_PREFIX}/media/{service.image_media_id}"
        if service.image_media_id
        else service.image_url
    )
    return ServiceOut(
        id=service.id,
        category_id=service.category_id,
        category_name=service.category.name if service.category else "",
        category_slug=service.category.slug if service.category else "",
        name=service.name,
        slug=service.slug,
        short_description=service.short_description,
        description=service.description,
        image_media_id=service.image_media_id,
        image_url=resolved_image_url,
        pricing_unit=service.pricing_unit,
        unit_label=unit_label,
        starting_price=starting,
        min_order_amount=_money(service.min_order_amount),
        turnaround_hours_standard=service.turnaround_hours_standard,
        turnaround_hours_express=service.turnaround_hours_express,
        is_express_available=service.is_express_available,
        is_active=service.is_active,
        is_featured=service.is_featured,
        sort_order=service.sort_order,
        prices=[serialize_price(p) for p in visible_prices],
        created_at=service.created_at,
        updated_at=service.updated_at,
    )


# ---------------------------------------------------------------------------
# Public Catalog & Pincode
# ---------------------------------------------------------------------------
def list_public_categories(db: Session) -> list[CategoryOut]:
    return [serialize_category(cat, count) for cat, count in repo.list_categories(db, active_only=True)]


def list_public_services(
    db: Session,
    *,
    category_slug: str | None = None,
    featured: bool | None = None,
    express_only: bool | None = None,
    q: str | None = None,
) -> list[ServiceOut]:
    rows = repo.list_services(
        db,
        active_only=True,
        category_slug=category_slug,
        featured=featured,
        express_only=express_only,
        q=q,
    )
    return [serialize_service(s) for s in rows]


def get_public_service(db: Session, slug: str) -> ServiceOut:
    svc = repo.get_service_by_slug(db, slug, active_only=True)
    if svc is None or (svc.category and (not svc.category.is_active or svc.category.deleted_at is not None)):
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")
    return serialize_service(svc)


def check_pincode_serviceability(db: Session, pincode: str) -> ServiceAreaCheckResponse:
    area = repo.get_active_service_area(db, pincode)
    if area is None:
        return ServiceAreaCheckResponse(pincode=pincode, serviceable=False)
    return ServiceAreaCheckResponse(
        pincode=area.pincode,
        serviceable=True,
        area_name=area.area_name,
        city=area.city,
        state=area.state,
        delivery_charge_override=_money(area.delivery_charge_override)
        if area.delivery_charge_override is not None
        else None,
    )


# ---------------------------------------------------------------------------
# Authoritative Server-Side Pricing Engine
# ---------------------------------------------------------------------------
def calculate_pricing(
    db: Session,
    payload: PriceCalculationRequest,
    *,
    current_user: User | None = None,
    strict_coupon: bool = False,
) -> PriceCalculationResponse:
    """Compute a transparent INR quote exclusively from authoritative database prices & settings."""
    # Aggregate duplicate service_price_id entries cleanly
    qty_by_price_id: dict[int, Decimal] = defaultdict(lambda: Decimal("0"))
    for item in payload.items:
        qty_by_price_id[item.service_price_id] += item.quantity

    price_ids = list(qty_by_price_id.keys())
    price_rows = repo.get_service_prices_by_ids(db, price_ids)
    prices_by_id = {row.id: row for row in price_rows}

    lines: list[PriceLineOut] = []
    subtotal = Decimal("0.00")
    min_order_required = Decimal("0.00")
    turnaround_hours = 0

    for pid in price_ids:
        price_row = prices_by_id.get(pid)
        if price_row is None or not price_row.is_active:
            raise BadRequestError(
                f"Selected price item #{pid} is unavailable", code="PRICE_UNAVAILABLE"
            )
        svc = price_row.service
        if (
            svc is None
            or not svc.is_active
            or svc.deleted_at is not None
            or (svc.category and (not svc.category.is_active or svc.category.deleted_at is not None))
        ):
            raise BadRequestError(
                f"Service for item '{price_row.item_name}' is currently unavailable",
                code="SERVICE_UNAVAILABLE",
            )

        if payload.delivery_type == DeliveryType.EXPRESS:
            if not svc.is_express_available or not svc.turnaround_hours_express:
                raise BadRequestError(
                    f"Express delivery is not available for {svc.name}",
                    code="EXPRESS_NOT_AVAILABLE",
                )
            turnaround_hours = max(turnaround_hours, svc.turnaround_hours_express)
        else:
            turnaround_hours = max(turnaround_hours, svc.turnaround_hours_standard)

        qty = qty_by_price_id[pid]
        unit_price = _money(price_row.unit_price)
        line_total = _money(unit_price * qty)
        subtotal += line_total
        min_order_required = max(min_order_required, _money(svc.min_order_amount))

        lines.append(
            PriceLineOut(
                service_id=svc.id,
                service_price_id=price_row.id,
                service_name=svc.name,
                item_name=price_row.item_name,
                unit=price_row.unit,
                unit_price=unit_price,
                quantity=_format_qty(qty),
                line_total=line_total,
            )
        )

    subtotal = _money(subtotal)

    # Read configurable pricing/tax settings from DB
    settings_map = repo.get_settings_map(db, PRICING_SETTING_KEYS)
    gst_rate = _money(settings_map.get("tax.gst_rate", 18.0))
    express_pct = _money(settings_map.get("pricing.express_surcharge_percent", 50.0))
    base_delivery = _money(settings_map.get("pricing.delivery_charge", 49.0))
    free_threshold = _money(settings_map.get("pricing.free_delivery_threshold", 499.0))

    if payload.pincode:
        area = repo.get_active_service_area(db, payload.pincode)
        if area is not None and area.delivery_charge_override is not None:
            base_delivery = _money(area.delivery_charge_override)

    express_surcharge = (
        _money(subtotal * express_pct / HUNDRED)
        if payload.delivery_type == DeliveryType.EXPRESS
        else Decimal("0.00")
    )
    delivery_charge = Decimal("0.00") if subtotal >= free_threshold else base_delivery

    # Coupon evaluation
    discount = Decimal("0.00")
    applied_coupon: AppliedCouponOut | None = None
    coupon_message: str | None = None

    if payload.coupon_code:
        coupon = repo.get_coupon_by_code(db, payload.coupon_code)
        now = _utcnow_naive()
        err_msg: str | None = None
        if coupon is None or not coupon.is_active:
            err_msg = f"Coupon '{payload.coupon_code}' is invalid or inactive"
        elif now < coupon.valid_from or now > coupon.valid_until:
            err_msg = f"Coupon '{coupon.code}' has expired or is not yet active"
        elif coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
            err_msg = f"Coupon '{coupon.code}' has reached its maximum usage limit"
        elif subtotal < _money(coupon.min_order_amount):
            err_msg = (
                f"Minimum order of ₹{_money(coupon.min_order_amount)} required for '{coupon.code}'"
            )
        elif (
            current_user is not None
            and repo.count_coupon_usages_for_user(db, coupon.id, current_user.id) >= coupon.per_user_limit
        ):
            err_msg = f"You have already used coupon '{coupon.code}' the maximum number of times"

        if err_msg:
            if strict_coupon:
                raise BadRequestError(err_msg, code="INVALID_COUPON")
            coupon_message = err_msg
        else:
            assert coupon is not None
            if coupon.discount_type == DiscountType.PERCENT:
                raw_disc = _money(subtotal * _money(coupon.discount_value) / HUNDRED)
                if coupon.max_discount is not None:
                    raw_disc = min(raw_disc, _money(coupon.max_discount))
                discount = min(raw_disc, subtotal)
            else:
                discount = min(_money(coupon.discount_value), subtotal)

            applied_coupon = AppliedCouponOut(
                code=coupon.code,
                discount_type=coupon.discount_type,
                discount_value=_money(coupon.discount_value),
                discount_amount=discount,
            )
            coupon_message = f"Coupon '{coupon.code}' applied (-₹{discount:.2f})"

    taxable = max(Decimal("0.00"), subtotal + express_surcharge + delivery_charge - discount)
    tax_amount = _money(taxable * gst_rate / HUNDRED)
    total = _money(taxable + tax_amount)

    return PriceCalculationResponse(
        lines=lines,
        delivery_type=payload.delivery_type,
        subtotal=subtotal,
        express_surcharge=express_surcharge,
        express_surcharge_percent=express_pct if payload.delivery_type == DeliveryType.EXPRESS else Decimal("0.00"),
        delivery_charge=delivery_charge,
        free_delivery_threshold=free_threshold,
        discount=discount,
        coupon=applied_coupon,
        coupon_message=coupon_message,
        tax_rate=gst_rate,
        tax_amount=tax_amount,
        total=total,
        min_order_required=min_order_required,
        min_order_ok=subtotal >= min_order_required,
        estimated_turnaround_hours=turnaround_hours,
    )


# ---------------------------------------------------------------------------
# Admin Category CRUD
# ---------------------------------------------------------------------------
def list_admin_categories(db: Session) -> list[CategoryOut]:
    return [serialize_category(cat, count) for cat, count in repo.list_categories(db, active_only=False)]


def create_category(
    db: Session, payload: CategoryCreate, *, actor: User, ip_address: str | None = None
) -> CategoryOut:
    slug = payload.slug or slugify(payload.name)
    if repo.get_category_by_name_or_slug(db, name=payload.name, slug=slug) is not None:
        raise ConflictError("A category with this name or slug already exists", code="CATEGORY_EXISTS")

    cat = ServiceCategory(
        name=payload.name.strip(),
        slug=slug,
        description=payload.description,
        icon=payload.icon,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    db.add(cat)
    db.flush()
    audit_repo.write_audit_log(
        db,
        action="category.created",
        entity_type="service_category",
        entity_id=str(cat.id),
        actor_id=actor.id,
        details={"name": cat.name, "slug": cat.slug},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(cat)
    return serialize_category(cat, 0)


def update_category(
    db: Session,
    category_id: int,
    payload: CategoryUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CategoryOut:
    cat = repo.get_category_by_id(db, category_id)
    if cat is None:
        raise NotFoundError("Category not found", code="CATEGORY_NOT_FOUND")

    updates = payload.model_dump(exclude_unset=True)
    new_name = updates.get("name", cat.name)
    new_slug = updates.get("slug", cat.slug)
    if "name" in updates or "slug" in updates:
        conflict = repo.get_category_by_name_or_slug(
            db, name=new_name, slug=new_slug, exclude_id=cat.id
        )
        if conflict is not None:
            raise ConflictError("Another category uses this name or slug", code="CATEGORY_EXISTS")

    for field, val in updates.items():
        setattr(cat, field, val.strip() if isinstance(val, str) and field == "name" else val)

    audit_repo.write_audit_log(
        db,
        action="category.updated",
        entity_type="service_category",
        entity_id=str(cat.id),
        actor_id=actor.id,
        details={"fields": sorted(updates.keys())},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(cat)
    return serialize_category(cat, repo.count_services_in_category(db, cat.id))


def delete_category(
    db: Session, category_id: int, *, actor: User, ip_address: str | None = None
) -> None:
    cat = repo.get_category_by_id(db, category_id)
    if cat is None:
        raise NotFoundError("Category not found", code="CATEGORY_NOT_FOUND")
    if repo.count_services_in_category(db, cat.id) > 0:
        raise ConflictError(
            "Cannot delete category while services belong to it. Remove or move those services first.",
            code="CATEGORY_IN_USE",
        )
    cat.is_active = False
    cat.deleted_at = _utcnow_naive()
    audit_repo.write_audit_log(
        db,
        action="category.deleted",
        entity_type="service_category",
        entity_id=str(cat.id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()


# ---------------------------------------------------------------------------
# Admin Service & Image CRUD
# ---------------------------------------------------------------------------
def list_admin_services(
    db: Session, *, category_id: int | None = None, q: str | None = None
) -> list[ServiceOut]:
    rows = repo.list_services(db, active_only=False, category_id=category_id, q=q)
    return [serialize_service(s, include_inactive_prices=True) for s in rows]


def get_admin_service(db: Session, service_id: int) -> ServiceOut:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")
    return serialize_service(svc, include_inactive_prices=True)


def create_service(
    db: Session, payload: ServiceCreate, *, actor: User, ip_address: str | None = None
) -> ServiceOut:
    cat = repo.get_category_by_id(db, payload.category_id)
    if cat is None:
        raise NotFoundError("Selected service category does not exist", code="CATEGORY_NOT_FOUND")

    slug = payload.slug or slugify(payload.name)
    if repo.get_service_by_slug(db, slug, active_only=False) is not None:
        raise ConflictError("A service with this slug already exists", code="SERVICE_SLUG_EXISTS")

    svc = Service(
        category_id=cat.id,
        name=payload.name.strip(),
        slug=slug,
        short_description=payload.short_description.strip(),
        description=payload.description,
        image_url=payload.image_url,
        pricing_unit=payload.pricing_unit,
        min_order_amount=_money(payload.min_order_amount),
        turnaround_hours_standard=payload.turnaround_hours_standard,
        turnaround_hours_express=payload.turnaround_hours_express if payload.is_express_available else None,
        is_express_available=payload.is_express_available,
        is_active=payload.is_active,
        is_featured=payload.is_featured,
        sort_order=payload.sort_order,
    )
    db.add(svc)
    db.flush()
    audit_repo.write_audit_log(
        db,
        action="service.created",
        entity_type="service",
        entity_id=str(svc.id),
        actor_id=actor.id,
        details={"name": svc.name, "slug": svc.slug},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_service_by_id(db, svc.id)
    assert loaded is not None
    return serialize_service(loaded, include_inactive_prices=True)


def update_service(
    db: Session,
    service_id: int,
    payload: ServiceUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ServiceOut:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")

    updates = payload.model_dump(exclude_unset=True)
    if "category_id" in updates and repo.get_category_by_id(db, updates["category_id"]) is None:
        raise NotFoundError("Selected service category does not exist", code="CATEGORY_NOT_FOUND")
    if "slug" in updates:
        existing = repo.get_service_by_slug(db, updates["slug"], active_only=False)
        if existing is not None and existing.id != svc.id:
            raise ConflictError("Another service uses this slug", code="SERVICE_SLUG_EXISTS")

    for field, val in updates.items():
        if field == "min_order_amount" and val is not None:
            setattr(svc, field, _money(val))
        else:
            setattr(svc, field, val)

    if svc.is_express_available:
        if not svc.turnaround_hours_express:
            raise BadRequestError(
                "Express turnaround hours are required when express is enabled",
                code="INVALID_EXPRESS_HOURS",
            )
        if svc.turnaround_hours_express >= svc.turnaround_hours_standard:
            raise BadRequestError(
                "Express turnaround must be faster than standard turnaround",
                code="INVALID_EXPRESS_HOURS",
            )
    else:
        svc.turnaround_hours_express = None

    audit_repo.write_audit_log(
        db,
        action="service.updated",
        entity_type="service",
        entity_id=str(svc.id),
        actor_id=actor.id,
        details={"fields": sorted(updates.keys())},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_service_by_id(db, svc.id)
    assert loaded is not None
    return serialize_service(loaded, include_inactive_prices=True)


def delete_service(
    db: Session, service_id: int, *, actor: User, ip_address: str | None = None
) -> None:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")
    svc.is_active = False
    svc.deleted_at = _utcnow_naive()
    audit_repo.write_audit_log(
        db,
        action="service.deleted",
        entity_type="service",
        entity_id=str(svc.id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()


def upload_service_image(
    db: Session,
    service_id: int,
    raw_bytes: bytes,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ServiceOut:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")

    content_type, ext = _detect_image_type(raw_bytes)
    digest = hashlib.sha256(raw_bytes).hexdigest()
    safe_name = f"service-{svc.id}-{digest[:12]}.{ext}"

    media = MediaFile(
        filename=safe_name,
        content_type=content_type,
        size_bytes=len(raw_bytes),
        data=raw_bytes,
        sha256=digest,
        uploaded_by_id=actor.id,
    )
    db.add(media)
    db.flush()

    svc.image_media_id = media.id
    svc.image_url = f"{get_settings().API_V1_PREFIX}/media/{media.id}"
    audit_repo.write_audit_log(
        db,
        action="service.image_uploaded",
        entity_type="service",
        entity_id=str(svc.id),
        actor_id=actor.id,
        details={"media_id": media.id, "content_type": content_type, "size_bytes": len(raw_bytes)},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_service_by_id(db, svc.id)
    assert loaded is not None
    return serialize_service(loaded, include_inactive_prices=True)


# ---------------------------------------------------------------------------
# Admin Service Pricing CRUD
# ---------------------------------------------------------------------------
def list_service_prices(db: Session, service_id: int) -> list[ServicePriceOut]:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")
    rows = [p for p in sorted(svc.prices, key=lambda x: (x.sort_order, x.id)) if p.deleted_at is None]
    return [serialize_price(p) for p in rows]


def create_service_price(
    db: Session,
    service_id: int,
    payload: ServicePriceCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ServicePriceOut:
    svc = repo.get_service_by_id(db, service_id)
    if svc is None:
        raise NotFoundError("Service not found", code="SERVICE_NOT_FOUND")
    if repo.get_price_by_service_and_item(db, svc.id, payload.item_name) is not None:
        raise ConflictError(
            f"Price for '{payload.item_name}' already exists under {svc.name}",
            code="PRICE_ITEM_EXISTS",
        )

    price = ServicePrice(
        service_id=svc.id,
        item_name=payload.item_name,
        unit=payload.unit,
        unit_price=_money(payload.unit_price),
        is_active=payload.is_active,
        sort_order=payload.sort_order,
    )
    db.add(price)
    db.flush()
    audit_repo.write_audit_log(
        db,
        action="service_price.created",
        entity_type="service_price",
        entity_id=str(price.id),
        actor_id=actor.id,
        details={"service_id": svc.id, "item_name": price.item_name, "unit_price": str(price.unit_price)},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(price)
    return serialize_price(price)


def update_service_price(
    db: Session,
    price_id: int,
    payload: ServicePriceUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ServicePriceOut:
    price = repo.get_service_price_by_id(db, price_id)
    if price is None:
        raise NotFoundError("Service price item not found", code="PRICE_NOT_FOUND")

    updates = payload.model_dump(exclude_unset=True)
    if "item_name" in updates:
        cleaned = " ".join(updates["item_name"].strip().split())
        conflict = repo.get_price_by_service_and_item(
            db, price.service_id, cleaned, exclude_id=price.id
        )
        if conflict is not None:
            raise ConflictError("Another price row uses this item name", code="PRICE_ITEM_EXISTS")
        updates["item_name"] = cleaned

    for field, val in updates.items():
        if field == "unit_price" and val is not None:
            setattr(price, field, _money(val))
        else:
            setattr(price, field, val)

    audit_repo.write_audit_log(
        db,
        action="service_price.updated",
        entity_type="service_price",
        entity_id=str(price.id),
        actor_id=actor.id,
        details={"fields": sorted(updates.keys()), "unit_price": str(price.unit_price)},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(price)
    return serialize_price(price)


def delete_service_price(
    db: Session, price_id: int, *, actor: User, ip_address: str | None = None
) -> None:
    price = repo.get_service_price_by_id(db, price_id)
    if price is None:
        raise NotFoundError("Service price item not found", code="PRICE_NOT_FOUND")
    price.is_active = False
    price.deleted_at = _utcnow_naive()
    audit_repo.write_audit_log(
        db,
        action="service_price.deleted",
        entity_type="service_price",
        entity_id=str(price.id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()
