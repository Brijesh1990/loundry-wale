"""Admin analytics, customer/staff management, bookings, pickup slots, reports, and audit APIs."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_permissions
from app.models import User
from app.schemas.admin_ops import (
    AdminCustomerDetailOut,
    AdminCustomerRow,
    AdminReviewRow,
    AdminSettingRow,
    AdminSlotOut,
    AdminStaffOut,
    AdminTicketRow,
    DashboardSummaryOut,
    MonthlyRevenuePoint,
    OrderReportOut,
    PaginatedAdminBookingsOut,
    PaginatedAuditLogsOut,
    PaginatedCustomersOut,
    RecentActivityItem,
    RevenueReportOut,
    ServicePopularityItem,
    SlotCreateRequest,
    SlotGenerateRequest,
    SlotGenerateResponse,
    SlotUpdateRequest,
    StaffCreateRequest,
    StaffUpdateRequest,
    StatusDistributionItem,
    UserStatusUpdateRequest,
    WeeklyBookingPoint,
)
from app.services import admin_ops_service as service

router = APIRouter(prefix="/admin", tags=["Admin Operations & Analytics"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


# ---------------------------------------------------------------------------
# Dashboard Analytics (Recharts data from actual DB queries)
# ---------------------------------------------------------------------------
@router.get("/dashboard/summary", response_model=DashboardSummaryOut)
def dashboard_summary(
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> DashboardSummaryOut:
    return service.get_dashboard_summary(db)


@router.get("/dashboard/revenue", response_model=list[MonthlyRevenuePoint])
def dashboard_revenue(
    months: int = Query(default=6, ge=1, le=24),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[MonthlyRevenuePoint]:
    return service.get_monthly_revenue(db, months=months)


@router.get("/dashboard/bookings", response_model=list[WeeklyBookingPoint])
def dashboard_bookings(
    days: int = Query(default=7, ge=1, le=30),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[WeeklyBookingPoint]:
    return service.get_weekly_bookings(db, days=days)


@router.get("/dashboard/service-popularity", response_model=list[ServicePopularityItem])
def dashboard_service_popularity(
    limit: int = Query(default=8, ge=1, le=20),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[ServicePopularityItem]:
    return service.get_service_popularity(db, limit=limit)


@router.get("/dashboard/status-distribution", response_model=list[StatusDistributionItem])
def dashboard_status_distribution(
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[StatusDistributionItem]:
    return service.get_status_distribution(db)


@router.get("/dashboard/recent-activity", response_model=list[RecentActivityItem])
def dashboard_recent_activity(
    limit: int = Query(default=12, ge=1, le=50),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
) -> list[RecentActivityItem]:
    return service.get_recent_activity(db, limit=limit)


# ---------------------------------------------------------------------------
# Customers
# ---------------------------------------------------------------------------
@router.get("/customers", response_model=PaginatedCustomersOut)
def list_customers(
    q: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(require_permissions("users:manage")),
    db: Session = Depends(get_db),
) -> PaginatedCustomersOut:
    return service.list_customers(db, q=q, is_active=is_active, page=page, page_size=page_size)


@router.get("/customers/{customer_id}", response_model=AdminCustomerDetailOut)
def get_customer_detail(
    customer_id: int,
    _admin: User = Depends(require_permissions("users:manage")),
    db: Session = Depends(get_db),
) -> AdminCustomerDetailOut:
    return service.get_customer_detail(db, customer_id=customer_id)


@router.patch("/customers/{customer_id}/status", response_model=AdminCustomerRow)
def update_customer_status(
    customer_id: int,
    payload: UserStatusUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("users:manage")),
    db: Session = Depends(get_db),
) -> AdminCustomerRow:
    return service.update_customer_status(
        db,
        customer_id=customer_id,
        is_active=payload.is_active,
        actor=admin,
        ip_address=_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Staff Management
# ---------------------------------------------------------------------------
@router.get("/staff", response_model=list[AdminStaffOut])
def list_staff(
    role: str | None = Query(default=None),
    q: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    _admin: User = Depends(require_permissions("staff:manage")),
    db: Session = Depends(get_db),
) -> list[AdminStaffOut]:
    return service.list_staff(db, role_code=role, q=q, is_active=is_active)


@router.post("/staff", response_model=AdminStaffOut, status_code=status.HTTP_201_CREATED)
def create_staff(
    payload: StaffCreateRequest,
    request: Request,
    admin: User = Depends(require_permissions("staff:manage")),
    db: Session = Depends(get_db),
) -> AdminStaffOut:
    return service.create_staff(db, payload=payload, actor=admin, ip_address=_client_ip(request))


@router.patch("/staff/{staff_id}", response_model=AdminStaffOut)
def update_staff(
    staff_id: int,
    payload: StaffUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("staff:manage")),
    db: Session = Depends(get_db),
) -> AdminStaffOut:
    return service.update_staff(
        db, staff_id=staff_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.patch("/staff/{staff_id}/status", response_model=AdminStaffOut)
def update_staff_status(
    staff_id: int,
    payload: UserStatusUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("staff:manage")),
    db: Session = Depends(get_db),
) -> AdminStaffOut:
    return service.update_staff_status(
        db,
        staff_id=staff_id,
        is_active=payload.is_active,
        actor=admin,
        ip_address=_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Bookings Overview
# ---------------------------------------------------------------------------
@router.get("/bookings", response_model=PaginatedAdminBookingsOut)
def list_bookings(
    q: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    delivery_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(require_permissions("orders:view_all")),
    db: Session = Depends(get_db),
) -> PaginatedAdminBookingsOut:
    return service.list_admin_bookings(
        db,
        q=q,
        status=status_filter,
        delivery_type=delivery_type,
        page=page,
        page_size=page_size,
    )


# ---------------------------------------------------------------------------
# Pickup Slots Management
# ---------------------------------------------------------------------------
@router.get("/slots", response_model=list[AdminSlotOut])
def list_slots(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    _admin: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> list[AdminSlotOut]:
    return service.list_admin_slots(db, date_from=date_from, date_to=date_to)


@router.post("/slots", response_model=AdminSlotOut, status_code=status.HTTP_201_CREATED)
def create_slot(
    payload: SlotCreateRequest,
    request: Request,
    admin: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> AdminSlotOut:
    return service.create_slot(db, payload=payload, actor=admin, ip_address=_client_ip(request))


@router.post("/slots/generate", response_model=SlotGenerateResponse)
def generate_slots(
    payload: SlotGenerateRequest,
    request: Request,
    admin: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> SlotGenerateResponse:
    return service.generate_slots(db, payload=payload, actor=admin, ip_address=_client_ip(request))


@router.patch("/slots/{slot_id}", response_model=AdminSlotOut)
def update_slot(
    slot_id: int,
    payload: SlotUpdateRequest,
    request: Request,
    admin: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> AdminSlotOut:
    return service.update_slot(
        db, slot_id=slot_id, payload=payload, actor=admin, ip_address=_client_ip(request)
    )


@router.delete("/slots/{slot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_slot(
    slot_id: int,
    request: Request,
    admin: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> None:
    service.delete_slot(db, slot_id=slot_id, actor=admin, ip_address=_client_ip(request))


# ---------------------------------------------------------------------------
# Reports (JSON + CSV download)
# ---------------------------------------------------------------------------
@router.get("/reports/revenue", response_model=RevenueReportOut)
def revenue_report(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    output_format: str = Query(default="json", alias="format", pattern=r"^(json|csv)$"),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
):
    report = service.build_revenue_report(db, date_from=date_from, date_to=date_to)
    if output_format == "csv":
        csv_body = service.revenue_report_to_csv(report)
        filename = f"loundry-wale-revenue-{report.date_from}-to-{report.date_to}.csv"
        return Response(
            content=csv_body,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    return report


@router.get("/reports/orders", response_model=OrderReportOut)
def orders_report(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    output_format: str = Query(default="json", alias="format", pattern=r"^(json|csv)$"),
    _admin: User = Depends(require_permissions("reports:view")),
    db: Session = Depends(get_db),
):
    report = service.build_orders_report(
        db, date_from=date_from, date_to=date_to, status=status_filter
    )
    if output_format == "csv":
        csv_body = service.orders_report_to_csv(report)
        filename = f"loundry-wale-orders-{report.date_from}-to-{report.date_to}.csv"
        return Response(
            content=csv_body,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    return report


# ---------------------------------------------------------------------------
# Audit Logs & Read-only Previews for Phase 10 Admin Sidebar Modules
# ---------------------------------------------------------------------------
@router.get("/audit-logs", response_model=PaginatedAuditLogsOut)
def list_audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    _admin: User = Depends(require_permissions("audit:view")),
    db: Session = Depends(get_db),
) -> PaginatedAuditLogsOut:
    return service.list_audit_logs(db, page=page, page_size=page_size)


@router.get("/reviews", response_model=list[AdminReviewRow])
def list_reviews(
    _admin: User = Depends(require_permissions("reviews:moderate")),
    db: Session = Depends(get_db),
) -> list[AdminReviewRow]:
    return service.list_admin_reviews(db)


@router.get("/tickets", response_model=list[AdminTicketRow])
def list_tickets(
    _admin: User = Depends(require_permissions("tickets:manage")),
    db: Session = Depends(get_db),
) -> list[AdminTicketRow]:
    return service.list_admin_tickets(db)


@router.get("/settings", response_model=list[AdminSettingRow])
def list_settings(
    _admin: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> list[AdminSettingRow]:
    return service.list_admin_settings(db)
