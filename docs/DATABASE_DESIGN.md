# Loundry Wale – Database Design

**Engine:** MySQL 8.0+, InnoDB, `utf8mb4` / `utf8mb4_0900_ai_ci`
**ORM:** SQLAlchemy 2.x declarative (`Mapped[...]`), migrations via Alembic
**Conventions**
- PK `id BIGINT UNSIGNED AUTO_INCREMENT` (`INT` for small lookup tables).
- `created_at`, `updated_at` (`DATETIME(6)`, UTC, server defaults) on every mutable table.
- Soft delete via `deleted_at DATETIME NULL` where noted (🗑).
- Money uses `DECIMAL(10,2)` in INR. Percentages use `DECIMAL(5,2)`.
- Enums are stored as `VARCHAR` plus application-level `Enum` validation, so new values need no `ALTER TABLE`.
- FK naming `fk_<table>_<col>`, index naming `ix_<table>_<cols>`, unique `uq_<table>_<cols>`.

## 1. Entity-relationship overview

```mermaid
erDiagram
    roles ||--o{ users : has
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : in
    users ||--o{ user_addresses : owns
    users ||--o| staff_profiles : "staff detail"
    users ||--o{ refresh_tokens : sessions
    service_categories ||--o{ services : groups
    services ||--o{ service_prices : priced_by
    users ||--o{ bookings : places
    user_addresses ||--o{ bookings : pickup_at
    pickup_slots ||--o{ bookings : reserved_in
    coupons ||--o{ bookings : applied_to
    bookings ||--|{ booking_items : contains
    service_prices ||--o{ booking_items : priced_from
    bookings ||--|| orders : becomes
    orders ||--o{ order_status_history : logs
    orders ||--o{ order_assignments : assigned
    users ||--o{ order_assignments : works_on
    orders ||--o{ payments : paid_by
    payments ||--o{ payment_events : events
    coupons ||--o{ coupon_usages : used
    users ||--o{ coupon_usages : uses
    orders ||--o| reviews : reviewed
    users ||--o{ support_tickets : raises
    support_tickets ||--o{ ticket_messages : thread
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : acts
```

## 2. Required tables

### 2.1 `roles`
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| code | VARCHAR(40) | **UQ**: `super_admin`, `admin`, `customer`, `delivery_staff`, `laundry_operator` |
| name | VARCHAR(80) | |
| description | VARCHAR(255) | |
| created_at / updated_at | DATETIME | |

### 2.2 `permissions`
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| code | VARCHAR(80) | **UQ**, e.g. `services:manage`, `orders:view_all`, `orders:assign`, `orders:update_status`, `payments:manage`, `coupons:manage`, `users:manage`, `staff:manage`, `reports:view`, `settings:manage`, `reviews:moderate`, `tickets:manage`, `audit:view` |
| description | VARCHAR(255) | |

### 2.3 `role_permissions`
| Column | Type | Notes |
|--------|------|-------|
| role_id | INT FK → roles.id (CASCADE) | composite **PK** |
| permission_id | INT FK → permissions.id (CASCADE) | composite **PK** |

### 2.4 `users` 🗑
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| role_id | INT FK → roles.id | **IX** |
| full_name | VARCHAR(120) | |
| email | VARCHAR(255) | **UQ**, stored lower-case |
| phone | VARCHAR(15) | **UQ**, normalised `+91XXXXXXXXXX` |
| password_hash | VARCHAR(255) | Argon2id |
| is_active | BOOLEAN | default true |
| email_verified_at | DATETIME NULL | |
| last_login_at | DATETIME NULL | |
| referral_code | VARCHAR(12) | **UQ** |
| referred_by_id | BIGINT FK → users.id NULL | |
| avatar_media_id | BIGINT FK → media_files.id NULL | |
| deleted_at | DATETIME NULL | |
| created_at / updated_at | | |

### 2.5 `user_addresses` 🗑
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| user_id | BIGINT FK → users.id (CASCADE) | **IX** |
| label | VARCHAR(20) | home / work / other |
| contact_name | VARCHAR(120) | |
| contact_phone | VARCHAR(15) | Indian mobile |
| line1 | VARCHAR(255) | house / flat / building |
| line2 | VARCHAR(255) NULL | street / area |
| landmark | VARCHAR(120) NULL | |
| city | VARCHAR(80) | |
| state | VARCHAR(80) | validated against Indian states/UTs list |
| pincode | CHAR(6) | **IX**, `^[1-9][0-9]{5}$` |
| is_default | BOOLEAN | |
| deleted_at, created_at, updated_at | | |

### 2.6 `service_categories` 🗑
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| name | VARCHAR(80) | **UQ** |
| slug | VARCHAR(90) | **UQ** |
| description | TEXT | |
| icon | VARCHAR(50) | lucide icon name |
| sort_order | INT | |
| is_active | BOOLEAN | |
| deleted_at, created_at, updated_at | | |

### 2.7 `services` 🗑
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| category_id | INT FK → service_categories.id | **IX** |
| name | VARCHAR(120) | |
| slug | VARCHAR(140) | **UQ** |
| short_description | VARCHAR(255) | |
| description | TEXT | |
| image_media_id | BIGINT FK → media_files.id NULL | |
| image_url | VARCHAR(500) NULL | static fallback image |
| pricing_unit | VARCHAR(20) | `per_piece` / `per_kg` / `per_pair` / `per_sqft` |
| min_order_amount | DECIMAL(10,2) | default 0 |
| turnaround_hours_standard | SMALLINT | e.g. 48 |
| turnaround_hours_express | SMALLINT NULL | NULL means express is not available |
| is_express_available | BOOLEAN | |
| is_active | BOOLEAN | **IX** (with category) |
| is_featured | BOOLEAN | |
| sort_order | INT | |
| deleted_at, created_at, updated_at | | |

### 2.8 `service_prices` 🗑
Price per garment/item type for a service.
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| service_id | INT FK → services.id (CASCADE) | |
| item_name | VARCHAR(80) | e.g. Shirt, Saree, Per Kg, Sneakers |
| unit | VARCHAR(20) | `piece` / `kg` / `pair` / `sqft` |
| unit_price | DECIMAL(10,2) | > 0 |
| is_active | BOOLEAN | |
| sort_order | INT | |
| | | **UQ** (`service_id`, `item_name`) |

### 2.9 `pickup_slots`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| slot_date | DATE | |
| start_time / end_time | TIME | |
| capacity | SMALLINT | |
| booked_count | SMALLINT | maintained transactionally with `SELECT … FOR UPDATE` |
| is_active | BOOLEAN | |
| | | **UQ** (`slot_date`, `start_time`), **IX** (`slot_date`, `is_active`) |

### 2.10 `bookings`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| booking_number | VARCHAR(24) | **UQ**, `LW-YYMMDD-XXXXXX` |
| customer_id | BIGINT FK → users.id | **IX** |
| address_id | BIGINT FK → user_addresses.id | |
| address_snapshot | JSON | frozen copy of the address |
| pickup_slot_id | BIGINT FK → pickup_slots.id | **IX** |
| delivery_type | VARCHAR(10) | `standard` / `express` |
| special_instructions | VARCHAR(500) NULL | |
| coupon_id | INT FK → coupons.id NULL | |
| subtotal | DECIMAL(10,2) | |
| express_surcharge | DECIMAL(10,2) | |
| delivery_charge | DECIMAL(10,2) | |
| discount_amount | DECIMAL(10,2) | |
| tax_rate | DECIMAL(5,2) | snapshot |
| tax_amount | DECIMAL(10,2) | |
| total_amount | DECIMAL(10,2) | |
| payment_method | VARCHAR(10) | `cod` / `online` |
| status | VARCHAR(20) | `confirmed` / `cancelled` / `completed` |
| idempotency_key | VARCHAR(64) | **UQ** (`customer_id`, `idempotency_key`) |
| cancelled_at | DATETIME NULL | |
| cancellation_reason | VARCHAR(255) NULL | |
| estimated_delivery_at | DATETIME | |
| created_at / updated_at | | **IX** (`created_at`) |

### 2.11 `booking_items`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| booking_id | BIGINT FK → bookings.id (CASCADE) | **IX** |
| service_id | INT FK → services.id | |
| service_price_id | INT FK → service_prices.id | |
| service_name | VARCHAR(120) | snapshot |
| item_name | VARCHAR(80) | snapshot |
| unit | VARCHAR(20) | snapshot |
| unit_price | DECIMAL(10,2) | snapshot from DB at booking time |
| quantity | DECIMAL(8,2) | pieces or kg |
| line_total | DECIMAL(10,2) | |

### 2.12 `orders`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| order_number | VARCHAR(24) | **UQ**, `ORD-YYMMDD-XXXXXX` |
| booking_id | BIGINT FK → bookings.id | **UQ** (1:1) |
| customer_id | BIGINT FK → users.id | **IX** (denormalised for fast lookups) |
| status | VARCHAR(30) | state machine value, **IX** (`status`, `created_at`) |
| payment_status | VARCHAR(20) | `pending` / `paid` / `failed` / `refund_pending` / `refunded`, **IX** |
| inspection_notes | TEXT NULL | |
| picked_up_at / delivered_at | DATETIME NULL | |
| estimated_delivery_at | DATETIME | |
| created_at / updated_at | | |

### 2.13 `order_status_history`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| order_id | BIGINT FK → orders.id (CASCADE) | **IX** (`order_id`, `created_at`) |
| from_status | VARCHAR(30) NULL | |
| to_status | VARCHAR(30) | |
| changed_by_id | BIGINT FK → users.id NULL | NULL = system |
| note | VARCHAR(500) NULL | |
| is_internal | BOOLEAN | internal notes hidden from customer |
| created_at | | |

### 2.14 `staff_profiles`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| user_id | BIGINT FK → users.id | **UQ** |
| employee_code | VARCHAR(20) | **UQ** |
| vehicle_number | VARCHAR(15) NULL | delivery staff |
| service_pincodes | JSON NULL | pincodes covered |
| is_available | BOOLEAN | |
| joined_on | DATE | |
| created_at / updated_at | | |

### 2.15 `order_assignments`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| order_id | BIGINT FK → orders.id | **IX** |
| staff_id | BIGINT FK → users.id | **IX** (`staff_id`, `status`) |
| assignment_type | VARCHAR(10) | `pickup` / `delivery` / `processing` |
| status | VARCHAR(12) | `assigned` / `accepted` / `completed` / `cancelled` |
| assigned_by_id | BIGINT FK → users.id | |
| accepted_at / completed_at | DATETIME NULL | |
| notes | VARCHAR(500) NULL | |
| created_at / updated_at | | at most one active assignment per (order, type), enforced in the service layer |

### 2.16 `payments`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| order_id | BIGINT FK → orders.id | **IX** |
| customer_id | BIGINT FK → users.id | **IX** |
| method | VARCHAR(10) | `cod` / `online` |
| gateway | VARCHAR(20) NULL | `razorpay` |
| gateway_order_id | VARCHAR(64) NULL | **UQ** |
| gateway_payment_id | VARCHAR(64) NULL | **UQ** |
| amount | DECIMAL(10,2) | |
| currency | CHAR(3) | `INR` |
| status | VARCHAR(20) | `created` / `captured` / `failed` / `refund_pending` / `refunded` |
| refund_amount | DECIMAL(10,2) | default 0 |
| gateway_refund_id | VARCHAR(64) NULL | |
| failure_reason | VARCHAR(255) NULL | |
| paid_at | DATETIME NULL | |
| collected_by_id | BIGINT FK → users.id NULL | COD collector |
| created_at / updated_at | | **No card data stored** |

### 2.17 `payment_events`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| payment_id | BIGINT FK → payments.id NULL | **IX** |
| gateway_event_id | VARCHAR(100) | **UQ** (webhook idempotency) |
| event_type | VARCHAR(60) | `payment.captured`, `payment.failed`, `refund.processed`, `verify.success` … |
| payload | JSON | sanitised payload |
| signature_valid | BOOLEAN | |
| processed_at | DATETIME NULL | |
| created_at | | |

### 2.18 `coupons` 🗑
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| code | VARCHAR(30) | **UQ**, upper-case |
| description | VARCHAR(255) | |
| discount_type | VARCHAR(10) | `percent` / `fixed` |
| discount_value | DECIMAL(10,2) | |
| max_discount | DECIMAL(10,2) NULL | cap for percent coupons |
| min_order_amount | DECIMAL(10,2) | |
| valid_from / valid_until | DATETIME | |
| usage_limit | INT NULL | global |
| per_user_limit | INT | default 1 |
| used_count | INT | |
| is_active | BOOLEAN | |
| deleted_at, created_at, updated_at | | |

### 2.19 `coupon_usages`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| coupon_id | INT FK → coupons.id | **IX** (`coupon_id`, `user_id`) |
| user_id | BIGINT FK → users.id | |
| booking_id | BIGINT FK → bookings.id | **UQ** |
| discount_amount | DECIMAL(10,2) | |
| created_at | | |

### 2.20 `reviews`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| order_id | BIGINT FK → orders.id | **UQ** |
| customer_id | BIGINT FK → users.id | **IX** |
| rating | TINYINT | 1–5 (CHECK) |
| comment | VARCHAR(1000) NULL | |
| is_published | BOOLEAN | moderation, **IX** |
| created_at / updated_at | | |

### 2.21 `support_tickets`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| ticket_number | VARCHAR(24) | **UQ** `TKT-…` |
| customer_id | BIGINT FK → users.id | **IX** |
| order_id | BIGINT FK → orders.id NULL | |
| subject | VARCHAR(150) | |
| category | VARCHAR(30) | `order` / `payment` / `damage` / `general` |
| priority | VARCHAR(10) | `low` / `medium` / `high` |
| status | VARCHAR(15) | `open` / `in_progress` / `resolved` / `closed`, **IX** |
| assigned_to_id | BIGINT FK → users.id NULL | |
| created_at / updated_at | | |

### 2.22 `notifications`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| user_id | BIGINT FK → users.id (CASCADE) | **IX** (`user_id`, `is_read`) |
| type | VARCHAR(40) | `booking_created`, `order_status`, `payment`, `ticket_reply` … |
| title | VARCHAR(150) | |
| message | VARCHAR(500) | |
| link | VARCHAR(255) NULL | SPA route |
| is_read | BOOLEAN | |
| created_at | | |

### 2.23 `audit_logs`
| Column | Type | Notes |
|--------|------|-------|
| id | BIGINT PK | |
| actor_id | BIGINT FK → users.id NULL | |
| action | VARCHAR(60) | e.g. `auth.login`, `order.status_changed`, `service.updated` |
| entity_type | VARCHAR(40) | **IX** (`entity_type`, `entity_id`) |
| entity_id | VARCHAR(40) NULL | |
| details | JSON NULL | never contains secrets/passwords |
| ip_address | VARCHAR(45) NULL | |
| user_agent | VARCHAR(255) NULL | |
| created_at | | **IX** |

### 2.24 `application_settings`
| Column | Type | Notes |
|--------|------|-------|
| id | INT PK | |
| key | VARCHAR(80) | **UQ**: `business.name`, `business.phone`, `business.email`, `business.address`, `tax.gst_rate`, `pricing.express_surcharge_percent`, `pricing.delivery_charge`, `pricing.free_delivery_threshold`, `booking.cancellation_window`, `policies.terms`, `policies.privacy`, `promo.top_bar_text` … |
| value | JSON | |
| is_public | BOOLEAN | exposed via `/public/settings` |
| updated_by_id | BIGINT FK → users.id NULL | |
| created_at / updated_at | | |

## 3. Supporting tables (beyond the required list)

| Table | Purpose | Key columns |
|-------|---------|-------------|
| `refresh_tokens` | Rotating refresh sessions | `user_id` IX, `token_hash` UQ (SHA-256), `family_id` IX, `expires_at`, `revoked_at`, `replaced_by_id`, `user_agent`, `ip_address` |
| `password_reset_tokens` | Single-use reset links | `user_id`, `token_hash` UQ, `expires_at`, `used_at` |
| `service_areas` | Pincode serviceability | `pincode` UQ, `area_name`, `city`, `state`, `is_active`, `delivery_charge_override` NULL |
| `ticket_messages` | Support ticket thread | `ticket_id` IX, `sender_id`, `message`, `is_internal`, `created_at` |
| `media_files` | Persistent uploads (Render-safe) | `filename`, `content_type`, `size_bytes`, `data MEDIUMBLOB`, `sha256` IX, `uploaded_by_id` |
| `banners` | Promotional banners | `title`, `subtitle`, `cta_text`, `cta_link`, `image_url`, `is_active`, `starts_at`, `ends_at`, `sort_order` |
| `faqs` | FAQ content | `question`, `answer`, `category`, `sort_order`, `is_active` |
| `contact_messages` | Contact form submissions | `name`, `email`, `phone`, `subject`, `message`, `status` |
| `newsletter_subscribers` | Newsletter sign-ups | `email` UQ, `is_active` |

## 4. Transactions & concurrency
- **Booking creation**: a single transaction that (1) locks the slot row `FOR UPDATE`, checks `booked_count < capacity`, (2) recomputes prices from `service_prices`, (3) validates and locks the coupon `FOR UPDATE` (usage limits), (4) inserts booking, items, order, history, coupon_usage and notification, (5) increments counters, then commits. A duplicate `(customer_id, idempotency_key)` returns the existing booking.
- **Cancellation** decrements `pickup_slots.booked_count` and reverses coupon usage in the same transaction.
- **Payments**: webhook processing dedupes on `payment_events.gateway_event_id` (unique constraint, then catch `IntegrityError`).

## 5. Seed data (configurable, admin-editable)
- Roles, permissions, role-permission matrix.
- Super admin from env vars (`SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD`). There is no hardcoded password.
- Categories: Wash & Fold, Wash & Iron, Dry Cleaning, Steam Ironing, Shoe Cleaning, Carpet Cleaning, Curtain Cleaning, Premium Fabric Care.
- Services and item prices in INR are **starter values only**, all editable in Admin → Pricing. They are not copied from any reference site.
- Pickup slots for the next 14 days (09–11, 11–13, 14–16, 16–18, 18–20; capacity 10).
- Service areas: a starter list of pincodes, editable.
- Settings: GST 18 %, express surcharge 50 %, delivery charge ₹49, free delivery above ₹499. All configurable.

## 6. Migration & initialization commands
```bash
cd backend
alembic upgrade head            # apply migrations
python -m app.scripts.seed      # idempotent seed
alembic revision --autogenerate -m "message"   # new migration after model changes
```
