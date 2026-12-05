"""SQLAlchemy 2.x data access layer for Phase 10 engagement, notifications, CMS & settings."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.models import (
    ApplicationSetting,
    Banner,
    Booking,
    ContactMessage,
    Faq,
    NewsletterSubscriber,
    Notification,
    Order,
    Review,
    Role,
    ServiceArea,
    SupportTicket,
    TicketMessage,
    User,
)
from app.models.enums import RoleCode


# ---------------------------------------------------------------------------
# Reviews
# ---------------------------------------------------------------------------
def get_review_by_order(db: Session, order_id: int) -> Review | None:
    return db.scalar(select(Review).where(Review.order_id == order_id))


def get_review_by_id(db: Session, review_id: int) -> Review | None:
    return db.get(Review, review_id)


def list_reviews_with_meta(
    db: Session, *, customer_id: int | None = None, published_only: bool = False, limit: int = 50
) -> list[tuple[Review, Order, User]]:
    stmt = (
        select(Review, Order, User)
        .join(Order, Order.id == Review.order_id)
        .join(User, User.id == Review.customer_id)
        .options(joinedload(Order.booking).joinedload(Booking.items))
    )
    if customer_id is not None:
        stmt = stmt.where(Review.customer_id == customer_id)
    if published_only:
        stmt = stmt.where(Review.is_published.is_(True))
    rows = db.execute(stmt.order_by(Review.created_at.desc(), Review.id.desc()).limit(limit)).unique().all()
    return [(r[0], r[1], r[2]) for r in rows]


# ---------------------------------------------------------------------------
# Support Tickets
# ---------------------------------------------------------------------------
def list_tickets(
    db: Session,
    *,
    customer_id: int | None = None,
    status: str | None = None,
    priority: str | None = None,
    limit: int = 60,
) -> list[tuple[SupportTicket, User, Order | None, int]]:
    msg_cnt = (
        select(TicketMessage.ticket_id, func.count(TicketMessage.id).label("cnt"))
        .group_by(TicketMessage.ticket_id)
        .subquery()
    )
    stmt = (
        select(
            SupportTicket,
            User,
            Order,
            func.coalesce(msg_cnt.c.cnt, 0),
        )
        .join(User, User.id == SupportTicket.customer_id)
        .outerjoin(Order, Order.id == SupportTicket.order_id)
        .outerjoin(msg_cnt, msg_cnt.c.ticket_id == SupportTicket.id)
    )
    if customer_id is not None:
        stmt = stmt.where(SupportTicket.customer_id == customer_id)
    if status:
        stmt = stmt.where(SupportTicket.status == status)
    if priority:
        stmt = stmt.where(SupportTicket.priority == priority)
    rows = db.execute(
        stmt.order_by(SupportTicket.updated_at.desc(), SupportTicket.id.desc()).limit(limit)
    ).all()
    return [(r[0], r[1], r[2], int(r[3])) for r in rows]


def get_ticket_by_id(db: Session, ticket_id: int) -> SupportTicket | None:
    return db.scalar(
        select(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .where(SupportTicket.id == ticket_id)
    )


def get_users_map(db: Session, user_ids: set[int]) -> dict[int, User]:
    if not user_ids:
        return {}
    users = list(
        db.scalars(
            select(User).options(joinedload(User.role)).where(User.id.in_(user_ids))
        ).unique()
    )
    return {u.id: u for u in users}


def list_admin_user_ids(db: Session) -> list[int]:
    return list(
        db.scalars(
            select(User.id)
            .join(Role, Role.id == User.role_id)
            .where(
                Role.code.in_([RoleCode.SUPER_ADMIN, RoleCode.ADMIN]),
                User.is_active.is_(True),
                User.deleted_at.is_(None),
            )
        )
    )


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------
def list_user_notifications(
    db: Session, *, user_id: int, unread_only: bool = False, limit: int = 30
) -> list[Notification]:
    stmt = select(Notification).where(Notification.user_id == user_id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    return list(
        db.scalars(stmt.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit))
    )


def count_unread_notifications(db: Session, *, user_id: int) -> int:
    return int(
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user_id, Notification.is_read.is_(False)
            )
        )
        or 0
    )


def get_user_notification(db: Session, *, user_id: int, notification_id: int) -> Notification | None:
    return db.scalar(
        select(Notification).where(Notification.id == notification_id, Notification.user_id == user_id)
    )


def mark_all_notifications_read(db: Session, *, user_id: int) -> None:
    db.execute(
        update(Notification)
        .where(Notification.user_id == user_id, Notification.is_read.is_(False))
        .values(is_read=True)
    )


# ---------------------------------------------------------------------------
# Contact Messages & Newsletter
# ---------------------------------------------------------------------------
def list_contact_messages(
    db: Session, *, status: str | None = None, limit: int = 60
) -> list[ContactMessage]:
    stmt = select(ContactMessage)
    if status:
        stmt = stmt.where(ContactMessage.status == status)
    return list(db.scalars(stmt.order_by(ContactMessage.created_at.desc()).limit(limit)))


def get_newsletter_by_email(db: Session, email: str) -> NewsletterSubscriber | None:
    return db.scalar(select(NewsletterSubscriber).where(NewsletterSubscriber.email == email))


def list_newsletter_subscribers(db: Session, *, limit: int = 200) -> list[NewsletterSubscriber]:
    return list(
        db.scalars(
            select(NewsletterSubscriber)
            .order_by(NewsletterSubscriber.created_at.desc())
            .limit(limit)
        )
    )


# ---------------------------------------------------------------------------
# Banners, FAQs, Service Areas, Settings
# ---------------------------------------------------------------------------
def list_public_banners(db: Session, *, now: datetime) -> list[Banner]:
    return list(
        db.scalars(
            select(Banner)
            .where(
                Banner.is_active.is_(True),
                or_(Banner.starts_at.is_(None), Banner.starts_at <= now),
                or_(Banner.ends_at.is_(None), Banner.ends_at >= now),
            )
            .order_by(Banner.sort_order.asc(), Banner.id.asc())
        )
    )


def list_all_banners(db: Session) -> list[Banner]:
    return list(db.scalars(select(Banner).order_by(Banner.sort_order.asc(), Banner.id.desc())))


def list_faqs(db: Session, *, active_only: bool = False) -> list[Faq]:
    stmt = select(Faq)
    if active_only:
        stmt = stmt.where(Faq.is_active.is_(True))
    return list(db.scalars(stmt.order_by(Faq.sort_order.asc(), Faq.id.asc())))


def list_service_areas(db: Session) -> list[ServiceArea]:
    return list(db.scalars(select(ServiceArea).order_by(ServiceArea.city.asc(), ServiceArea.pincode.asc())))


def get_service_area_by_pincode(db: Session, pincode: str) -> ServiceArea | None:
    return db.scalar(select(ServiceArea).where(ServiceArea.pincode == pincode))


def list_settings(db: Session, *, public_only: bool = False) -> list[ApplicationSetting]:
    stmt = select(ApplicationSetting)
    if public_only:
        stmt = stmt.where(ApplicationSetting.is_public.is_(True))
    return list(db.scalars(stmt.order_by(ApplicationSetting.key.asc())))


def get_setting_by_key(db: Session, key: str) -> ApplicationSetting | None:
    return db.scalar(select(ApplicationSetting).where(ApplicationSetting.key == key))
