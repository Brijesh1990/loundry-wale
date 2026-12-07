"""Phase 10 routes: reviews, support tickets, notifications, public CMS/forms & business settings."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip, rate_limit
from app.dependencies.auth import get_current_user, require_permissions, require_roles
from app.models import User
from app.models.enums import RoleCode
from app.schemas.engagement import (
    AdminTicketUpdateRequest,
    BannerCreate,
    BannerOut,
    BannerUpdate,
    ContactMessageCreate,
    ContactMessageOut,
    ContactStatusUpdateRequest,
    FaqCreate,
    FaqOut,
    FaqUpdate,
    NewsletterSubscriberOut,
    NewsletterSubscribeRequest,
    NotificationOut,
    PublicTestimonialOut,
    ReviewCreate,
    ReviewModerateRequest,
    ReviewOut,
    ServiceAreaCreate,
    ServiceAreaOut,
    ServiceAreaUpdate,
    SettingOut,
    SettingUpdateRequest,
    TicketCreate,
    TicketDetailOut,
    TicketMessageCreate,
    TicketSummaryOut,
    UnreadCountOut,
)
from app.services import engagement_service as service

router = APIRouter(tags=["Engagement, Support, Notifications & CMS"])
_PUBLIC_CACHE = "public, max-age=60, stale-while-revalidate=300"


def _client_ip(request: Request) -> str | None:
    return client_ip(request)


# ---------------------------------------------------------------------------
# Public Content, Contact Form & Newsletter
# ---------------------------------------------------------------------------
@router.get("/public/settings")
def public_settings(response: Response, db: Session = Depends(get_db)) -> dict[str, object]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return service.get_public_settings(db)


@router.get("/public/banners", response_model=list[BannerOut])
def public_banners(response: Response, db: Session = Depends(get_db)) -> list[BannerOut]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return service.list_public_banners(db)


@router.get("/public/faqs", response_model=list[FaqOut])
def public_faqs(response: Response, db: Session = Depends(get_db)) -> list[FaqOut]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return service.list_public_faqs(db)


@router.get("/public/testimonials", response_model=list[PublicTestimonialOut])
def public_testimonials(
    response: Response,
    limit: int = Query(default=12, ge=1, le=30),
    db: Session = Depends(get_db),
) -> list[PublicTestimonialOut]:
    response.headers["Cache-Control"] = _PUBLIC_CACHE
    return service.list_public_testimonials(db, limit=limit)


@router.post(
    "/public/contact",
    response_model=ContactMessageOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(10, 300, scope="public_contact"))],
)
def submit_contact(
    payload: ContactMessageCreate,
    db: Session = Depends(get_db),
) -> ContactMessageOut:
    return service.submit_contact_message(db, payload=payload)


@router.post(
    "/public/newsletter",
    response_model=NewsletterSubscriberOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(15, 300, scope="public_newsletter"))],
)
def subscribe_newsletter(
    payload: NewsletterSubscribeRequest,
    db: Session = Depends(get_db),
) -> NewsletterSubscriberOut:
    return service.subscribe_newsletter(db, email=payload.email)


# ---------------------------------------------------------------------------
# Customer Reviews
# ---------------------------------------------------------------------------
@router.post(
    "/orders/{order_id}/review", response_model=ReviewOut, status_code=status.HTTP_201_CREATED
)
def create_review(
    order_id: int,
    payload: ReviewCreate,
    request: Request,
    customer: User = Depends(require_roles(RoleCode.CUSTOMER)),
    db: Session = Depends(get_db),
) -> ReviewOut:
    return service.create_order_review(
        db, customer=customer, order_id=order_id, payload=payload, ip_address=_client_ip(request)
    )


@router.get("/reviews/me", response_model=list[ReviewOut])
def my_reviews(
    customer: User = Depends(require_roles(RoleCode.CUSTOMER)),
    db: Session = Depends(get_db),
) -> list[ReviewOut]:
    return service.list_my_reviews(db, customer=customer)


# ---------------------------------------------------------------------------
# Customer Support Tickets
# ---------------------------------------------------------------------------
@router.get("/tickets", response_model=list[TicketSummaryOut])
def list_my_tickets(
    customer: User = Depends(require_roles(RoleCode.CUSTOMER)),
    db: Session = Depends(get_db),
) -> list[TicketSummaryOut]:
    return service.list_customer_tickets(db, customer=customer)


@router.post("/tickets", response_model=TicketDetailOut, status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: TicketCreate,
    request: Request,
    customer: User = Depends(require_roles(RoleCode.CUSTOMER)),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return service.create_ticket(
        db, customer=customer, payload=payload, ip_address=_client_ip(request)
    )


@router.get("/tickets/{ticket_id}", response_model=TicketDetailOut)
def get_my_ticket(
    ticket_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    is_admin = user.role.code in (RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
    return service.get_ticket_detail(db, ticket_id=ticket_id, actor=user, is_admin=is_admin)


@router.post("/tickets/{ticket_id}/messages", response_model=TicketDetailOut)
def post_ticket_message(
    ticket_id: int,
    payload: TicketMessageCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    is_admin = user.role.code in (RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
    return service.add_ticket_message(
        db,
        ticket_id=ticket_id,
        actor=user,
        is_admin=is_admin,
        payload=payload,
        ip_address=_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Notifications (All Authenticated Roles)
# ---------------------------------------------------------------------------
@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    unread: bool = Query(default=False),
    limit: int = Query(default=30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NotificationOut]:
    return service.list_notifications(db, user=user, unread_only=unread, limit=limit)


@router.get("/notifications/unread-count", response_model=UnreadCountOut)
def notifications_unread_count(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnreadCountOut:
    return UnreadCountOut(unread_count=service.get_unread_count(db, user=user))


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
def read_notification(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    return service.mark_notification_read(db, user=user, notification_id=notification_id)


@router.post("/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT)
def read_all_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    service.mark_all_notifications_read(db, user=user)


# ---------------------------------------------------------------------------
# Admin Reviews Moderation & Support Ticket Management
# ---------------------------------------------------------------------------
@router.get("/admin/reviews", response_model=list[ReviewOut])
def admin_list_reviews(
    _admin: User = Depends(require_permissions("reviews:moderate")),
    db: Session = Depends(get_db),
) -> list[ReviewOut]:
    return service.list_admin_reviews(db)


@router.patch("/admin/reviews/{review_id}", response_model=ReviewOut)
def admin_moderate_review(
    review_id: int,
    payload: ReviewModerateRequest,
    request: Request,
    admin: User = Depends(require_permissions("reviews:moderate")),
    db: Session = Depends(get_db),
) -> ReviewOut:
    return service.moderate_review(
        db,
        review_id=review_id,
        is_published=payload.is_published,
        actor=admin,
        ip_address=_client_ip(request),
    )


@router.get("/admin/tickets", response_model=list[TicketSummaryOut])
def admin_list_tickets(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    _admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> list[TicketSummaryOut]:
    return service.list_admin_tickets(db, status=status_filter, priority=priority)


@router.get("/admin/tickets/{ticket_id}", response_model=TicketDetailOut)
def admin_get_ticket(
    ticket_id: int,
    admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return service.get_ticket_detail(db, ticket_id=ticket_id, actor=admin, is_admin=True)


@router.patch("/admin/tickets/{ticket_id}", response_model=TicketDetailOut)
def admin_update_ticket(
    ticket_id: int,
    payload: AdminTicketUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return service.update_admin_ticket(
        db, ticket_id=ticket_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.post("/admin/tickets/{ticket_id}/messages", response_model=TicketDetailOut)
def admin_reply_ticket(
    ticket_id: int,
    payload: TicketMessageCreate,
    request: Request,
    admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return service.add_ticket_message(
        db,
        ticket_id=ticket_id,
        actor=admin,
        is_admin=True,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.get("/admin/contact-messages", response_model=list[ContactMessageOut])
def admin_list_contact_messages(
    status_filter: str | None = Query(default=None, alias="status"),
    _admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> list[ContactMessageOut]:
    return service.list_contact_messages(db, status=status_filter)


@router.patch("/admin/contact-messages/{message_id}", response_model=ContactMessageOut)
def admin_update_contact_message(
    message_id: int,
    payload: ContactStatusUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> ContactMessageOut:
    return service.update_contact_status(
        db,
        message_id=message_id,
        status=payload.status,
        actor=admin,
        ip_address=_client_ip(request),
    )


@router.get("/admin/newsletter-subscribers", response_model=list[NewsletterSubscriberOut])
def admin_list_newsletter_subscribers(
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[NewsletterSubscriberOut]:
    return service.list_newsletter_subscribers(db)


# ---------------------------------------------------------------------------
# Admin Settings, Service Areas, Banners & FAQs CMS
# ---------------------------------------------------------------------------
@router.get("/admin/settings", response_model=list[SettingOut])
def admin_list_settings(
    _admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> list[SettingOut]:
    return service.list_admin_settings(db)


@router.put("/admin/settings/{key}", response_model=SettingOut)
def admin_upsert_setting(
    key: str,
    payload: SettingUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> SettingOut:
    return service.upsert_setting(
        db, key=key, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.get("/admin/service-areas", response_model=list[ServiceAreaOut])
def admin_list_service_areas(
    _admin: User = Depends(require_permissions("services:manage")),
    db: Session = Depends(get_db),
) -> list[ServiceAreaOut]:
    return service.list_service_areas(db)


@router.post(
    "/admin/service-areas", response_model=ServiceAreaOut, status_code=status.HTTP_201_CREATED
)
def admin_create_service_area(
    payload: ServiceAreaCreate,
    request: Request,
    admin: User = Depends(require_permissions("services:manage")),
    db: Session = Depends(get_db),
) -> ServiceAreaOut:
    return service.create_service_area(
        db, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.patch("/admin/service-areas/{area_id}", response_model=ServiceAreaOut)
def admin_update_service_area(
    area_id: int,
    payload: ServiceAreaUpdate,
    request: Request,
    admin: User = Depends(require_permissions("services:manage")),
    db: Session = Depends(get_db),
) -> ServiceAreaOut:
    return service.update_service_area(
        db, area_id=area_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.delete("/admin/service-areas/{area_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_service_area(
    area_id: int,
    request: Request,
    admin: User = Depends(require_permissions("services:manage")),
    db: Session = Depends(get_db),
) -> None:
    service.delete_service_area(db, area_id=area_id, actor=admin, ip_address=_client_ip(request))


@router.get("/admin/banners", response_model=list[BannerOut])
def admin_list_banners(
    _admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> list[BannerOut]:
    return service.list_admin_banners(db)


@router.post("/admin/banners", response_model=BannerOut, status_code=status.HTTP_201_CREATED)
def admin_create_banner(
    payload: BannerCreate,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> BannerOut:
    return service.create_banner(db, payload=payload, actor=admin, ip_address=_client_ip(request))


@router.patch("/admin/banners/{banner_id}", response_model=BannerOut)
def admin_update_banner(
    banner_id: int,
    payload: BannerUpdate,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> BannerOut:
    return service.update_banner(
        db, banner_id=banner_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.delete("/admin/banners/{banner_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_banner(
    banner_id: int,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> None:
    service.delete_banner(db, banner_id=banner_id, actor=admin, ip_address=_client_ip(request))


@router.get("/admin/faqs", response_model=list[FaqOut])
def admin_list_faqs(
    _admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> list[FaqOut]:
    return service.list_admin_faqs(db)


@router.post("/admin/faqs", response_model=FaqOut, status_code=status.HTTP_201_CREATED)
def admin_create_faq(
    payload: FaqCreate,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> FaqOut:
    return service.create_faq(db, payload=payload, actor=admin, ip_address=_client_ip(request))


@router.patch("/admin/faqs/{faq_id}", response_model=FaqOut)
def admin_update_faq(
    faq_id: int,
    payload: FaqUpdate,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> FaqOut:
    return service.update_faq(
        db, faq_id=faq_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.delete("/admin/faqs/{faq_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_faq(
    faq_id: int,
    request: Request,
    admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> None:
    service.delete_faq(db, faq_id=faq_id, actor=admin, ip_address=_client_ip(request))
