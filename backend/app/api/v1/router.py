"""Aggregate router for API version 1."""

from fastapi import APIRouter

from app.api.v1 import (
    admin_catalog,
    admin_ops,
    auth,
    bookings,
    catalog,
    engagement,
    health,
    orders,
    payments,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(catalog.router)
api_router.include_router(admin_catalog.router)
api_router.include_router(bookings.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
api_router.include_router(admin_ops.router)
api_router.include_router(engagement.router)
