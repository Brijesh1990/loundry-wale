"""Initial Loundry Wale schema (33 InnoDB tables: 24 core + 9 supporting).

Revision ID: 20261205_0001
Revises:
Create Date: 2026-12-05
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision: str = "20261205_0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BIGINT_U = (
    sa.BigInteger()
    .with_variant(mysql.BIGINT(unsigned=True), "mysql")
    .with_variant(sa.Integer(), "sqlite")
)
INT_U = sa.Integer().with_variant(mysql.INTEGER(unsigned=True), "mysql")
MEDIUM_BLOB = sa.LargeBinary().with_variant(mysql.MEDIUMBLOB(), "mysql")
INNODB = {
    "mysql_engine": "InnoDB",
    "mysql_charset": "utf8mb4",
    "mysql_collate": "utf8mb4_0900_ai_ci",
}


def _ts_cols() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    ]


def upgrade() -> None:
    # 1. roles
    op.create_table(
        "roles",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(40), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("description", sa.String(255), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("code", name="uq_roles_code"),
        **INNODB,
    )

    # 2. permissions
    op.create_table(
        "permissions",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(80), nullable=False),
        sa.Column("description", sa.String(255), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("code", name="uq_permissions_code"),
        **INNODB,
    )

    # 3. role_permissions
    op.create_table(
        "role_permissions",
        sa.Column("role_id", INT_U, sa.ForeignKey("roles.id", ondelete="CASCADE", name="fk_role_permissions_role_id_roles"), primary_key=True),
        sa.Column("permission_id", INT_U, sa.ForeignKey("permissions.id", ondelete="CASCADE", name="fk_role_permissions_permission_id_permissions"), primary_key=True),
        **INNODB,
    )

    # 4. media_files (FK to users added after users table to avoid cycle)
    op.create_table(
        "media_files",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("content_type", sa.String(80), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("data", MEDIUM_BLOB, nullable=False),
        sa.Column("sha256", sa.String(64), nullable=False),
        sa.Column("uploaded_by_id", BIGINT_U, nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        **INNODB,
    )
    op.create_index("ix_media_files_sha256", "media_files", ["sha256"])

    # 5. users
    op.create_table(
        "users",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("role_id", INT_U, sa.ForeignKey("roles.id", name="fk_users_role_id_roles"), nullable=False),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("phone", sa.String(15), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("email_verified_at", sa.DateTime(), nullable=True),
        sa.Column("last_login_at", sa.DateTime(), nullable=True),
        sa.Column("referral_code", sa.String(12), nullable=False),
        sa.Column("referred_by_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_users_referred_by_id_users"), nullable=True),
        sa.Column("avatar_media_id", BIGINT_U, sa.ForeignKey("media_files.id", ondelete="SET NULL", name="fk_users_avatar_media_id_media_files"), nullable=True),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("email", name="uq_users_email"),
        sa.UniqueConstraint("phone", name="uq_users_phone"),
        sa.UniqueConstraint("referral_code", name="uq_users_referral_code"),
        **INNODB,
    )
    op.create_index("ix_users_role_id", "users", ["role_id"])
    op.create_index("ix_users_is_active", "users", ["is_active"])

    # Deferred FK from media_files.uploaded_by_id -> users.id (skipped on SQLite which lacks ALTER ADD FK)
    if op.get_bind().dialect.name != "sqlite":
        op.create_foreign_key(
            "fk_media_files_uploaded_by_users",
            "media_files",
            "users",
            ["uploaded_by_id"],
            ["id"],
            ondelete="SET NULL",
        )

    # 6. user_addresses
    op.create_table(
        "user_addresses",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_user_addresses_user_id_users"), nullable=False),
        sa.Column("label", sa.String(20), nullable=False),
        sa.Column("contact_name", sa.String(120), nullable=False),
        sa.Column("contact_phone", sa.String(15), nullable=False),
        sa.Column("line1", sa.String(255), nullable=False),
        sa.Column("line2", sa.String(255), nullable=True),
        sa.Column("landmark", sa.String(120), nullable=True),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("state", sa.String(80), nullable=False),
        sa.Column("pincode", sa.CHAR(6), nullable=False),
        sa.Column("is_default", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        **INNODB,
    )
    op.create_index("ix_user_addresses_user_id", "user_addresses", ["user_id"])
    op.create_index("ix_user_addresses_pincode", "user_addresses", ["pincode"])

    # 7. staff_profiles
    op.create_table(
        "staff_profiles",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_staff_profiles_user_id_users"), nullable=False),
        sa.Column("employee_code", sa.String(20), nullable=False),
        sa.Column("vehicle_number", sa.String(15), nullable=True),
        sa.Column("service_pincodes", sa.JSON(), nullable=True),
        sa.Column("is_available", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("joined_on", sa.Date(), nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("user_id", name="uq_staff_profiles_user_id"),
        sa.UniqueConstraint("employee_code", name="uq_staff_profiles_employee_code"),
        **INNODB,
    )

    # 8. refresh_tokens
    op.create_table(
        "refresh_tokens",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_refresh_tokens_user_id_users"), nullable=False),
        sa.Column("token_hash", sa.CHAR(64), nullable=False),
        sa.Column("family_id", sa.String(36), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column("replaced_by_id", BIGINT_U, sa.ForeignKey("refresh_tokens.id", ondelete="SET NULL", name="fk_refresh_tokens_replaced_by_id_refresh_tokens"), nullable=True),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("token_hash", name="uq_refresh_tokens_token_hash"),
        **INNODB,
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])
    op.create_index("ix_refresh_tokens_family_id", "refresh_tokens", ["family_id"])

    # 9. password_reset_tokens
    op.create_table(
        "password_reset_tokens",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_password_reset_tokens_user_id_users"), nullable=False),
        sa.Column("token_hash", sa.CHAR(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("token_hash", name="uq_password_reset_tokens_token_hash"),
        **INNODB,
    )
    op.create_index("ix_password_reset_tokens_user_id", "password_reset_tokens", ["user_id"])

    # 10. service_categories
    op.create_table(
        "service_categories",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("slug", sa.String(90), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("icon", sa.String(50), nullable=True),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("name", name="uq_service_categories_name"),
        sa.UniqueConstraint("slug", name="uq_service_categories_slug"),
        **INNODB,
    )

    # 11. services
    op.create_table(
        "services",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("category_id", INT_U, sa.ForeignKey("service_categories.id", name="fk_services_category_id_service_categories"), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("slug", sa.String(140), nullable=False),
        sa.Column("short_description", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("image_media_id", BIGINT_U, sa.ForeignKey("media_files.id", ondelete="SET NULL", name="fk_services_image_media_id_media_files"), nullable=True),
        sa.Column("image_url", sa.String(500), nullable=True),
        sa.Column("pricing_unit", sa.String(20), nullable=False),
        sa.Column("min_order_amount", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("turnaround_hours_standard", sa.SmallInteger(), server_default="48", nullable=False),
        sa.Column("turnaround_hours_express", sa.SmallInteger(), nullable=True),
        sa.Column("is_express_available", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("is_featured", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("slug", name="uq_services_slug"),
        **INNODB,
    )
    op.create_index("ix_services_category_active", "services", ["category_id", "is_active"])

    # 12. service_prices
    op.create_table(
        "service_prices",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("service_id", INT_U, sa.ForeignKey("services.id", ondelete="CASCADE", name="fk_service_prices_service_id_services"), nullable=False),
        sa.Column("item_name", sa.String(80), nullable=False),
        sa.Column("unit", sa.String(20), nullable=False),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("service_id", "item_name", name="uq_service_prices_service_item"),
        sa.CheckConstraint("unit_price > 0", name="ck_service_prices_unit_price_positive"),
        **INNODB,
    )

    # 13. pickup_slots
    op.create_table(
        "pickup_slots",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("slot_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column("capacity", sa.SmallInteger(), server_default="10", nullable=False),
        sa.Column("booked_count", sa.SmallInteger(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("slot_date", "start_time", name="uq_pickup_slots_date_start"),
        sa.CheckConstraint("capacity > 0", name="ck_pickup_slots_capacity_positive"),
        sa.CheckConstraint("booked_count >= 0", name="ck_pickup_slots_booked_count_non_negative"),
        **INNODB,
    )
    op.create_index("ix_pickup_slots_date_active", "pickup_slots", ["slot_date", "is_active"])

    # 14. service_areas
    op.create_table(
        "service_areas",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("pincode", sa.CHAR(6), nullable=False),
        sa.Column("area_name", sa.String(120), nullable=False),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("state", sa.String(80), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("delivery_charge_override", sa.Numeric(10, 2), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("pincode", name="uq_service_areas_pincode"),
        **INNODB,
    )

    # 15. coupons
    op.create_table(
        "coupons",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(30), nullable=False),
        sa.Column("description", sa.String(255), nullable=True),
        sa.Column("discount_type", sa.String(10), nullable=False),
        sa.Column("discount_value", sa.Numeric(10, 2), nullable=False),
        sa.Column("max_discount", sa.Numeric(10, 2), nullable=True),
        sa.Column("min_order_amount", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("valid_from", sa.DateTime(), nullable=False),
        sa.Column("valid_until", sa.DateTime(), nullable=False),
        sa.Column("usage_limit", sa.Integer(), nullable=True),
        sa.Column("per_user_limit", sa.Integer(), server_default="1", nullable=False),
        sa.Column("used_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("code", name="uq_coupons_code"),
        sa.CheckConstraint("discount_value > 0", name="ck_coupons_discount_value_positive"),
        sa.CheckConstraint("used_count >= 0", name="ck_coupons_used_count_non_negative"),
        **INNODB,
    )

    # 16. bookings
    op.create_table(
        "bookings",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("booking_number", sa.String(24), nullable=False),
        sa.Column("customer_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_bookings_customer_id_users"), nullable=False),
        sa.Column("address_id", BIGINT_U, sa.ForeignKey("user_addresses.id", name="fk_bookings_address_id_user_addresses"), nullable=False),
        sa.Column("address_snapshot", sa.JSON(), nullable=False),
        sa.Column("pickup_slot_id", BIGINT_U, sa.ForeignKey("pickup_slots.id", name="fk_bookings_pickup_slot_id_pickup_slots"), nullable=False),
        sa.Column("delivery_type", sa.String(10), nullable=False),
        sa.Column("special_instructions", sa.String(500), nullable=True),
        sa.Column("coupon_id", INT_U, sa.ForeignKey("coupons.id", ondelete="SET NULL", name="fk_bookings_coupon_id_coupons"), nullable=True),
        sa.Column("subtotal", sa.Numeric(10, 2), nullable=False),
        sa.Column("express_surcharge", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("delivery_charge", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("discount_amount", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("tax_rate", sa.Numeric(5, 2), server_default="0.00", nullable=False),
        sa.Column("tax_amount", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("total_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("payment_method", sa.String(10), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("cancelled_at", sa.DateTime(), nullable=True),
        sa.Column("cancellation_reason", sa.String(255), nullable=True),
        sa.Column("estimated_delivery_at", sa.DateTime(), nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("booking_number", name="uq_bookings_booking_number"),
        sa.UniqueConstraint("customer_id", "idempotency_key", name="uq_bookings_customer_idempotency"),
        **INNODB,
    )
    op.create_index("ix_bookings_customer_id", "bookings", ["customer_id"])
    op.create_index("ix_bookings_pickup_slot_id", "bookings", ["pickup_slot_id"])
    op.create_index("ix_bookings_created_at", "bookings", ["created_at"])

    # 17. booking_items
    op.create_table(
        "booking_items",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("booking_id", BIGINT_U, sa.ForeignKey("bookings.id", ondelete="CASCADE", name="fk_booking_items_booking_id_bookings"), nullable=False),
        sa.Column("service_id", INT_U, sa.ForeignKey("services.id", name="fk_booking_items_service_id_services"), nullable=False),
        sa.Column("service_price_id", INT_U, sa.ForeignKey("service_prices.id", name="fk_booking_items_service_price_id_service_prices"), nullable=False),
        sa.Column("service_name", sa.String(120), nullable=False),
        sa.Column("item_name", sa.String(80), nullable=False),
        sa.Column("unit", sa.String(20), nullable=False),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("quantity", sa.Numeric(8, 2), nullable=False),
        sa.Column("line_total", sa.Numeric(10, 2), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_booking_items_quantity_positive"),
        **INNODB,
    )
    op.create_index("ix_booking_items_booking_id", "booking_items", ["booking_id"])

    # 18. coupon_usages
    op.create_table(
        "coupon_usages",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("coupon_id", INT_U, sa.ForeignKey("coupons.id", name="fk_coupon_usages_coupon_id_coupons"), nullable=False),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_coupon_usages_user_id_users"), nullable=False),
        sa.Column("booking_id", BIGINT_U, sa.ForeignKey("bookings.id", name="fk_coupon_usages_booking_id_bookings"), nullable=False),
        sa.Column("discount_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("booking_id", name="uq_coupon_usages_booking_id"),
        **INNODB,
    )
    op.create_index("ix_coupon_usages_coupon_user", "coupon_usages", ["coupon_id", "user_id"])

    # 19. orders
    op.create_table(
        "orders",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("order_number", sa.String(24), nullable=False),
        sa.Column("booking_id", BIGINT_U, sa.ForeignKey("bookings.id", name="fk_orders_booking_id_bookings"), nullable=False),
        sa.Column("customer_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_orders_customer_id_users"), nullable=False),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("payment_status", sa.String(20), nullable=False),
        sa.Column("inspection_notes", sa.Text(), nullable=True),
        sa.Column("picked_up_at", sa.DateTime(), nullable=True),
        sa.Column("delivered_at", sa.DateTime(), nullable=True),
        sa.Column("estimated_delivery_at", sa.DateTime(), nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("order_number", name="uq_orders_order_number"),
        sa.UniqueConstraint("booking_id", name="uq_orders_booking_id"),
        **INNODB,
    )
    op.create_index("ix_orders_customer_id", "orders", ["customer_id"])
    op.create_index("ix_orders_status_created", "orders", ["status", "created_at"])
    op.create_index("ix_orders_payment_status", "orders", ["payment_status"])

    # 20. order_status_history
    op.create_table(
        "order_status_history",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("order_id", BIGINT_U, sa.ForeignKey("orders.id", ondelete="CASCADE", name="fk_order_status_history_order_id_orders"), nullable=False),
        sa.Column("from_status", sa.String(30), nullable=True),
        sa.Column("to_status", sa.String(30), nullable=False),
        sa.Column("changed_by_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_order_status_history_changed_by_id_users"), nullable=True),
        sa.Column("note", sa.String(500), nullable=True),
        sa.Column("is_internal", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        **INNODB,
    )
    op.create_index("ix_order_status_history_order_created", "order_status_history", ["order_id", "created_at"])

    # 21. order_assignments
    op.create_table(
        "order_assignments",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("order_id", BIGINT_U, sa.ForeignKey("orders.id", ondelete="CASCADE", name="fk_order_assignments_order_id_orders"), nullable=False),
        sa.Column("staff_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_order_assignments_staff_id_users"), nullable=False),
        sa.Column("assignment_type", sa.String(10), nullable=False),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("assigned_by_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_order_assignments_assigned_by_id_users"), nullable=False),
        sa.Column("accepted_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("notes", sa.String(500), nullable=True),
        *_ts_cols(),
        **INNODB,
    )
    op.create_index("ix_order_assignments_order_id", "order_assignments", ["order_id"])
    op.create_index("ix_order_assignments_staff_status", "order_assignments", ["staff_id", "status"])

    # 22. payments
    op.create_table(
        "payments",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("order_id", BIGINT_U, sa.ForeignKey("orders.id", name="fk_payments_order_id_orders"), nullable=False),
        sa.Column("customer_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_payments_customer_id_users"), nullable=False),
        sa.Column("method", sa.String(10), nullable=False),
        sa.Column("gateway", sa.String(20), nullable=True),
        sa.Column("gateway_order_id", sa.String(64), nullable=True),
        sa.Column("gateway_payment_id", sa.String(64), nullable=True),
        sa.Column("amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("currency", sa.CHAR(3), server_default="INR", nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("refund_amount", sa.Numeric(10, 2), server_default="0.00", nullable=False),
        sa.Column("gateway_refund_id", sa.String(64), nullable=True),
        sa.Column("failure_reason", sa.String(255), nullable=True),
        sa.Column("paid_at", sa.DateTime(), nullable=True),
        sa.Column("collected_by_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_payments_collected_by_id_users"), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("gateway_order_id", name="uq_payments_gateway_order_id"),
        sa.UniqueConstraint("gateway_payment_id", name="uq_payments_gateway_payment_id"),
        sa.CheckConstraint("amount >= 0", name="ck_payments_amount_non_negative"),
        **INNODB,
    )
    op.create_index("ix_payments_order_id", "payments", ["order_id"])
    op.create_index("ix_payments_customer_id", "payments", ["customer_id"])
    op.create_index("ix_payments_status", "payments", ["status"])

    # 23. payment_events
    op.create_table(
        "payment_events",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("payment_id", BIGINT_U, sa.ForeignKey("payments.id", ondelete="SET NULL", name="fk_payment_events_payment_id_payments"), nullable=True),
        sa.Column("gateway_event_id", sa.String(100), nullable=False),
        sa.Column("event_type", sa.String(60), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("signature_valid", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("processed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("gateway_event_id", name="uq_payment_events_gateway_event_id"),
        **INNODB,
    )
    op.create_index("ix_payment_events_payment_id", "payment_events", ["payment_id"])

    # 24. reviews
    op.create_table(
        "reviews",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("order_id", BIGINT_U, sa.ForeignKey("orders.id", name="fk_reviews_order_id_orders"), nullable=False),
        sa.Column("customer_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_reviews_customer_id_users"), nullable=False),
        sa.Column("rating", sa.SmallInteger(), nullable=False),
        sa.Column("comment", sa.String(1000), nullable=True),
        sa.Column("is_published", sa.Boolean(), server_default="1", nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("order_id", name="uq_reviews_order_id"),
        sa.CheckConstraint("rating >= 1 AND rating <= 5", name="ck_reviews_rating_between_1_and_5"),
        **INNODB,
    )
    op.create_index("ix_reviews_customer_id", "reviews", ["customer_id"])
    op.create_index("ix_reviews_is_published", "reviews", ["is_published"])

    # 25. support_tickets
    op.create_table(
        "support_tickets",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("ticket_number", sa.String(24), nullable=False),
        sa.Column("customer_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_support_tickets_customer_id_users"), nullable=False),
        sa.Column("order_id", BIGINT_U, sa.ForeignKey("orders.id", ondelete="SET NULL", name="fk_support_tickets_order_id_orders"), nullable=True),
        sa.Column("subject", sa.String(150), nullable=False),
        sa.Column("category", sa.String(30), nullable=False),
        sa.Column("priority", sa.String(10), nullable=False),
        sa.Column("status", sa.String(15), nullable=False),
        sa.Column("assigned_to_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_support_tickets_assigned_to_id_users"), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("ticket_number", name="uq_support_tickets_ticket_number"),
        **INNODB,
    )
    op.create_index("ix_support_tickets_customer_id", "support_tickets", ["customer_id"])
    op.create_index("ix_support_tickets_status", "support_tickets", ["status"])

    # 26. ticket_messages
    op.create_table(
        "ticket_messages",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("ticket_id", BIGINT_U, sa.ForeignKey("support_tickets.id", ondelete="CASCADE", name="fk_ticket_messages_ticket_id_support_tickets"), nullable=False),
        sa.Column("sender_id", BIGINT_U, sa.ForeignKey("users.id", name="fk_ticket_messages_sender_id_users"), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("is_internal", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        **INNODB,
    )
    op.create_index("ix_ticket_messages_ticket_id", "ticket_messages", ["ticket_id"])

    # 27. notifications
    op.create_table(
        "notifications",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("user_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_notifications_user_id_users"), nullable=False),
        sa.Column("type", sa.String(40), nullable=False),
        sa.Column("title", sa.String(150), nullable=False),
        sa.Column("message", sa.String(500), nullable=False),
        sa.Column("link", sa.String(255), nullable=True),
        sa.Column("is_read", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        **INNODB,
    )
    op.create_index("ix_notifications_user_read", "notifications", ["user_id", "is_read"])

    # 28. audit_logs
    op.create_table(
        "audit_logs",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("actor_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_audit_logs_actor_id_users"), nullable=True),
        sa.Column("action", sa.String(60), nullable=False),
        sa.Column("entity_type", sa.String(40), nullable=False),
        sa.Column("entity_id", sa.String(40), nullable=True),
        sa.Column("details", sa.JSON(), nullable=True),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        **INNODB,
    )
    op.create_index("ix_audit_logs_entity", "audit_logs", ["entity_type", "entity_id"])
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])

    # 29. application_settings
    op.create_table(
        "application_settings",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("key", sa.String(80), nullable=False),
        sa.Column("value", sa.JSON(), nullable=False),
        sa.Column("is_public", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("updated_by_id", BIGINT_U, sa.ForeignKey("users.id", ondelete="SET NULL", name="fk_application_settings_updated_by_id_users"), nullable=True),
        *_ts_cols(),
        sa.UniqueConstraint("key", name="uq_application_settings_key"),
        **INNODB,
    )

    # 30. banners
    op.create_table(
        "banners",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("title", sa.String(140), nullable=False),
        sa.Column("subtitle", sa.String(255), nullable=True),
        sa.Column("cta_text", sa.String(60), nullable=True),
        sa.Column("cta_link", sa.String(255), nullable=True),
        sa.Column("image_url", sa.String(500), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("starts_at", sa.DateTime(), nullable=True),
        sa.Column("ends_at", sa.DateTime(), nullable=True),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        *_ts_cols(),
        **INNODB,
    )

    # 31. faqs
    op.create_table(
        "faqs",
        sa.Column("id", INT_U, primary_key=True, autoincrement=True),
        sa.Column("question", sa.String(255), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        *_ts_cols(),
        **INNODB,
    )

    # 32. contact_messages
    op.create_table(
        "contact_messages",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("phone", sa.String(15), nullable=False),
        sa.Column("subject", sa.String(150), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        *_ts_cols(),
        **INNODB,
    )
    op.create_index("ix_contact_messages_status", "contact_messages", ["status"])

    # 33. newsletter_subscribers
    op.create_table(
        "newsletter_subscribers",
        sa.Column("id", BIGINT_U, primary_key=True, autoincrement=True),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        *_ts_cols(),
        sa.UniqueConstraint("email", name="uq_newsletter_subscribers_email"),
        **INNODB,
    )


def downgrade() -> None:
    for tbl in (
        "newsletter_subscribers",
        "contact_messages",
        "faqs",
        "banners",
        "application_settings",
        "audit_logs",
        "notifications",
        "ticket_messages",
        "support_tickets",
        "reviews",
        "payment_events",
        "payments",
        "order_assignments",
        "order_status_history",
        "orders",
        "coupon_usages",
        "booking_items",
        "bookings",
        "coupons",
        "service_areas",
        "pickup_slots",
        "service_prices",
        "services",
        "service_categories",
        "password_reset_tokens",
        "refresh_tokens",
        "staff_profiles",
        "user_addresses",
    ):
        op.drop_table(tbl)

    if op.get_bind().dialect.name != "sqlite":
        op.drop_constraint("fk_media_files_uploaded_by_users", "media_files", type_="foreignkey")

    for tbl in ("users", "media_files", "role_permissions", "permissions", "roles"):
        op.drop_table(tbl)
