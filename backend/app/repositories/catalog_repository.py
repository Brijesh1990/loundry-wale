"""Data access layer for categories, services, dynamic prices, coupons, settings, and media."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    ApplicationSetting,
    Coupon,
    CouponUsage,
    MediaFile,
    Service,
    ServiceArea,
    ServiceCategory,
    ServicePrice,
)


def list_categories(db: Session, *, active_only: bool = True) -> list[tuple[ServiceCategory, int]]:
    stmt = select(ServiceCategory).where(ServiceCategory.deleted_at.is_(None))
    if active_only:
        stmt = stmt.where(ServiceCategory.is_active.is_(True))
    stmt = stmt.order_by(ServiceCategory.sort_order.asc(), ServiceCategory.id.asc())
    categories = list(db.scalars(stmt).all())

    count_stmt = (
        select(Service.category_id, func.count(Service.id))
        .where(Service.deleted_at.is_(None))
        .group_by(Service.category_id)
    )
    if active_only:
        count_stmt = count_stmt.where(Service.is_active.is_(True))
    counts = dict(db.execute(count_stmt).all())
    return [(cat, int(counts.get(cat.id, 0))) for cat in categories]


def get_category_by_id(db: Session, category_id: int) -> ServiceCategory | None:
    return db.scalar(
        select(ServiceCategory).where(
            ServiceCategory.id == category_id, ServiceCategory.deleted_at.is_(None)
        )
    )


def get_category_by_name_or_slug(
    db: Session, *, name: str | None = None, slug: str | None = None, exclude_id: int | None = None
) -> ServiceCategory | None:
    if name:
        stmt = select(ServiceCategory).where(
            func.lower(ServiceCategory.name) == name.lower(), ServiceCategory.deleted_at.is_(None)
        )
        if exclude_id is not None:
            stmt = stmt.where(ServiceCategory.id != exclude_id)
        found = db.scalar(stmt)
        if found:
            return found
    if slug:
        stmt = select(ServiceCategory).where(
            ServiceCategory.slug == slug.lower(), ServiceCategory.deleted_at.is_(None)
        )
        if exclude_id is not None:
            stmt = stmt.where(ServiceCategory.id != exclude_id)
        return db.scalar(stmt)
    return None


def count_services_in_category(db: Session, category_id: int) -> int:
    return int(
        db.scalar(
            select(func.count(Service.id)).where(
                Service.category_id == category_id, Service.deleted_at.is_(None)
            )
        )
        or 0
    )


def list_services(
    db: Session,
    *,
    active_only: bool = True,
    category_slug: str | None = None,
    category_id: int | None = None,
    featured: bool | None = None,
    express_only: bool | None = None,
    q: str | None = None,
) -> list[Service]:
    stmt = (
        select(Service)
        .options(selectinload(Service.category), selectinload(Service.prices))
        .where(Service.deleted_at.is_(None))
    )
    if active_only:
        stmt = stmt.join(ServiceCategory, Service.category_id == ServiceCategory.id).where(
            Service.is_active.is_(True),
            ServiceCategory.is_active.is_(True),
            ServiceCategory.deleted_at.is_(None),
        )
    if category_slug:
        stmt = stmt.where(Service.category.has(ServiceCategory.slug == category_slug.lower()))
    if category_id is not None:
        stmt = stmt.where(Service.category_id == category_id)
    if featured is not None:
        stmt = stmt.where(Service.is_featured.is_(featured))
    if express_only:
        stmt = stmt.where(Service.is_express_available.is_(True))
    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Service.name).like(like)
            | func.lower(Service.short_description).like(like)
        )
    stmt = stmt.order_by(Service.sort_order.asc(), Service.id.asc())
    return list(db.scalars(stmt).all())


def get_service_by_slug(db: Session, slug: str, *, active_only: bool = True) -> Service | None:
    stmt = (
        select(Service)
        .options(selectinload(Service.category), selectinload(Service.prices))
        .where(Service.slug == slug.lower(), Service.deleted_at.is_(None))
    )
    if active_only:
        stmt = stmt.where(Service.is_active.is_(True))
    return db.scalar(stmt)


def get_service_by_id(db: Session, service_id: int) -> Service | None:
    return db.scalar(
        select(Service)
        .options(selectinload(Service.category), selectinload(Service.prices))
        .where(Service.id == service_id, Service.deleted_at.is_(None))
    )


def get_service_prices_by_ids(db: Session, price_ids: list[int]) -> list[ServicePrice]:
    if not price_ids:
        return []
    return list(
        db.scalars(
            select(ServicePrice)
            .options(selectinload(ServicePrice.service).selectinload(Service.category))
            .where(ServicePrice.id.in_(price_ids), ServicePrice.deleted_at.is_(None))
        ).all()
    )


def get_service_price_by_id(db: Session, price_id: int) -> ServicePrice | None:
    return db.scalar(
        select(ServicePrice)
        .options(selectinload(ServicePrice.service))
        .where(ServicePrice.id == price_id, ServicePrice.deleted_at.is_(None))
    )


def get_price_by_service_and_item(
    db: Session, service_id: int, item_name: str, *, exclude_id: int | None = None
) -> ServicePrice | None:
    stmt = select(ServicePrice).where(
        ServicePrice.service_id == service_id,
        func.lower(ServicePrice.item_name) == item_name.lower(),
        ServicePrice.deleted_at.is_(None),
    )
    if exclude_id is not None:
        stmt = stmt.where(ServicePrice.id != exclude_id)
    return db.scalar(stmt)


def get_settings_map(db: Session, keys: list[str]) -> dict[str, Any]:
    rows = db.scalars(select(ApplicationSetting).where(ApplicationSetting.key.in_(keys))).all()
    return {row.key: row.value for row in rows}


def get_active_service_area(db: Session, pincode: str) -> ServiceArea | None:
    return db.scalar(
        select(ServiceArea).where(ServiceArea.pincode == pincode, ServiceArea.is_active.is_(True))
    )


def get_coupon_by_code(db: Session, code: str) -> Coupon | None:
    return db.scalar(
        select(Coupon).where(Coupon.code == code.upper(), Coupon.deleted_at.is_(None))
    )


def count_coupon_usages_for_user(db: Session, coupon_id: int, user_id: int) -> int:
    return int(
        db.scalar(
            select(func.count(CouponUsage.id)).where(
                CouponUsage.coupon_id == coupon_id, CouponUsage.user_id == user_id
            )
        )
        or 0
    )


def get_media_by_id(db: Session, media_id: int) -> MediaFile | None:
    return db.scalar(select(MediaFile).where(MediaFile.id == media_id))
