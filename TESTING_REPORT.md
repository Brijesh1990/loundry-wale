# Loundry Wale – Comprehensive Testing & QA Report

_Generated during Phase 11 QA Verification (2026-12-07)_

---

## 1. Executive Summary

| Test Layer | Tooling | Scope | Result |
|------------|---------|-------|--------|
| **Backend Unit & Integration** | `pytest` + `pytest-cov` (isolated SQLite test DB fallback; MySQL 8 supported via `TEST_DATABASE_URL`) | Auth, RBAC, Catalog, Pricing, Bookings, Slots, Order State Machine, Payments/HMAC/Webhooks, Coupons, Admin Analytics/CRUD, Reviews, Tickets, Notifications, CMS, Validation & Security | **61 passed, 1 skipped** (`88%` total coverage across 5,616 statements) |
| **Frontend Unit & Component** | `Vitest` + React Testing Library + `oxlint` | Public pages, Navigation, Auth/RBAC routes, Price Calculator, 6-step Booking Wizard, Live Tracking, Razorpay Checkout, Admin 17-item Sidebar & CRUD, Support/Reviews/Notifications, Error Handling & A11y | **53 passed** across **9 test files**; **0 lint warnings/errors** |
| **End-to-End (Browser)** | `Playwright` (headless Chrome against live FastAPI + live Vite React) | All **11 mandatory user/admin/staff/operator/payment workflows** + 6 responsive viewports + broken links + broken images + console error checks | **3 passed** (100% pass, **0** console errors, **0** uncaught page errors, **0** 5xx responses) |
| **Production Bundle** | `Vite 8` production build | Full SPA bundle + lazy route chunks | **Passed** cleanly |

---

## 2. Backend Testing (`pytest`)

### Test Suites Covered (10 files, 62 collected)
| File | Verified Areas | Status |
|------|----------------|--------|
| `backend/tests/test_health.py` | `/health`, `/api/v1/health`, security headers, CORS allowlist, OpenAPI, prod config validation, zero credential leaks | ✅ 8 passed |
| `backend/tests/test_database.py` | 33 InnoDB tables, decimal INR precision, zero card storage, Alembic MySQL 8 SQL compilation + upgrade/downgrade roundtrip, idempotent seeder | ✅ 6 passed, 1 skipped (live MySQL `TEST_DATABASE_URL`) |
| `backend/tests/test_auth.py` | Registration, login, Argon2id hashing, PyJWT verification, token rotation & family reuse detection, logout/logout-all, forgot/reset password, CSRF & rate limiting, 5-role RBAC | ✅ 18 passed |
| `backend/tests/test_catalog_pricing.py` | Public catalog, magic-byte image upload (`media_files`), authoritative server INR pricing, tamper rejection (`extra="forbid"`), admin CRUD | ✅ 7 passed |
| `backend/tests/test_bookings.py` | Indian address book, pickup slots, transactional slot capacity locking, idempotent `POST /bookings`, pre-pickup cancellation releasing slot & coupon, customer dashboard | ✅ 5 passed |
| `backend/tests/test_orders.py` | 13-status order state machine, admin dispatch, delivery staff pickup/delivery/COD workflows, laundry operator facility pipeline, live tracking & GST invoice | ✅ 2 passed |
| `backend/tests/test_payments_coupons.py` | Non-prod `rzp_live_*` block, Razorpay order creation, HMAC-SHA256 tamper rejection & capture, idempotent sanitized webhooks, COD settlement, refunds, coupon CRUD & public offers | ✅ 4 passed |
| `backend/tests/test_admin_dashboards.py` | DB-driven analytics (`summary`, `revenue`, `bookings`, `service-popularity`, `status-distribution`, `recent-activity`), customer management, staff CRUD + Super Admin guard, bulk slot generation, CSV report exports, audit logs | ✅ 4 passed |
| `backend/tests/test_engagement_features.py` | Delivered-only unique reviews + moderation + testimonials, support tickets + hidden internal notes + notifications + SMTP email triggers, Contact Us, Newsletter, Service Areas, Banners, FAQs, Settings | ✅ 3 passed |
| `backend/tests/test_qa_security_validation.py` | Structured `422 VALIDATION_ERROR` checks, SQL injection parameterization across 5 search endpoints, XSS escaping on printable HTML GST invoice, cross-customer IDOR isolation across 9 endpoints, state-machine jump rejection & atomic DB rollback consistency on cancellation | ✅ 4 passed |

### Coverage Summary
- **Total Backend Coverage:** **88%** (`5,616` statements, `668` missed — primarily live MySQL `init_db.py`, live MySQL SSL branch in `database.py`, and live Razorpay HTTP transport in `razorpay_client.py` which are skipped/stubbed offline).
- **Models & Core:** `100%` on all 33 SQLAlchemy models, `100%` on `core/exceptions.py`, `100%` on `api/v1/auth.py` and `api/v1/health.py`, `97%` on `middleware/security.py`, `95%` on `core/rate_limit.py`.

---

## 3. Frontend Testing (`Vitest` + React Testing Library)

| File | Verified Areas | Status |
|------|----------------|--------|
| `src/test/App.test.jsx` | Homepage 18 sections, all 13 public routes + 404, mobile navigation drawer, Schedule Pickup modal honesty, Indian pincode/phone/password form validation | ✅ 22 passed |
| `src/test/Auth.test.jsx` | ProtectedRoute redirects across all 5 portals, in-memory JWT storage (zero token in localStorage), admin redirect, expired-session banner, reset-password validation | ✅ 9 passed |
| `src/test/CatalogPricing.test.jsx` | Server-verified Price Calculator INR breakdown, Admin Services & Garment Pricing creation | ✅ 2 passed |
| `src/test/Booking.test.jsx` | 6-step Booking Wizard with `Idempotency-Key`, live Customer Dashboard KPIs | ✅ 2 passed |
| `src/test/OrderTracking.test.jsx` | Live order tracking timeline + GST invoice modal, Delivery Staff pickup advancement, Laundry Operator facility transition | ✅ 3 passed |
| `src/test/PaymentsCoupons.test.jsx` | Customer payment history, Razorpay Checkout + backend HMAC verification, Admin COD settlement & Refund modal, Coupon creation | ✅ 4 passed |
| `src/test/AdminDashboards.test.jsx` | All 17 Admin sidebar items + live Recharts dashboard KPIs, Customer profile modal, Delivery Staff onboarding, Bulk Slot generator & CSV export | ✅ 4 passed |
| `src/test/EngagementFeatures.test.jsx` | Support ticket creation + `NotificationBell` dropdown & mark-all-read, post-delivery 5-star review form, Admin review moderation & Business Settings save | ✅ 3 passed |
| `src/test/QaErrorsAndA11y.test.jsx` | Login `401` error alert, Price Calculator `500` failure without fake total, semantic landmarks (`banner`, `main`, `contentinfo`, single `h1`, labeled controls), 404 home link | ✅ 4 passed |

---

## 4. Playwright End-to-End Testing (Real Chrome Browser)

Executed against live FastAPI (`backend/app/scripts/run_e2e_server.py` on `:8009` with isolated seeded DB and real backend HMAC-SHA256 verification) and live Vite React (`:5179`).

### All 11 Mandatory Workflows (`frontend/e2e/full-workflow.spec.js`)
| # | Workflow | Verification Details | Result |
|---|----------|----------------------|--------|
| 1 | **Customer registration** | Submitted `/register` with Indian mobile & strong password → `POST /api/v1/auth/register` (`201`) → redirected to `/login?registered=1` | ✅ PASS |
| 2 | **Customer login** | Signed in on `/login` → `POST /api/v1/auth/login` (`200`) → loaded `/dashboard` with customer greeting & live KPIs | ✅ PASS |
| 3 | **Service selection** | Browsed `/services`, verified live categories & Dry Cleaning catalog | ✅ PASS |
| 4 | **Price calculation** | Selected Dry Cleaning → Formal Blazer on `/price-calculator` → `POST /api/v1/pricing/calculate` (`200`) rendered authoritative INR total | ✅ PASS |
| 5 | **Booking creation** | Completed all 6 steps of `/book` (items, saved Indian address `560034`, 2-hr pickup slot, Standard delivery, `WELCOME20` coupon, Online payment) → `POST /api/v1/bookings` (`201`) | ✅ PASS |
| 6 | **Admin login** | Signed in as Super Admin → loaded `/admin` Recharts Analytics Overview & 17-item sidebar | ✅ PASS |
| 7 | **Admin order assignment** | Opened order in `/admin/orders/:id` → assigned Delivery Staff (`pickup`) and Laundry Operator (`processing`) | ✅ PASS |
| 8 | **Operator processing** | Signed in as Laundry Operator on `/operator` → saved inspection notes → progressed through Inspection → Washing → Drying → Ironing → Quality Check → Ready for Delivery | ✅ PASS |
| 9 | **Delivery staff status update** | Signed in as Delivery Staff on `/staff` → accepted pickup → Picked Up → Received at Facility; after Admin delivery dispatch on `/admin/deliveries`, accepted delivery → Out for Delivery → Delivered | ✅ PASS |
| 10 | **Customer order tracking** | Signed back in as customer on `/orders/:id/track` → verified `Delivered` & `Paid` badges, opened GST Tax Invoice modal, and submitted a verified 5-star review | ✅ PASS |
| 11 | **Payment verification (test mode)** | Clicked `Pay Online` → `POST /api/v1/payments/razorpay/order` (`201`) → test-mode checkout computed real HMAC-SHA256 signature → `POST /api/v1/payments/razorpay/verify` (`200`) captured payment & updated order to `Paid` | ✅ PASS |

---

## 5. Additional QA Checks (`frontend/e2e/qa-responsive-a11y.spec.js`)

| QA Category | Verification | Result |
|-------------|--------------|--------|
| **Responsive Layout (6 Viewports)** | Verified `320px`, `375px`, `425px`, `768px`, `1024px`, `1440px` across `/`, `/services`, `/price-calculator`, `/contact`, `/login`: `scrollWidth <= innerWidth + 1` | ✅ PASS |
| **Browser Console & Runtime Errors** | Monitored `console.error`, `pageerror`, and `5xx` network responses across both full 11-workflow journey and responsive crawl | ✅ **0 errors** |
| **Broken Images** | Forced eager resolution of all `<img>` elements across all 6 viewports and verified `complete && naturalWidth > 0` | ✅ **0 broken images** |
| **Broken Links & Routes** | Crawled all 13 public routes plus every internal `<a href="/...">` on homepage & footer; verified zero 404 responses | ✅ **0 broken links** |
| **Accessibility Basics** | Verified `<header>`, `<main>`, `<footer>`, single `<h1>` per page, `html[lang="en-IN"]`, non-empty document titles, labeled inputs, and `role="alert"` error banners | ✅ PASS |
| **Load Performance** | Verified every public route loaded cleanly under local `< 5000ms` budget with route-based code splitting | ✅ PASS |
| **Security & DB Consistency** | Verified SQLi parameterization, HTML invoice XSS escaping, cross-customer IDOR rejection (`403`/`404`), and atomic slot/coupon release on cancellation | ✅ PASS |

---

## 6. Bugs Discovered & Fixed During Phase 11 QA

| Severity | Issue Discovered | Root Cause | Fix Applied |
|----------|------------------|------------|-------------|
| **High** | Admin Pickup Management (`/admin/pickups`) & Delivery Management (`/admin/deliveries`) rider dispatch dropdowns were empty | Filtered `staffOptions` by `s.role_code === 'delivery_staff'`, while backend `StaffOptionOut` serializes the field as `role` | Fixed filter in `AdminPickupsPage.jsx` & `AdminDeliveriesPage.jsx` to `(s.role || s.role_code) === 'delivery_staff'` (verified live in E2E Workflow 9) |
| **High** | Admin Order Detail did not immediately display newly assigned staff or status history right after `POST /assign` or `POST /status` | SQLAlchemy session uses `expire_on_commit=False`, leaving cached `order.assignments` and `order.status_history` stale after `db.commit()` | Added `db.expire(order, ["assignments", "status_history"])` after commit in `backend/app/services/order_service.py` (verified live in E2E Workflow 7) |
| **High** | React 19 `<StrictMode>` fired duplicate concurrent `POST /api/v1/auth/refresh` calls on reload (risking token-family reuse revocation) AND anonymous public visitors logged `401`/`429` console errors | `refreshSession()` had no in-flight deduplication and ran unconditionally even when no prior session existed | Added in-flight promise deduplication in `frontend/src/services/authService.js` and non-secret `lw_has_session` boolean hint in `AuthContext.jsx` (zero tokens stored in storage; eliminated all console 401/429 noise) |
| **Medium** | Admin sidebar brand wordmark rendered dark navy text on the dark navy `#123B56` sidebar background | `AdminLayout.jsx` passed `inverted` prop instead of `Logo`'s `variant="light"` prop | Changed to `<Logo variant="light" hideTaglineAtLg />` in `AdminLayout.jsx` |
| **Medium** | Running `pytest` while `SMTP_*` was populated in `backend/.env` attempted real outbound SMTP connections during unit tests | No autouse SMTP stub in `backend/tests/conftest.py` | Added autouse `_block_outbound_smtp_in_tests` fixture in `conftest.py` (pytest runtime improved from ~79s to ~30s) |

---

## 7. Honest Pending External Verifications

The following external-infrastructure checks depend on live third-party/host services and remain to be executed once credentials & services are active:
1. **Live MySQL 8 Test Suite (`TEST_DATABASE_URL`):** `test_live_mysql_schema_and_idempotent_seed` is currently skipped (`1 skipped`) because `TEST_DATABASE_URL` in `backend/.env` still holds template placeholders. Additionally, `check_database()` against the configured `DATABASE_URL` returned `down` (`OperationalError`), indicating the local MySQL database/credentials need initialization (`python -m app.scripts.init_db`, `alembic upgrade head`, `python -m app.scripts.seed`) before live MySQL verification.
2. **Live Razorpay Sandbox Checkout & Webhook Delivery:** Server-side HMAC-SHA256 verification and webhook reconciliation passed locally; live Razorpay API sandbox roundtrip requires valid Razorpay test credentials and a reachable webhook URL (e.g., staging on Render).
3. **Live SMTP Inbox Delivery:** Transactional email triggers are verified via unit test hooks; live inbox delivery check requires verifying against the configured SMTP provider.
