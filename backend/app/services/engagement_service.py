"""Business logic for Phase 10: reviews, support tickets, notifications, public forms & CMS."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.models import (
    ApplicationSetting,
    Banner,
    ContactMessage,
    Faq,
    NewsletterSubscriber,
    Notification,
    Order,
    Review,
    ServiceArea,
    SupportTicket,
    TicketMessage,
    User,
)
from app.models.enums import OrderStatus, RoleCode, TicketStatus
from app.repositories import auth_repository as auth_repo
from app.repositories import engagement_repository as repo
from app.repositories import order_repository as order_repo
from app.schemas.engagement import (
    AdminTicketUpdateRequest,
    BannerCreate,
    BannerOut,
    BannerUpdate,
    ContactMessageCreate,
    ContactMessageOut,
    FaqCreate,
    FaqOut,
    FaqUpdate,
    NewsletterSubscriberOut,
    NotificationOut,
    PublicTestimonialOut,
    ReviewCreate,
    ReviewOut,
    ServiceAreaCreate,
    ServiceAreaOut,
    ServiceAreaUpdate,
    SettingOut,
    SettingUpdateRequest,
    TicketCreate,
    TicketDetailOut,
    TicketMessageCreate,
    TicketMessageOut,
    TicketSummaryOut,
)
from app.services import email_service

CRITICAL_SETTING_KEYS = {
    "tax_rate",
    "currency",
    "payment_gateway_mode",
    "express_surcharge_percent",
    "free_delivery_threshold",
}


def _utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _generate_ticket_number() -> str:
    day = datetime.now(UTC).strftime("%y%m%d")
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    suffix = "".join(secrets.choice(alphabet) for _ in range(6))
    return f"TKT-{day}-{suffix}"


# ---------------------------------------------------------------------------
# Customer Reviews & Public Testimonials
# ---------------------------------------------------------------------------
def create_order_review(
    db: Session,
    *,
    customer: User,
    order_id: int,
    payload: ReviewCreate,
    ip_address: str | None = None,
) -> ReviewOut:
    order = order_repo.get_order_full(db, order_id)
    if not order:
        raise NotFoundError("Order not found", code="ORDER_NOT_FOUND")
    if order.customer_id != customer.id:
        raise ForbiddenError("You can only review your own orders")
    if order.status != OrderStatus.DELIVERED:
        raise BadRequestError(
            "Reviews can only be submitted after your order has been delivered",
            code="ORDER_NOT_DELIVERED",
        )
    if repo.get_review_by_order(db, order.id) is not None:
        raise ConflictError("You have already reviewed this order", code="REVIEW_EXISTS")

    review = Review(
        order_id=order.id,
        customer_id=customer.id,
        rating=payload.rating,
        comment=payload.comment.strip() if payload.comment and payload.comment.strip() else None,
        is_published=True,
    )
    db.add(review)
    db.flush()

    auth_repo.write_audit_log(
        db,
        action="review.created",
        entity_type="review",
        entity_id=str(review.id),
        actor_id=customer.id,
        details={"order_id": order.id, "rating": payload.rating},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(review)
    return ReviewOut(
        id=review.id,
        order_id=order.id,
        order_number=order.order_number,
        customer_id=customer.id,
        customer_name=customer.full_name,
        rating=review.rating,
        comment=review.comment,
        is_published=review.is_published,
        created_at=review.created_at,
    )


def list_my_reviews(db: Session, *, customer: User) -> list[ReviewOut]:
    rows = repo.list_reviews_with_meta(db, customer_id=customer.id)
    return [
        ReviewOut(
            id=rev.id,
            order_id=rev.order_id,
            order_number=order.order_number,
            customer_id=rev.customer_id,
            customer_name=user.full_name,
            rating=rev.rating,
            comment=rev.comment,
            is_published=rev.is_published,
            created_at=rev.created_at,
        )
        for rev, order, user in rows
    ]


def list_admin_reviews(db: Session) -> list[ReviewOut]:
    rows = repo.list_reviews_with_meta(db, limit=100)
    return [
        ReviewOut(
            id=rev.id,
            order_id=rev.order_id,
            order_number=order.order_number,
            customer_id=rev.customer_id,
            customer_name=user.full_name,
            rating=rev.rating,
            comment=rev.comment,
            is_published=rev.is_published,
            created_at=rev.created_at,
        )
        for rev, order, user in rows
    ]


def moderate_review(
    db: Session,
    *,
    review_id: int,
    is_published: bool,
    actor: User,
    ip_address: str | None = None,
) -> ReviewOut:
    review = repo.get_review_by_id(db, review_id)
    if not review:
        raise NotFoundError("Review not found", code="REVIEW_NOT_FOUND")
    review.is_published = is_published
    auth_repo.write_audit_log(
        db,
        action="review.moderated",
        entity_type="review",
        entity_id=str(review.id),
        actor_id=actor.id,
        details={"is_published": is_published},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(review)
    order = db.get(Order, review.order_id)
    customer = db.get(User, review.customer_id)
    return ReviewOut(
        id=review.id,
        order_id=review.order_id,
        order_number=order.order_number if order else f"#{review.order_id}",
        customer_id=review.customer_id,
        customer_name=customer.full_name if customer else "Customer",
        rating=review.rating,
        comment=review.comment,
        is_published=review.is_published,
        created_at=review.created_at,
    )


def list_public_testimonials(db: Session, *, limit: int = 12) -> list[PublicTestimonialOut]:
    rows = repo.list_reviews_with_meta(db, published_only=True, limit=limit)
    out: list[PublicTestimonialOut] = []
    for rev, order, user in rows:
        if not rev.comment:
            continue
        addr = (order.booking.address_snapshot or {}) if order.booking else {}
        city = str(addr.get("city") or "India")
        service_name = "Laundry Care"
        if order.booking and order.booking.items:
            service_name = order.booking.items[0].service_name
        out.append(
            PublicTestimonialOut(
                id=rev.id,
                customer_name=user.full_name,
                city=city,
                service=service_name,
                rating=rev.rating,
                comment=rev.comment,
                created_at=rev.created_at,
            )
        )
    return out


# ---------------------------------------------------------------------------
# Support Tickets
# ---------------------------------------------------------------------------
def _serialize_ticket_summary(
    ticket: SupportTicket,
    customer: User,
    order: Order | None,
    messages_count: int,
    assigned_user: User | None = None,
) -> TicketSummaryOut:
    return TicketSummaryOut(
        id=ticket.id,
        ticket_number=ticket.ticket_number,
        customer_id=customer.id,
        customer_name=customer.full_name,
        order_id=ticket.order_id,
        order_number=order.order_number if order else None,
        subject=ticket.subject,
        category=ticket.category,
        priority=ticket.priority,
        status=ticket.status,
        assigned_to_id=ticket.assigned_to_id,
        assigned_to_name=assigned_user.full_name if assigned_user else None,
        messages_count=messages_count,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def _serialize_ticket_detail(
    db: Session, ticket: SupportTicket, *, include_internal: bool
) -> TicketDetailOut:
    user_ids = {ticket.customer_id}
    if ticket.assigned_to_id:
        user_ids.add(ticket.assigned_to_id)
    for m in ticket.messages:
        user_ids.add(m.sender_id)
    users_map = repo.get_users_map(db, user_ids)
    customer = users_map[ticket.customer_id]
    assignee = users_map.get(ticket.assigned_to_id) if ticket.assigned_to_id else None
    order = db.get(Order, ticket.order_id) if ticket.order_id else None

    visible_msgs = [m for m in ticket.messages if include_internal or not m.is_internal]
    msg_outs = []
    for m in visible_msgs:
        sender = users_map.get(m.sender_id)
        msg_outs.append(
            TicketMessageOut(
                id=m.id,
                sender_id=m.sender_id,
                sender_name=sender.full_name if sender else "User",
                sender_role=sender.role.code if sender and sender.role else "user",
                message=m.message,
                is_internal=m.is_internal,
                created_at=m.created_at,
            )
        )

    return TicketDetailOut(
        id=ticket.id,
        ticket_number=ticket.ticket_number,
        customer_id=customer.id,
        customer_name=customer.full_name,
        order_id=ticket.order_id,
        order_number=order.order_number if order else None,
        subject=ticket.subject,
        category=ticket.category,
        priority=ticket.priority,
        status=ticket.status,
        assigned_to_id=ticket.assigned_to_id,
        assigned_to_name=assignee.full_name if assignee else None,
        messages_count=len(msg_outs),
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        messages=msg_outs,
    )


def create_ticket(
    db: Session,
    *,
    customer: User,
    payload: TicketCreate,
    ip_address: str | None = None,
) -> TicketDetailOut:
    if payload.order_id is not None:
        order = db.get(Order, payload.order_id)
        if not order or order.customer_id != customer.id:
            raise BadRequestError("Referenced order not found in your account", code="INVALID_ORDER")

    ticket = SupportTicket(
        ticket_number=_generate_ticket_number(),
        customer_id=customer.id,
        order_id=payload.order_id,
        subject=payload.subject.strip(),
        category=payload.category,
        priority=payload.priority,
        status=TicketStatus.OPEN,
    )
    db.add(ticket)
    db.flush()

    db.add(
        TicketMessage(
            ticket_id=ticket.id,
            sender_id=customer.id,
            message=payload.message.strip(),
            is_internal=False,
        )
    )

    for admin_id in repo.list_admin_user_ids(db):
        db.add(
            Notification(
                user_id=admin_id,
                type="support_ticket",
                title=f"New Support Ticket {ticket.ticket_number}",
                message=f"{customer.full_name}: {ticket.subject}",
                link="/admin/tickets",
            )
        )

    auth_repo.write_audit_log(
        db,
        action="ticket.created",
        entity_type="support_ticket",
        entity_id=str(ticket.id),
        actor_id=customer.id,
        details={"ticket_number": ticket.ticket_number, "category": str(payload.category)},
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_ticket_by_id(db, ticket.id)
    assert loaded is not None
    return _serialize_ticket_detail(db, loaded, include_internal=False)


def list_customer_tickets(db: Session, *, customer: User) -> list[TicketSummaryOut]:
    rows = repo.list_tickets(db, customer_id=customer.id)
    assignee_ids = {t.assigned_to_id for t, _, _, _ in rows if t.assigned_to_id}
    assignees = repo.get_users_map(db, assignee_ids)
    return [
        _serialize_ticket_summary(t, cust, order, cnt, assignees.get(t.assigned_to_id))
        for t, cust, order, cnt in rows
    ]


def list_admin_tickets(
    db: Session, *, status: str | None = None, priority: str | None = None
) -> list[TicketSummaryOut]:
    rows = repo.list_tickets(db, status=status, priority=priority)
    assignee_ids = {t.assigned_to_id for t, _, _, _ in rows if t.assigned_to_id}
    assignees = repo.get_users_map(db, assignee_ids)
    return [
        _serialize_ticket_summary(t, cust, order, cnt, assignees.get(t.assigned_to_id))
        for t, cust, order, cnt in rows
    ]


def get_ticket_detail(
    db: Session, *, ticket_id: int, actor: User, is_admin: bool
) -> TicketDetailOut:
    ticket = repo.get_ticket_by_id(db, ticket_id)
    if not ticket:
        raise NotFoundError("Support ticket not found", code="TICKET_NOT_FOUND")
    if not is_admin and ticket.customer_id != actor.id:
        raise ForbiddenError("You can only view your own support tickets")
    return _serialize_ticket_detail(db, ticket, include_internal=is_admin)


def add_ticket_message(
    db: Session,
    *,
    ticket_id: int,
    actor: User,
    is_admin: bool,
    payload: TicketMessageCreate,
    ip_address: str | None = None,
) -> TicketDetailOut:
    ticket = repo.get_ticket_by_id(db, ticket_id)
    if not ticket:
        raise NotFoundError("Support ticket not found", code="TICKET_NOT_FOUND")
    if not is_admin and ticket.customer_id != actor.id:
        raise ForbiddenError("You can only reply to your own support tickets")

    is_internal = bool(payload.is_internal) if is_admin else False
    msg_text = payload.message.strip()
    db.add(
        TicketMessage(
            ticket_id=ticket.id,
            sender_id=actor.id,
            message=msg_text,
            is_internal=is_internal,
        )
    )
    if is_admin and ticket.status == TicketStatus.OPEN and not is_internal:
        ticket.status = TicketStatus.IN_PROGRESS
    elif not is_admin and ticket.status in (TicketStatus.RESOLVED, TicketStatus.CLOSED):
        ticket.status = TicketStatus.OPEN

    customer_to_email: User | None = None
    if is_admin and not is_internal:
        db.add(
            Notification(
                user_id=ticket.customer_id,
                type="support_reply",
                title=f"Reply on Ticket {ticket.ticket_number}",
                message=msg_text[:180],
                link="/support",
            )
        )
        customer_to_email = db.get(User, ticket.customer_id)
    elif not is_admin:
        for admin_id in repo.list_admin_user_ids(db):
            db.add(
                Notification(
                    user_id=admin_id,
                    type="support_reply",
                    title=f"Customer Reply on {ticket.ticket_number}",
                    message=f"{actor.full_name}: {msg_text[:160]}",
                    link="/admin/tickets",
                )
            )

    auth_repo.write_audit_log(
        db,
        action="ticket.message_added",
        entity_type="support_ticket",
        entity_id=str(ticket.id),
        actor_id=actor.id,
        details={"is_internal": is_internal},
        ip_address=ip_address,
    )
    db.commit()
    db.expire(ticket, ["messages"])

    if customer_to_email is not None:
        email_service.send_ticket_reply_email(
            to_email=customer_to_email.email,
            full_name=customer_to_email.full_name,
            ticket_number=ticket.ticket_number,
            ticket_subject=ticket.subject,
            reply_message=msg_text,
        )

    loaded = repo.get_ticket_by_id(db, ticket.id)
    assert loaded is not None
    return _serialize_ticket_detail(db, loaded, include_internal=is_admin)


def update_admin_ticket(
    db: Session,
    *,
    ticket_id: int,
    payload: AdminTicketUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> TicketDetailOut:
    ticket = repo.get_ticket_by_id(db, ticket_id)
    if not ticket:
        raise NotFoundError("Support ticket not found", code="TICKET_NOT_FOUND")
    if payload.status is not None:
        ticket.status = payload.status
        db.add(
            Notification(
                user_id=ticket.customer_id,
                type="support_status",
                title=f"Ticket {ticket.ticket_number} marked {str(payload.status).replace('_', ' ').title()}",
                message=f"Subject: {ticket.subject}",
                link="/support",
            )
        )
    if payload.priority is not None:
        ticket.priority = payload.priority
    if payload.assigned_to_id is not None:
        ticket.assigned_to_id = payload.assigned_to_id

    auth_repo.write_audit_log(
        db,
        action="ticket.updated",
        entity_type="support_ticket",
        entity_id=str(ticket.id),
        actor_id=actor.id,
        details=payload.model_dump(exclude_none=True),
        ip_address=ip_address,
    )
    db.commit()
    loaded = repo.get_ticket_by_id(db, ticket.id)
    assert loaded is not None
    return _serialize_ticket_detail(db, loaded, include_internal=True)


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------
def list_notifications(
    db: Session, *, user: User, unread_only: bool = False, limit: int = 30
) -> list[NotificationOut]:
    rows = repo.list_user_notifications(db, user_id=user.id, unread_only=unread_only, limit=limit)
    return [NotificationOut.model_validate(n) for n in rows]


def get_unread_count(db: Session, *, user: User) -> int:
    return repo.count_unread_notifications(db, user_id=user.id)


def mark_notification_read(db: Session, *, user: User, notification_id: int) -> NotificationOut:
    item = repo.get_user_notification(db, user_id=user.id, notification_id=notification_id)
    if not item:
        raise NotFoundError("Notification not found", code="NOTIFICATION_NOT_FOUND")
    item.is_read = True
    db.commit()
    db.refresh(item)
    return NotificationOut.model_validate(item)


def mark_all_notifications_read(db: Session, *, user: User) -> None:
    repo.mark_all_notifications_read(db, user_id=user.id)
    db.commit()


# ---------------------------------------------------------------------------
# Public Contact Us & Newsletter
# ---------------------------------------------------------------------------
def submit_contact_message(
    db: Session, *, payload: ContactMessageCreate
) -> ContactMessageOut:
    entry = ContactMessage(
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
    )
    db.add(entry)
    db.flush()

    for admin_id in repo.list_admin_user_ids(db):
        db.add(
            Notification(
                user_id=admin_id,
                type="contact_inquiry",
                title=f"Contact Inquiry: {entry.subject}",
                message=f"From {entry.name} ({entry.phone})",
                link="/admin/settings?tab=contacts",
            )
        )
    db.commit()
    db.refresh(entry)
    return ContactMessageOut.model_validate(entry)


def list_contact_messages(
    db: Session, *, status: str | None = None
) -> list[ContactMessageOut]:
    return [ContactMessageOut.model_validate(c) for c in repo.list_contact_messages(db, status=status)]


def update_contact_status(
    db: Session,
    *,
    message_id: int,
    status: str,
    actor: User,
    ip_address: str | None = None,
) -> ContactMessageOut:
    entry = db.get(ContactMessage, message_id)
    if not entry:
        raise NotFoundError("Contact message not found", code="CONTACT_NOT_FOUND")
    entry.status = status
    auth_repo.write_audit_log(
        db,
        action="contact.status_updated",
        entity_type="contact_message",
        entity_id=str(entry.id),
        actor_id=actor.id,
        details={"status": status},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(entry)
    return ContactMessageOut.model_validate(entry)


def subscribe_newsletter(db: Session, *, email: str) -> NewsletterSubscriberOut:
    clean = email.strip().lower()
    existing = repo.get_newsletter_by_email(db, clean)
    if existing is not None:
        if not existing.is_active:
            existing.is_active = True
            db.commit()
            db.refresh(existing)
        return NewsletterSubscriberOut.model_validate(existing)

    sub = NewsletterSubscriber(email=clean, is_active=True)
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return NewsletterSubscriberOut.model_validate(sub)


def list_newsletter_subscribers(db: Session) -> list[NewsletterSubscriberOut]:
    return [NewsletterSubscriberOut.model_validate(s) for s in repo.list_newsletter_subscribers(db)]


# ---------------------------------------------------------------------------
# Promotional Banners CRUD
# ---------------------------------------------------------------------------
def list_public_banners(db: Session) -> list[BannerOut]:
    return [BannerOut.model_validate(b) for b in repo.list_public_banners(db, now=_utcnow_naive())]


def list_admin_banners(db: Session) -> list[BannerOut]:
    return [BannerOut.model_validate(b) for b in repo.list_all_banners(db)]


def create_banner(
    db: Session, *, payload: BannerCreate, actor: User, ip_address: str | None = None
) -> BannerOut:
    banner = Banner(**payload.model_dump())
    db.add(banner)
    db.flush()
    auth_repo.write_audit_log(
        db,
        action="banner.created",
        entity_type="banner",
        entity_id=str(banner.id),
        actor_id=actor.id,
        details={"title": banner.title},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(banner)
    return BannerOut.model_validate(banner)


def update_banner(
    db: Session,
    *,
    banner_id: int,
    payload: BannerUpdate,
    actor: User,
    ip_address: str | None = None,
) -> BannerOut:
    banner = db.get(Banner, banner_id)
    if not banner:
        raise NotFoundError("Banner not found", code="BANNER_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(banner, k, v)
    auth_repo.write_audit_log(
        db,
        action="banner.updated",
        entity_type="banner",
        entity_id=str(banner.id),
        actor_id=actor.id,
        details=updates,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(banner)
    return BannerOut.model_validate(banner)


def delete_banner(
    db: Session, *, banner_id: int, actor: User, ip_address: str | None = None
) -> None:
    banner = db.get(Banner, banner_id)
    if not banner:
        raise NotFoundError("Banner not found", code="BANNER_NOT_FOUND")
    db.delete(banner)
    auth_repo.write_audit_log(
        db,
        action="banner.deleted",
        entity_type="banner",
        entity_id=str(banner_id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()


# ---------------------------------------------------------------------------
# FAQs CRUD
# ---------------------------------------------------------------------------
def list_public_faqs(db: Session) -> list[FaqOut]:
    return [FaqOut.model_validate(f) for f in repo.list_faqs(db, active_only=True)]


def list_admin_faqs(db: Session) -> list[FaqOut]:
    return [FaqOut.model_validate(f) for f in repo.list_faqs(db, active_only=False)]


def create_faq(
    db: Session, *, payload: FaqCreate, actor: User, ip_address: str | None = None
) -> FaqOut:
    faq = Faq(**payload.model_dump())
    db.add(faq)
    db.flush()
    auth_repo.write_audit_log(
        db,
        action="faq.created",
        entity_type="faq",
        entity_id=str(faq.id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(faq)
    return FaqOut.model_validate(faq)


def update_faq(
    db: Session,
    *,
    faq_id: int,
    payload: FaqUpdate,
    actor: User,
    ip_address: str | None = None,
) -> FaqOut:
    faq = db.get(Faq, faq_id)
    if not faq:
        raise NotFoundError("FAQ not found", code="FAQ_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(faq, k, v)
    auth_repo.write_audit_log(
        db,
        action="faq.updated",
        entity_type="faq",
        entity_id=str(faq.id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(faq)
    return FaqOut.model_validate(faq)


def delete_faq(
    db: Session, *, faq_id: int, actor: User, ip_address: str | None = None
) -> None:
    faq = db.get(Faq, faq_id)
    if not faq:
        raise NotFoundError("FAQ not found", code="FAQ_NOT_FOUND")
    db.delete(faq)
    auth_repo.write_audit_log(
        db,
        action="faq.deleted",
        entity_type="faq",
        entity_id=str(faq_id),
        actor_id=actor.id,
        ip_address=ip_address,
    )
    db.commit()


# ---------------------------------------------------------------------------
# Service Areas (Pincode Coverage) CRUD
# ---------------------------------------------------------------------------
def list_service_areas(db: Session) -> list[ServiceAreaOut]:
    return [ServiceAreaOut.model_validate(a) for a in repo.list_service_areas(db)]


def create_service_area(
    db: Session, *, payload: ServiceAreaCreate, actor: User, ip_address: str | None = None
) -> ServiceAreaOut:
    if repo.get_service_area_by_pincode(db, payload.pincode):
        raise ConflictError("This pincode already exists in service areas", code="PINCODE_EXISTS")
    area = ServiceArea(**payload.model_dump())
    db.add(area)
    db.flush()
    auth_repo.write_audit_log(
        db,
        action="service_area.created",
        entity_type="service_area",
        entity_id=str(area.id),
        actor_id=actor.id,
        details={"pincode": area.pincode, "city": area.city},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(area)
    return ServiceAreaOut.model_validate(area)


def update_service_area(
    db: Session,
    *,
    area_id: int,
    payload: ServiceAreaUpdate,
    actor: User,
    ip_address: str | None = None,
) -> ServiceAreaOut:
    area = db.get(ServiceArea, area_id)
    if not area:
        raise NotFoundError("Service area not found", code="AREA_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(area, k, v)
    auth_repo.write_audit_log(
        db,
        action="service_area.updated",
        entity_type="service_area",
        entity_id=str(area.id),
        actor_id=actor.id,
        details={"pincode": area.pincode},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(area)
    return ServiceAreaOut.model_validate(area)


def delete_service_area(
    db: Session, *, area_id: int, actor: User, ip_address: str | None = None
) -> None:
    area = db.get(ServiceArea, area_id)
    if not area:
        raise NotFoundError("Service area not found", code="AREA_NOT_FOUND")
    pin = area.pincode
    db.delete(area)
    auth_repo.write_audit_log(
        db,
        action="service_area.deleted",
        entity_type="service_area",
        entity_id=str(area_id),
        actor_id=actor.id,
        details={"pincode": pin},
        ip_address=ip_address,
    )
    db.commit()


# ---------------------------------------------------------------------------
# Business Settings
# ---------------------------------------------------------------------------
def get_public_settings(db: Session) -> dict[str, object]:
    return {s.key: s.value for s in repo.list_settings(db, public_only=True)}


def list_admin_settings(db: Session) -> list[SettingOut]:
    return [SettingOut.model_validate(s) for s in repo.list_settings(db, public_only=False)]


def upsert_setting(
    db: Session,
    *,
    key: str,
    payload: SettingUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> SettingOut:
    clean_key = key.strip().lower()
    if not clean_key or len(clean_key) > 80:
        raise BadRequestError("Invalid setting key", code="INVALID_KEY")
    if clean_key in CRITICAL_SETTING_KEYS and actor.role.code != RoleCode.SUPER_ADMIN:
        raise ForbiddenError(
            "Only Super Admin can change critical pricing or tax settings",
            code="SUPER_ADMIN_REQUIRED",
        )

    setting = repo.get_setting_by_key(db, clean_key)
    if setting is None:
        setting = ApplicationSetting(
            key=clean_key,
            value=payload.value,
            is_public=bool(payload.is_public) if payload.is_public is not None else False,
            updated_by_id=actor.id,
        )
        db.add(setting)
    else:
        setting.value = payload.value
        if payload.is_public is not None:
            setting.is_public = payload.is_public
        setting.updated_by_id = actor.id

    auth_repo.write_audit_log(
        db,
        action="setting.updated",
        entity_type="application_setting",
        entity_id=clean_key,
        actor_id=actor.id,
        details={"key": clean_key, "value": payload.value},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(setting)
    return SettingOut.model_validate(setting)
