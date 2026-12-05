# Loundry Wale – System Architecture

## 1. High-level architecture

```mermaid
flowchart LR
    U["Browser (React SPA)"] -->|HTTPS| V["Vercel CDN<br/>static build + /api rewrite"]
    V -->|"/api/* proxied"| R["Render Web Service<br/>FastAPI + Uvicorn"]
    R -->|"TLS, pooled"| DB[("Managed MySQL 8<br/>e.g. Aiven")]
    R -->|HTTPS| RZ["Razorpay API (test mode)"]
    RZ -->|"Webhooks (HMAC)"| R
    R -->|"SMTP/TLS"| M["Email provider"]
```

**Same-origin API proxy (recommended).** Vercel rewrites `/api/:path*` to the Render backend. The browser then sees a single origin, so the refresh-token cookie is first-party (`SameSite=Lax`/`Strict`). This avoids third-party-cookie blocking in Safari and Chrome. The frontend can also call the Render URL directly (`VITE_API_BASE_URL=https://…onrender.com/api/v1`). In that case the backend switches to `SameSite=None; Secure` cookies plus strict CORS.

## 2. Technology stack

| Layer | Technology |
|-------|------------|
| Frontend | React + Vite, JavaScript (ES2022), Tailwind CSS 4 (`@tailwindcss/vite`), React Router, Axios, React Hook Form, Framer Motion, AOS, Recharts, lucide-react, react-hot-toast |
| Backend | Python 3.12+ (runs locally on 3.14), FastAPI, Uvicorn, SQLAlchemy 2.x (sync, PyMySQL), Alembic, Pydantic v2 + pydantic-settings, PyJWT, argon2-cffi, httpx |
| Database | MySQL 8.0+ (InnoDB, utf8mb4) |
| Testing | pytest + httpx TestClient + pytest-cov; Vitest + React Testing Library; Playwright |
| Hosting | Vercel (frontend), Render (backend), managed MySQL with TLS + backups (Aiven / TiDB Cloud / Railway) |
| CI | GitHub Actions (lint + tests against a MySQL service container) |

> **JWT library:** PyJWT is used instead of `python-jose`, which has had long gaps in maintenance. The spec allows any actively maintained JWT implementation.

## 3. Backend architecture (layered)

```
backend/app/
├── main.py              # App factory, middleware, router registration
├── core/                # config (pydantic-settings), security (hashing/JWT), logging, rate limiter, exceptions
├── api/v1/              # Routers (thin): auth, users, addresses, catalog, pricing, slots, bookings,
│                        #   orders, staff, operator, payments, coupons, reviews, tickets,
│                        #   notifications, admin/*, public, health
├── dependencies/        # get_db, get_current_user, require_roles(), require_permissions(), pagination
├── schemas/             # Pydantic request/response models (validation incl. IN phone/pincode)
├── services/            # Business logic: pricing engine, booking, order state machine, payments, email
├── repositories/        # Data access (SQLAlchemy queries), no business rules
├── models/              # SQLAlchemy 2.x declarative models (Mapped[], mapped_column)
├── middleware/          # Security headers, request ID + access log, CSRF/origin check
└── utils/               # Number generators, money helpers, time (IST), file validation
```

Request flow: **Router → Dependency (auth/RBAC/validation) → Service (transaction boundary) → Repository → Model/DB**.

- **Transactions:** each request gets one `Session` (`get_db`). Services that write commit once at the end of a unit of work and roll back on exceptions. Slot capacity uses `SELECT … FOR UPDATE` on the slot row.
- **Connection pooling:** `create_engine(pool_size=5, max_overflow=10, pool_pre_ping=True, pool_recycle=280)`. TLS via `connect_args={"ssl": {...}}` when `DB_SSL_CA`/`DB_SSL_REQUIRED` is set.
- **Errors:** uniform JSON `{ "detail": str, "code": str, "errors"?: [...] }`. No stack traces outside development.
- **Money:** `Decimal` everywhere (`DECIMAL(10,2)`), rounding `ROUND_HALF_UP` to paise.
- **Time:** stored in UTC (`DATETIME`), shown in IST. Slot dates are local business dates (`DATE`).

## 4. Frontend architecture

```
frontend/src/
├── assets/              # logo SVG, images
├── components/{common,layout,forms,ui}/   # Button, Card, Badge, Modal, Skeleton, DataTable, StatusBadge …
├── pages/{public,customer,admin,staff,operator}/
├── routes/              # AppRouter, ProtectedRoute, RoleRoute, lazy routes
├── services/            # api.js (axios instance + refresh interceptor), authService, bookingService …
├── hooks/               # useAuth, useFetch, usePolling, useReducedMotion, useDebounce
├── context/             # AuthContext, SettingsContext
├── utils/               # formatINR, validators (phone, pincode, password), dates
└── styles/              # index.css (Tailwind 4 @theme tokens)
```

- Route-based code splitting with `React.lazy` + `Suspense`, plus an error boundary per layout.
- The **access token lives in memory only** (never in localStorage). On load, the app silently calls `POST /auth/refresh` (cookie) to restore the session. The Axios interceptor retries once after a 401 by refreshing, with a single in-flight refresh promise.
- Role-based redirects after login: customer → `/dashboard`, admin/super_admin → `/admin`, delivery_staff → `/staff`, laundry_operator → `/operator`.

### Frontend page map

| Area | Routes |
|------|--------|
| Public | `/`, `/about`, `/services`, `/services/:slug`, `/pricing`, `/how-it-works`, `/offers`, `/contact`, `/faq`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/privacy-policy`, `/terms`, `*` (404) |
| Customer | `/dashboard`, `/book`, `/bookings`, `/bookings/:id`, `/orders/:id/track`, `/payments`, `/addresses`, `/profile`, `/notifications`, `/support`, `/support/:id`, `/price-calculator` |
| Admin | `/admin` (overview), `/admin/customers`, `/admin/services`, `/admin/categories`, `/admin/pricing`, `/admin/bookings`, `/admin/orders`, `/admin/orders/:id`, `/admin/staff`, `/admin/pickups`, `/admin/deliveries`, `/admin/slots`, `/admin/payments`, `/admin/coupons`, `/admin/reviews`, `/admin/tickets`, `/admin/reports`, `/admin/settings`, `/admin/audit-logs` |
| Delivery staff | `/staff`, `/staff/tasks`, `/staff/tasks/:orderId`, `/staff/history` |
| Operator | `/operator`, `/operator/queue/:stage`, `/operator/orders/:id` |

### Design system tokens

| Token | Value |
|-------|-------|
| `--color-primary` | `#123B56` deep navy |
| `--color-secondary` | `#19B6A4` fresh aqua |
| `--color-accent` | `#FFCA66` warm yellow |
| `--color-bg` | `#F7FAFC` |
| `--color-ink` | `#172B3A` |
| Fonts | Display: *Poppins* (600/700); Body: *Inter* (400/500/600) |
| Radius | cards `1rem`, buttons `0.75rem`/pill |
| Shadow | `0 8px 24px rgba(18,59,86,0.08)` |

## 5. Security architecture

### 5.1 Authentication
| Item | Design |
|------|--------|
| Password hashing | Argon2id (`argon2-cffi` defaults, with rehash-on-login if parameters change) |
| Password policy | ≥ 8 chars, upper, lower, digit, special. Must not contain the email local-part. |
| Access token | JWT HS256, 15 min, claims `sub`, `role`, `type=access`, `jti`, `iat`, `exp`. Sent as `Authorization: Bearer`. |
| Refresh token | Opaque random 256-bit value. Only its **SHA-256 hash** is stored in `refresh_tokens`. 7-day expiry. HttpOnly cookie, path `/api/v1/auth`. |
| Rotation | Each refresh revokes the presented token and issues a new one in the same `family_id`. **Reuse detection:** presenting a revoked token revokes the whole family. |
| Logout | Revokes the current refresh token and clears the cookie. "Logout all devices" revokes every token for the user. |
| CSRF | Cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`) require (a) an `Origin` in the CORS allowlist and (b) a custom header `X-Requested-With: LoundryWale`. Cross-site forms cannot set custom headers without a CORS preflight, which is denied. All other endpoints use Bearer tokens, which are not exposed to CSRF. |
| Password reset | Random token (hash stored, 30-min expiry, single use) emailed as a link. The response is always generic to prevent account enumeration. All refresh tokens are revoked on reset. |
| Account status | `is_active` / `deleted_at` checked at login, refresh and every authenticated request. |

### 5.2 Authorization (RBAC)
- `roles`, `permissions` and `role_permissions` tables. Each user has one role (`users.role_id`).
- Dependencies: `get_current_user`, `require_roles("admin", "super_admin")`, `require_permissions("orders:assign")`.
- **Object-level checks** in services: customers see only their own bookings, addresses and tickets. Staff see only orders assigned to them. Operators see only facility-stage orders.
- `super_admin` implicitly has every permission.

### 5.3 Platform hardening
- Strict CORS allowlist from `CORS_ORIGINS`, credentials enabled, no `*`.
- Security headers middleware: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS in production, and a restrictive CSP for API responses.
- Rate limiting (in-process sliding window, keyed by IP + route). Auth endpoints: 5–10 requests per minute. Defaults: 120 per minute. Redis-backed limiter recommended when scaling beyond one instance.
- SQL injection: ORM / bound parameters only. No string-built SQL.
- Upload validation: MIME sniffing via magic bytes, size ≤ 2 MB, images only, re-encoded name.
- Audit logs for admin actions, status changes, payment events, auth events (login success/failure, password reset).
- Startup validation: in `APP_ENV=production` the app refuses to start if any secret is missing, a default, or shorter than 32 chars, or if `CORS_ORIGINS` contains `*`.

## 6. Order state machine

```mermaid
stateDiagram-v2
    [*] --> booking_confirmed
    booking_confirmed --> pickup_assigned
    pickup_assigned --> picked_up
    picked_up --> received_at_facility
    received_at_facility --> inspection_in_progress
    inspection_in_progress --> washing
    inspection_in_progress --> ironing: iron-only orders
    washing --> drying
    drying --> ironing
    drying --> quality_check: no ironing required
    ironing --> quality_check
    quality_check --> ready_for_delivery
    quality_check --> washing: rework
    ready_for_delivery --> out_for_delivery
    out_for_delivery --> delivered
    out_for_delivery --> ready_for_delivery: delivery attempt failed
    booking_confirmed --> cancelled
    pickup_assigned --> cancelled
    picked_up --> cancelled: admin only
    received_at_facility --> cancelled: admin only
    delivered --> [*]
    cancelled --> [*]
```

`washing` covers both wet washing and dry cleaning (shown as "Washing / Dry Cleaning"). The operator records the method in a note.

| Actor | Allowed transitions |
|-------|---------------------|
| System (admin assigns pickup staff) | `booking_confirmed → pickup_assigned` |
| Delivery staff (assigned) | `pickup_assigned → picked_up`, `picked_up → received_at_facility`, `ready_for_delivery → out_for_delivery`, `out_for_delivery → delivered / ready_for_delivery` |
| Laundry operator | `received_at_facility → … → ready_for_delivery` (facility stages) |
| Customer | `booking_confirmed / pickup_assigned → cancelled` |
| Admin / Super admin | Any valid transition in the graph |

Each transition writes `order_status_history` (from, to, actor, note, timestamp) and `audit_logs`, and creates a customer notification.

## 7. Payments architecture (Razorpay, test mode)

```mermaid
sequenceDiagram
    participant C as Customer SPA
    participant B as FastAPI
    participant R as Razorpay
    C->>B: POST /payments/razorpay/order {order_id}
    B->>B: Recompute payable amount from DB
    B->>R: Create order (amount in paise, receipt)
    R-->>B: razorpay_order_id
    B-->>C: key_id, razorpay_order_id, amount
    C->>R: Checkout (card/UPI)
    R-->>C: payment_id, signature
    C->>B: POST /payments/razorpay/verify
    B->>B: HMAC-SHA256(order_id|payment_id, key_secret) == signature
    B-->>C: payment captured / failed
    R-->>B: Webhook payment.captured (X-Razorpay-Signature)
    B->>B: Verify HMAC, dedupe on event id (payment_events), update state
```

- Razorpay is called directly through `httpx`, so no extra SDK is needed. No card data ever touches the server.
- Idempotency: `payment_events.gateway_event_id` is unique, so duplicate webhooks are ignored.
- Refunds: admin initiates a refund, the backend calls the Razorpay Refund API, and `payments.status` moves to `refund_pending → refunded` once the webhook confirms.

## 8. Notifications & email
- `notifications` rows are created from domain events (booking created, status changed, payment captured, ticket replied).
- Email is sent with `smtplib` (STARTTLS) in FastAPI `BackgroundTasks`. If SMTP is not configured in development, emails are logged instead of sent.

## 9. File storage
Render's filesystem is ephemeral, so uploaded service images are stored **in MySQL** (`media_files` table, `MEDIUMBLOB`, ≤ 2 MB, validated). They are served from `GET /api/v1/media/{id}` with long-lived cache headers. This keeps uploads persistent without another cloud account. The storage layer is abstracted so S3/Cloudinary can be dropped in later.

## 10. Deployment architecture

| Component | Platform | Config |
|-----------|----------|--------|
| Backend | Render Web Service, root `backend`, `PYTHON_VERSION=3.12.x` | Build: `pip install -r requirements.txt`. Pre-deploy: `alembic upgrade head`. Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'` |
| Frontend | Vercel, root `frontend` | Build `npm run build`, output `dist`, `vercel.json` SPA rewrite + `/api` proxy |
| Database | Managed MySQL 8 (Aiven free tier recommended) | TLS required, automated daily backups, separate prod/dev databases |
| Secrets | Render/Vercel env vars | Never committed. `.env.example` files document the keys. |

Health: `GET /health` returns `{status, app, version, environment, database: "up"|"down", time}` (HTTP 200 if the DB is up, 503 otherwise), without connection details.

## 11. Testing strategy

| Level | Tooling | Scope |
|-------|---------|-------|
| Backend unit | pytest | Pricing engine, state machine, validators, hashing/JWT, coupon rules |
| Backend integration | pytest + TestClient + **separate MySQL DB `loundry_wale_test`** (tables recreated per session, transaction rollback per test) | Auth, RBAC, CRUD, booking + slot concurrency, orders, payments (signed fixtures), webhooks |
| Frontend unit/component | Vitest + React Testing Library + MSW-style axios mocks | Forms/validation, protected routes, calculator, booking wizard steps, dashboards, error handling |
| End-to-end | Playwright against local backend + seeded test DB | 11 core journeys (registration → payment verification) |
| Non-functional | Lighthouse, axe, manual responsive checks at 320/375/425/768/1024/1440 px | Performance, accessibility, responsive |
| CI | GitHub Actions | Backend tests with a MySQL 8 service, frontend tests + build |

Coverage target: ≥ 80 % for `services/` and `core/`.
