"""Order tracking, invoice, admin order management, delivery staff, and laundry operator routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import client_ip
from app.dependencies.auth import get_current_user, require_permissions, require_roles
from app.models import User
from app.models.enums import RoleCode
from app.schemas.order import (
    AdminOrderDetailOut,
    AssignStaffRequest,
    InspectionNotesRequest,
    InvoiceOut,
    OperatorDashboardOut,
    OperatorOrderOut,
    OrderHistoryItemOut,
    OrderNoteRequest,
    OrderStatusUpdateRequest,
    OrderTrackingOut,
    PaginatedAdminOrdersOut,
    StaffDashboardOut,
    StaffOptionOut,
    StaffTaskOut,
)
from app.services import order_service

router = APIRouter(tags=["Orders & Live Tracking"])

_staff_only = require_roles(RoleCode.DELIVERY_STAFF)
_operator_only = require_roles(RoleCode.LAUNDRY_OPERATOR)


# ---------------------------------------------------------------------------
# Customer Tracking & Printable GST Invoice
# ---------------------------------------------------------------------------
@router.get("/orders/{order_id}/tracking", response_model=OrderTrackingOut)
def track_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderTrackingOut:
    return order_service.get_order_tracking(db, current_user, order_id)


@router.get("/orders/{order_id}/invoice", response_model=InvoiceOut)
def get_invoice(
    order_id: int,
    format: str = Query(default="json", pattern="^(json|html)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invoice = order_service.get_order_invoice(db, current_user, order_id)
    if format == "html":
        return HTMLResponse(content=order_service.render_invoice_html(invoice))
    return invoice


# ---------------------------------------------------------------------------
# Admin Order Management & Assignments
# ---------------------------------------------------------------------------
@router.get("/admin/orders", response_model=PaginatedAdminOrdersOut)
def admin_list_orders(
    q: str | None = Query(default=None, max_length=100),
    status_filter: str | None = Query(default=None, alias="status"),
    payment_status: str | None = Query(default=None),
    delivery_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("orders:view_all")),
    db: Session = Depends(get_db),
) -> PaginatedAdminOrdersOut:
    return order_service.list_admin_orders(
        db,
        q=q,
        status_filter=status_filter,
        payment_status=payment_status,
        delivery_type=delivery_type,
        page=page,
        page_size=page_size,
    )


@router.get("/admin/orders/staff-options", response_model=list[StaffOptionOut])
def admin_staff_options(
    _: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> list[StaffOptionOut]:
    return order_service.list_staff_options(db)


@router.get("/admin/orders/{order_id}", response_model=AdminOrderDetailOut)
def admin_get_order(
    order_id: int,
    _: User = Depends(require_permissions("orders:view_all")),
    db: Session = Depends(get_db),
) -> AdminOrderDetailOut:
    return order_service.get_admin_order_detail(db, order_id)


@router.post("/admin/orders/{order_id}/assign", response_model=AdminOrderDetailOut)
def admin_assign_staff(
    order_id: int,
    payload: AssignStaffRequest,
    request: Request,
    actor: User = Depends(require_permissions("orders:assign")),
    db: Session = Depends(get_db),
) -> AdminOrderDetailOut:
    return order_service.assign_staff_to_order(
        db, order_id, payload, actor=actor, ip_address=client_ip(request)
    )


@router.post("/admin/orders/{order_id}/status", response_model=AdminOrderDetailOut)
def admin_update_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    request: Request,
    actor: User = Depends(require_permissions("orders:update_status")),
    db: Session = Depends(get_db),
) -> AdminOrderDetailOut:
    return order_service.admin_update_order_status(
        db, order_id, payload, actor=actor, ip_address=client_ip(request)
    )


# ---------------------------------------------------------------------------
# Delivery Staff Endpoints
# ---------------------------------------------------------------------------
@router.get("/staff/dashboard", response_model=StaffDashboardOut)
def staff_dashboard(
    staff: User = Depends(_staff_only), db: Session = Depends(get_db)
) -> StaffDashboardOut:
    return order_service.get_staff_dashboard(db, staff)


@router.get("/staff/tasks", response_model=list[StaffTaskOut])
def staff_tasks(
    assignment_type: str | None = Query(default=None, alias="type"),
    staff: User = Depends(_staff_only),
    db: Session = Depends(get_db),
) -> list[StaffTaskOut]:
    return order_service.list_staff_tasks(db, staff, assignment_type=assignment_type)


@router.get("/staff/history", response_model=list[StaffTaskOut])
def staff_history(
    staff: User = Depends(_staff_only), db: Session = Depends(get_db)
) -> list[StaffTaskOut]:
    return order_service.list_staff_tasks(db, staff, completed_only=True)


@router.post("/staff/tasks/{assignment_id}/accept", response_model=StaffTaskOut)
def staff_accept_task(
    assignment_id: int,
    staff: User = Depends(_staff_only),
    db: Session = Depends(get_db),
) -> StaffTaskOut:
    return order_service.accept_staff_task(db, staff, assignment_id)


@router.post("/staff/orders/{order_id}/status", response_model=OrderTrackingOut)
def staff_update_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    request: Request,
    staff: User = Depends(_staff_only),
    db: Session = Depends(get_db),
) -> OrderTrackingOut:
    return order_service.staff_update_order_status(
        db, staff, order_id, payload, ip_address=client_ip(request)
    )


@router.post("/staff/orders/{order_id}/notes", response_model=OrderHistoryItemOut)
def staff_add_note(
    order_id: int,
    payload: OrderNoteRequest,
    staff: User = Depends(_staff_only),
    db: Session = Depends(get_db),
) -> OrderHistoryItemOut:
    return order_service.staff_add_internal_note(db, staff, order_id, payload.note)


@router.post("/staff/orders/{order_id}/collect-cod")
def staff_collect_cod(
    order_id: int,
    request: Request,
    staff: User = Depends(_staff_only),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    return order_service.staff_collect_cod(db, staff, order_id, ip_address=client_ip(request))


# ---------------------------------------------------------------------------
# Laundry Operator Endpoints
# ---------------------------------------------------------------------------
@router.get("/operator/dashboard", response_model=OperatorDashboardOut)
def operator_dashboard(
    _: User = Depends(_operator_only), db: Session = Depends(get_db)
) -> OperatorDashboardOut:
    return order_service.get_operator_dashboard(db)


@router.get("/operator/orders", response_model=list[OperatorOrderOut])
def operator_orders(
    stage: str | None = Query(default=None),
    _: User = Depends(_operator_only),
    db: Session = Depends(get_db),
) -> list[OperatorOrderOut]:
    return order_service.list_operator_queue(db, stage=stage)


@router.post("/operator/orders/{order_id}/status", response_model=OperatorOrderOut)
def operator_update_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    request: Request,
    operator: User = Depends(_operator_only),
    db: Session = Depends(get_db),
) -> OperatorOrderOut:
    return order_service.operator_update_status(
        db, operator, order_id, payload, ip_address=client_ip(request)
    )


@router.patch("/operator/orders/{order_id}/inspection", response_model=OperatorOrderOut)
def operator_update_inspection(
    order_id: int,
    payload: InspectionNotesRequest,
    request: Request,
    operator: User = Depends(_operator_only),
    db: Session = Depends(get_db),
) -> OperatorOrderOut:
    return order_service.operator_update_inspection(
        db, operator, order_id, payload, ip_address=client_ip(request)
    )
