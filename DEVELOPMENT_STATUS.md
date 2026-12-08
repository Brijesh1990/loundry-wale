# Loundry Wale – Development Status

_Last updated: 2026-12-08_

## Phase overview

| Phase | Name | Status | Verification |
|-------|------|--------|--------------|
| 0 | Planning & requirements | ✅ Done | 5 specification documents in `docs/` |
| 1 | Project initialization | ✅ Done | See below |
| 2 | Public responsive frontend | ✅ Done | 22 Vitest tests, 0 lint warnings, live Chrome QA across 6 viewports (`docs/RESPONSIVE_DESIGN_REPORT.md`) |
| 3 | Database & MySQL integration | 🟡 Models, Alembic migration & seeder built; **live MySQL pending `.env`** | 33 InnoDB tables compile to MySQL 8 SQL; Alembic roundtrip verified; live MySQL test pending real credentials in `backend/.env` |
| 4 | Authentication & authorization | ✅ Implemented & unit/integration tested (**live MySQL re-run pending `.env`**) | 32 backend tests (`91%` coverage) + 31 frontend tests, 0 lint warnings |
| 5 | Service management & price calculator | ✅ Implemented & tested (**live MySQL re-run pending `.env`**) | 39 backend tests + 33 frontend tests, 0 lint warnings |
| 6 | Complete laundry booking system | ✅ Implemented & tested (**live MySQL re-run pending `.env`**) | 44 backend tests + 35 frontend tests, 0 lint warnings |
| 7 | Order management & live tracking | ✅ Implemented & tested (**live MySQL re-run pending `.env`**) | 46 backend tests + 38 frontend tests, 0 lint warnings |
| 8 | Payment gateway & coupons | ✅ Implemented & tested (**live MySQL + Razorpay sandbox keys pending `.env`**) | 50 backend tests + 42 frontend tests, 0 lint warnings |
| 9 | Admin & staff dashboards | ✅ Implemented & tested (**live MySQL re-run pending `.env`**) | 54 backend tests + 46 frontend tests, 0 lint warnings |
| 10 | Additional business features | ✅ Implemented & tested (**live MySQL & SMTP credentials pending `.env`**) | 57 backend tests + 49 frontend tests, 0 lint warnings |
| 11 | Testing (Backend, Frontend & Playwright E2E) | ✅ Completed (**live MySQL `TEST_DATABASE_URL` pending `.env`**) | 61 backend tests (`88%` cov), 53 frontend tests, 3 Playwright E2E/QA specs (all 11 workflows + 6 viewports + 0 console errors); see `TESTING_REPORT.md` |
| 12 | Security & production optimization | ✅ Completed | 65 backend tests, 55 frontend tests, 0 lint warnings, 0 >500 KB Vite warnings, -88.8% image payload, GZip + HTTP caching + SEO + reports (`SECURITY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `PRODUCTION_CHECKLIST.md`) |
| 13 | GitHub integration | ✅ Completed (`https://github.com/Brijesh1990/loundry-wale`) | GitHub Actions CI Run #4 (`2fedbe9`) **PASSED** (Backend + Frontend) |
| 14 | Backend deployment on Render | ✅ Live (`https://loundry-wale-api.onrender.com`, Free tier + TiDB Cloud Starter MySQL 8 TLS) | `GET /health` → `200 ok (db: up)`, `/docs` → `200`, Alembic 33 tables + catalog seeded |
| 15 | Frontend deployment on Vercel | ✅ Live (`https://loundry-wale.vercel.app`) | Ready (`main`); all public pages & SPA deep routes verified live with 0 404s |
| 16 | Environment configuration | ✅ Completed (`frontend/.env.example`, `backend/.env.example`, `docs/ENVIRONMENT_VARIABLES.md` & opt-in Razorpay test-card simulator flag `PAYMENT_TEST_SIMULATOR_ENABLED`) | Unit-tested in `test_env_and_vercel_config.py` & `test_payments_coupons.py` |
| 17 | Final production acceptance test | 🟡 Live public site, TiDB MySQL 8 + daily backups, auth cookies, CRUD, RBAC, validation, booking, tracking & live Visa Test-Card checkout (`ORD-261208-ZM47NV` → `Paid`, `dep-dcbqp5nlk1mc73fdg11g`) verified (`FINAL_ACCEPTANCE_REPORT.md`); **initial `SEED_SUPER_ADMIN_*` & optional `SMTP_*` pending on Render** | CI Run #5 (`8b90a35`) PASSED; Live Vercel + Render + Test-Card checks: 0 CORS/console errors |

## Phase 0 – Planning (done)
- `docs/REQUIREMENTS.md`: workflow, 5 roles, functional and non-functional requirements, business rules
- `docs/SYSTEM_ARCHITECTURE.md`: layered backend, frontend structure, auth/CSRF design, order state machine, payments flow, deployment, testing strategy
- `docs/DATABASE_DESIGN.md`: 24 required + 9 supporting tables, keys, indexes, transactions, seed plan
- `docs/API_DESIGN.md`: full REST contract by role
- `docs/DEVELOPMENT_ROADMAP.md`: phases, exit criteria, external dependencies

## Phase 1 – Initialization (done, verified 2026-12-05)
| Check | Result |
|-------|--------|
| Backend venv + dependencies installed (Python 3.14.7) | ✅ versions pinned in `backend/requirements.txt` |
| `pytest --cov=app` | ✅ 8 passed (health 200/503, no credential leakage, security headers, CORS allowlist, OpenAPI, production config validation) |
| `uvicorn app.main:app` live | ✅ `/health` → 503 `database: not_configured` (expected: no `.env` yet). `/docs` → 200 |
| Frontend scaffold (React 19.3, Vite 8.4, Tailwind 4.3) | ✅ |
| `npm test` (Vitest) | ✅ 5 passed |
| `npm run build` | ✅ |
| `npm run lint` (oxlint) | ✅ 0 warnings |
| Vite dev proxy `/api/v1/health` → FastAPI | ✅ verified live |
| Alembic configured (URL from env, naming convention) | ✅ (first migration in Phase 3) |

## Phase 2 – Public Responsive Frontend (done, verified 2026-12-05)
| Check | Result |
|-------|--------|
| 13 public pages (+ Forgot Password & 404) + 18 homepage sections | ✅ implemented with route-based code splitting (`React.lazy`) |
| Brand design system (`#123B56`, `#19B6A4`, `#FFCA66`, `#F7FAFC`, `#172B3A`) & bespoke photography | ✅ 10 local studio images + custom SVG logo |
| Animations (AOS: `fade-up`, `fade-right`, `fade-left`, `zoom-in`, `flip-up` + Framer Motion page/card/modal/drawer/step transitions) | ✅ respects `prefers-reduced-motion` |
| Validated forms (Indian phone, 6-digit pincode, strong password) + honest API integration (no fake booking success) | ✅ |
| `npm test` (Vitest + RTL) | ✅ 22 passed |
| `npm run lint` (oxlint) | ✅ 0 warnings, 0 errors |
| `npm run build` (Vite production bundle) | ✅ built in ~616ms |
| Live Chrome responsive QA at `320px`, `375px`, `425px`, `768px`, `1024px`, `1440px` | ✅ all 6 PASS (`docs/RESPONSIVE_DESIGN_REPORT.md`) |

## Phase 3 – Database Design & MySQL Integration (code complete; live MySQL verification pending `.env`)
| Check | Result |
|-------|--------|
| 33 SQLAlchemy 2.x models (24 required + 9 supporting, InnoDB `utf8mb4`, `DECIMAL(10,2)`, zero card storage) | ✅ verified in `tests/test_database.py` |
| Initial Alembic migration `20261205_0001` (`backend/alembic/versions/2026_12_05_0001_initial_schema.py`) | ✅ `alembic upgrade head --sql` emits valid MySQL 8 DDL (`EXIT=0`); upgrade/downgrade roundtrip passed |
| Database initializer (`app.scripts.init_db`) & idempotent seeder (`app.scripts.seed`) | ✅ tested idempotently via SQLite fallback |
| Live MySQL 8 connection (`init_db`, `alembic upgrade head`, `seed`, `/health -> 200 db: up`) | ⏳ **Pending:** `backend/.env` still holds template `USER:PASSWORD@HOST:3306/DATABASE` |

## Phase 4 – Authentication & Authorization (verified on SQLite test DB + Vitest; re-run on live MySQL pending `.env`)
| Check | Result |
|-------|--------|
| Backend Auth APIs (`/auth/register`, `/login`, `/refresh`, `/logout`, `/logout-all`, `/forgot-password`, `/reset-password`, `/me`, `/change-password`, `/users/me`, `/users/me/referral`) | ✅ Argon2id, PyJWT 15-min access tokens, rotating HttpOnly refresh cookies with reuse detection, CSRF origin/header checks, sliding-window rate limiting |
| RBAC dependencies (`get_current_user`, `require_roles`, `require_permissions`) for all 5 roles | ✅ verified across all 5 roles (`200`/`401`/`403`) |
| Backend `pytest --cov=app` | ✅ 32 passed, 1 skipped (live MySQL), `91%` coverage |
| Frontend Auth (`AuthContext`, in-memory JWT Axios auto-refresh interceptor, `ProtectedRoute`, `GuestOnlyRoute`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `ProfilePage`, role dashboards, auth-aware `Navbar`) | ✅ verified |
| Frontend `npm test` (Vitest + RTL) / `npm run lint` / `npm run build` | ✅ 31 passed / 0 warnings / built cleanly |

## Phase 5 – Service Management & Price Calculator (verified on SQLite test DB + Vitest; live MySQL pending `.env`)
| Check | Result |
|-------|--------|
| Public catalog (`/categories`, `/services`, `/services/{slug}`, `/media/{id}`, `/public/service-areas/check`) | ✅ |
| Authoritative server-side INR Price Calculator (`POST /api/v1/pricing/calculate`) with tamper rejection (`extra="forbid"`), express surcharge, free-delivery threshold, coupons & GST | ✅ verified in `tests/test_catalog_pricing.py` |
| Admin CRUD (`/admin/categories`, `/admin/services`, magic-byte `/image` upload, `/prices`) protected by `services:manage` RBAC + audit logs | ✅ |
| Frontend Dynamic Price Calculator (`/price-calculator`) + Admin Services & Pricing Console (`/admin/services`) | ✅ verified in `CatalogPricing.test.jsx` |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 39 passed (1 MySQL skipped) / 33 passed / 0 warnings / built cleanly |

## Phase 6 – Complete Laundry Booking System (verified on SQLite test DB + Vitest; live MySQL pending `.env`)
| Check | Result |
|-------|--------|
| Customer Indian Address Book CRUD (`/addresses`) with ownership enforcement & live pincode serviceability | ✅ |
| Pickup Slots API (`/slots`) + transactional `SELECT ... FOR UPDATE` slot capacity lock preventing double booking | ✅ |
| Idempotent Booking API (`POST /bookings` + `Idempotency-Key`), server-side pricing, coupon locking, linked `Order` + `OrderStatusHistory` + `Notification` + `AuditLog` | ✅ verified in `tests/test_bookings.py` |
| Cancellation rules (BR-7): allowed pre-pickup (releases slot & reverses coupon), blocked post-pickup (`400`) | ✅ |
| Live Customer Dashboard KPIs (`GET /customer/dashboard`) | ✅ |
| Frontend 6-step animated Booking Wizard (`/book`), Customer Dashboard (`/dashboard`), My Bookings (`/bookings`), Booking Detail + Cancel Modal (`/bookings/:id`), Address Book (`/addresses`) | ✅ verified in `Booking.test.jsx` |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 44 passed (1 MySQL skipped) / 35 passed / 0 warnings / built cleanly |

## Phase 7 – Order Management & Live Tracking (verified on SQLite test DB + Vitest; live MySQL pending `.env`)
| Check | Result |
|-------|--------|
| 13-status backend order state machine (`ALLOWED_TRANSITIONS`, `STAFF_TRANSITIONS`, `OPERATOR_TRANSITIONS`) + audit history & notifications | ✅ verified in `tests/test_orders.py` |
| Admin order search/filter, staff/operator assignment (`pickup`/`delivery`/`processing`), status updates & internal notes | ✅ |
| Delivery Staff portal APIs (task accept, field transitions, internal notes, COD collection, strict assignment isolation) | ✅ |
| Laundry Operator facility queue APIs (stage counts, inspection notes, washing/drying/ironing/QC/rework/ready transitions) | ✅ |
| Customer live tracking (`GET /orders/{id}/tracking`, auto-polling every 15s, internal notes hidden) & GST Invoice JSON/HTML | ✅ |
| Frontend: `OrderTrackingPage` (`/orders/:id/track`), `AdminOrdersPage` (`/admin/orders`), `AdminOrderDetailPage` (`/admin/orders/:id`), live `StaffDashboardPage` (`/staff`), live `OperatorDashboardPage` (`/operator`) | ✅ verified in `OrderTracking.test.jsx` |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 46 passed (1 MySQL skipped) / 38 passed / 0 warnings / built cleanly |

## Phase 8 – Payment Gateway & Coupons (verified on SQLite test DB + Vitest; live MySQL & Razorpay test keys pending `.env`)
| Check | Result |
|-------|--------|
| Razorpay integration (`services/razorpay_client.py` + `services/payment_service.py`): order creation in paise, non-prod `rzp_live_*` key guard, constant-time HMAC-SHA256 signature verification & payment capture | ✅ verified in `tests/test_payments_coupons.py` |
| Idempotent Razorpay Webhook (`POST /payments/razorpay/webhook`): HMAC verification, `gateway_event_id` deduplication, sensitive card/UPI/bank field stripping | ✅ |
| Cash on Delivery settlement (`POST /admin/payments/{id}/mark-paid`) & Full/Partial Refunds (`POST /admin/payments/{id}/refund`) with `payments:manage` RBAC + audit logs | ✅ |
| Coupon engine & Admin CRUD (`/public/offers`, `/coupons/validate`, `/admin/coupons`) with expiry, minimum order, global/per-user usage caps & `coupons:manage` RBAC | ✅ |
| Frontend: `PayOnlineButton` (Booking confirmation, Booking detail & Live tracking), `PaymentsPage` (`/payments`), `AdminPaymentsPage` (`/admin/payments`), `AdminCouponsPage` (`/admin/coupons`), live `OffersPage` | ✅ verified in `PaymentsCoupons.test.jsx` |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 50 passed (1 MySQL skipped) / 42 passed / 0 warnings / built cleanly |

## Phase 9 – Admin & Staff Dashboards (verified on SQLite test DB + Vitest; live MySQL pending `.env`)
| Check | Result |
|-------|--------|
| DB-driven Admin Analytics APIs (`/admin/dashboard/{summary,revenue,bookings,service-popularity,status-distribution,recent-activity}`) with `reports:view` RBAC | ✅ verified in `tests/test_admin_dashboards.py` |
| Customer Management (`/admin/customers`, detail modal, activate/deactivate + token revocation) & Staff Management (`/admin/staff` CRUD with `StaffProfile`, vehicle/pincodes & Super Admin guard for creating Admins) | ✅ |
| Bookings Register (`/admin/bookings`), Pickup Slot Generator & CRUD (`/admin/slots`, `/slots/generate`), Delivery Dispatch Desk, Reports with formula-safe CSV exports (`/admin/reports/{revenue,orders}`), Audit Logs & DB-backed sidebar views | ✅ |
| Frontend: Responsive 17-link `AdminLayout` sidebar + mobile drawer, Recharts `AdminDashboardPage` (Area/Bar/Horizontal-Bar/Pie charts + 6 KPIs + Recent Activity), `AdminCustomersPage`, `AdminStaffPage`, `AdminBookingsPage`, `AdminPickupsPage`, `AdminDeliveriesPage`, `AdminReportsPage`, `AdminReviewsPage`, `AdminTicketsPage`, `AdminSettingsPage` | ✅ verified in `AdminDashboards.test.jsx` |
| Enhanced Delivery Staff (`StaffDashboardPage`: pickup/delivery filter + refresh) & Laundry Operator (`OperatorDashboardPage`: 6 queue KPI cards + refresh) portals | ✅ |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 54 passed (1 MySQL skipped) / 46 passed / 0 warnings / built cleanly |

## Phase 10 – Additional Business Features (verified on SQLite test DB + Vitest; live MySQL & SMTP pending `.env`)
| Check | Result |
|-------|--------|
| Customer Reviews & Testimonials (`POST /orders/{id}/review` delivered-only + unique, `GET /reviews/me`, `GET /public/testimonials`, `PATCH /admin/reviews/{id}` moderation) | ✅ verified in `tests/test_engagement_features.py` |
| Support Tickets & Threaded Conversations (`/tickets`, `/tickets/{id}/messages`, `/admin/tickets`, internal staff notes hidden from customers, automatic admin & customer notifications) | ✅ |
| In-App Notification System (`/notifications`, `/unread-count`, `/read`, `/read-all`) + reusable `NotificationBell` dropdown in `PortalLayout` & `AdminLayout` | ✅ |
| Transactional SMTP Email Triggers (`services/email_service.py` wired into booking confirmation, cancellations, order milestones, verified payments, and support ticket replies; safe log fallback when `SMTP_HOST` is blank) | ✅ |
| Public Forms & Admin CMS (`/public/{settings,banners,faqs,testimonials,contact,newsletter}`, `/admin/{settings,service-areas,banners,faqs,contact-messages,newsletter-subscribers}`, Super Admin guard on critical pricing/tax settings) | ✅ |
| Frontend: `NotificationBell`, `SupportTicketsPage` (`/support`), post-delivery review form on `OrderTrackingPage`, upgraded `AdminReviewsPage`, `AdminTicketsPage`, and 5-tab `AdminSettingsPage` CMS | ✅ verified in `EngagementFeatures.test.jsx` |
| Backend `pytest` / Frontend `npm test` / `npm run lint` / `npm run build` | ✅ 57 passed (1 MySQL skipped) / 49 passed / 0 warnings / built cleanly |

## Phase 11 – Backend Testing, Frontend Testing & Playwright E2E (verified 2026-12-07; see `TESTING_REPORT.md`)
| Check | Result |
|-------|--------|
| Backend `pytest --cov=app` (incl. `test_qa_security_validation.py`: 422 validation, SQLi safety, HTML invoice XSS escaping, IDOR isolation, DB rollback consistency) | ✅ 61 passed, 1 skipped (live MySQL `TEST_DATABASE_URL`), **88% coverage** |
| Frontend `npm test` (`Vitest` + RTL, incl. `QaErrorsAndA11y.test.jsx`) & `npm run lint` (`oxlint`) | ✅ 53 passed (9 files) / 0 warnings / production build clean |
| Playwright E2E (`frontend/e2e/full-workflow.spec.js`): all **11 mandatory end-to-end workflows** in real Chrome against live FastAPI + React | ✅ PASSED (0 console errors, 0 page errors) |
| Playwright QA (`frontend/e2e/qa-responsive-a11y.spec.js`): 6 viewports (`320px`–`1440px`), 13 public routes, internal links, eager image load & accessibility landmarks | ✅ PASSED (0 overflow, 0 broken images, 0 broken links, 0 5xx) |
| QA bugs discovered & fixed | ✅ 5 bugs fixed (rider dropdown role mismatch, SQLAlchemy stale order assignments/history, StrictMode refresh deduplication + guest 401/429 noise, AdminLayout logo contrast, pytest outbound SMTP guard) |

## Phase 12 – Security & Production Optimization (verified 2026-12-07; see `SECURITY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `PRODUCTION_CHECKLIST.md`)
| Check | Result |
|---|---|
| Backend security hardening (`rate_limit.py` bounded memory + expanded limits, `security.py` headers + `no-store` private cache + sanitized `X-Request-ID` + HTML invoice CSP, `config.py` HTTPS prod validation, proxy-aware audit IPs, bounded search params) | ✅ verified in `tests/test_security_optimization.py` (65 passed, 1 live-MySQL skipped) |
| Backend performance (`GZipMiddleware`, `Cache-Control: public, max-age=60, stale-while-revalidate=300` on 8 public endpoints, 64 DB indexes audited across 33 tables, SQLAlchemy connection pool) | ✅ verified |
| Frontend optimization (Vite 8 Rolldown vendor chunking cutting entry JS `579.8 KB → 79.4 KB` with `0` >500 KB warnings; 10 studio JPGs compressed `6,820.5 KB → 766.0 KB` (`-88.8%`); 60s TTL public data cache/dedupe; `RouteMeta` dynamic SEO + JSON-LD + `robots.txt` + `sitemap.xml`; hardened `ErrorBoundary`) | ✅ 55 Vitest tests passed / `0` oxlint warnings / Playwright E2E green |

### Decisions made
- **PyJWT** instead of `python-jose` (actively maintained, as the spec allows).
- Monorepo root = this workspace (`d:\Loundary-Wale-app`). GitHub repo name will be `loundry-wale`.
- Same-origin `/api` proxy (Vite in dev, Vercel rewrite in prod) so refresh cookies stay first-party.
- Uploaded images are stored in MySQL (`media_files`) because Render's disk is ephemeral.

### Known notes
- Starlette prints a deprecation warning that suggests `httpx2` for `TestClient`. Harmless for now; to be revisited in Phase 11.
- Phase 2 frontend uses route-based code splitting (individual page chunks 1.4–23.7 kB); image WebP optimization is scheduled for Phase 12.

## Open items needed from the project owner
1. **MySQL access (Phase 3):** a MySQL user/password for the local `MySQL80` service that can create `loundry_wale` and `loundry_wale_test`. Put it in `backend/.env` yourself (`DATABASE_URL`, `TEST_DATABASE_URL`). Credentials should not be pasted into chat.
2. Razorpay test keys (Phase 8), SMTP (Phase 10), GitHub/Render/Vercel/cloud MySQL accounts (Phases 13–15).
