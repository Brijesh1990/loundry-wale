# Loundry Wale – Phase 17 Final Production Acceptance Report

_Generated: 2026-12-08 · Repository: https://github.com/Brijesh1990/loundry-wale_

---

## 1. Live Production Environment Summary

| Platform | Live Resource / URL | Verified State |
|---|---|---|
| **GitHub Repository** | https://github.com/Brijesh1990/loundry-wale | **Updated & Green** — Branch `main` at `8b90a35` (`20` commits); **Loundry Wale CI Run #5** (`pytest` + `oxlint` + `Vitest` + `vite build`) **PASSED** (`54s`) |
| **Frontend Hosting (Vercel)** | https://loundry-wale.vercel.app | **Live & Ready** — Hobby plan, HTTPS active, SPA routing (`vercel.json`), zero broken routes/links/images |
| **Backend Hosting (Render)** | https://loundry-wale-api.onrender.com | **Live** — Free tier, Singapore, deploy `dep-dcbqp5nlk1mc73fdg11g` (`8b90a35`), `PAYMENT_TEST_SIMULATOR_ENABLED=true` active |
| **Swagger API Docs** | https://loundry-wale-api.onrender.com/docs | **Live (`HTTP 200`)** — OAS 3.1 interactive documentation |
| **Health Endpoint** | https://loundry-wale-api.onrender.com/health | **Live (`HTTP 200`)** — `{"status":"ok","database":"up","environment":"production"}` (zero credential leakage) |
| **Cloud MySQL 8 (TiDB Cloud)** | `loundry-wale-db` (`10057488204353469426`, AWS Singapore) | **Active** — Starter `$0/mo`, TLS (`DB_SSL_REQUIRED=true`), schema `loundry_wale`, 33 InnoDB tables migrated (`20261205_0001`), catalog seeded; automated **Daily Backups (`18:00 UTC`, 1-day retention)** enabled by default |

---

## 2. Phase 17 Production Acceptance Checklist (Honest Verification Matrix)

> Legend: **Verified Live** = tested directly against deployed `loundry-wale.vercel.app` + `loundry-wale-api.onrender.com` + TiDB Cloud; **Verified in CI / Playwright E2E** = verified end-to-end across local real-Chrome + FastAPI + GitHub Actions CI, pending live Render env vars noted below.

### Frontend (`https://loundry-wale.vercel.app`)
- [x] **Homepage works** — Verified Live (`/` hero, trust highlights, 8 service cards, process steps, calculator CTA, FAQ, footer).
- [x] **All public pages work** — Verified Live across all 15 public routes (`/`, `/about`, `/services`, `/services/wash-and-fold`, `/pricing`, `/price-calculator`, `/how-it-works`, `/offers`, `/contact`, `/faq`, `/login`, `/register`, `/forgot-password`, `/privacy-policy`, `/terms`) plus SPA `/non-existent-route-qa` (`404` fallback page).
- [x] **Mobile navigation works** — Verified Live at `375×812`: zero horizontal overflow, mobile menu drawer opens/closes cleanly.
- [x] **Animations work** — Verified Live (AOS scroll reveals across homepage sections, Framer Motion modals/transitions; respects `prefers-reduced-motion`).
- [x] **Forms validate** — Verified Live (Homepage Pincode Checker rejects `1234`, resolves `560034` Bengaluru; `/contact` validates required fields; `/price-calculator` computes `₹337.48` from server; `/register` & `/book` enforce Indian mobile & pincode rules).
- [x] **Customer dashboard works** — Verified Live (`/dashboard` live KPIs, cross-origin HTTPS `POST /auth/refresh` session persistence on page reload, `/addresses` CRUD, `/bookings` cancel releasing slot).
- [~] **Admin dashboard works** — **Verified in CI & 11-Workflow Playwright E2E** (all 17 sidebar links, Recharts analytics, dispatch, reports). Live access on `/admin` blocked correctly by RBAC for non-admin accounts and awaits setting `SEED_SUPER_ADMIN_*` env vars on Render (`loundry-wale-api`) to seed the initial Super Admin login.
- [~] **Staff dashboard works** — **Verified in CI & 11-Workflow Playwright E2E** (`/staff` pickup/delivery & `/operator` 6-stage facility pipeline). Live portal onboarding on prod awaits initial Super Admin seed on Render.
- [x] **Booking workflow works** — Verified Live (`/book` 6-step booking `LW-261208-SGHRV5` / `ORD-261208-ZM47NV` and temporary booking `LW-261208-KZLLXK` + cancellation `200`).
- [x] **Order tracking works** — Verified Live (`/orders/1/track` 12-milestone timeline & GST Tax Invoice `INV-261208-ZM47NV` modal from TiDB MySQL).
- [x] **No broken links** — Verified Live across all header nav links, service category slugs, and footer links (`0` 404s).
- [x] **No major console errors** — Verified Live: **`0` console errors**, **`0` uncaught page errors**, **`0` CORS errors**, and **`9/9` (`/`) + `7/7` (`/services`)** images HTTP `200`/`304`.

### Backend (`https://loundry-wale-api.onrender.com`)
- [x] **FastAPI deployed** — Verified Live on Render Singapore.
- [x] **MySQL connected** — Verified Live (`database: "up"` on TiDB Cloud Starter MySQL 8 over TLS).
- [x] **Alembic migrations applied** — Verified Live (`Running upgrade -> 20261205_0001` creating 33 InnoDB tables; 8 services / 28 prices / 70 slots / 11 pincodes / 3 coupons / 5 FAQs / 12 settings seeded).
- [x] **Authentication works** — Verified Live (`POST /auth/register` `201`, `POST /auth/login` `200`, cross-origin HTTPS `POST /auth/refresh` `200`, `POST /auth/logout` `200`).
- [x] **RBAC works** — Verified Live: unauthenticated `GET /admin/dashboard/summary` returns `401 MISSING_TOKEN`, Customer attempts to visit `/admin`, `/staff`, `/operator` redirect cleanly via `ProtectedRoute`; full 5-role matrix verified in CI `test_auth.py`.
- [x] **CRUD operations work** — Verified Live (`/addresses` create/list/delete `201`/`200`/`204`; `/bookings` create/cancel `201`/`200`; admin catalog/staff/coupon CRUD verified in CI & Playwright E2E).
- [x] **Booking APIs work** — Verified Live (`POST /pricing/calculate`, `GET /slots`, `POST /bookings`, `POST /bookings/{id}/cancel`, `GET /customer/dashboard`).
- [x] **Order APIs work** — Verified Live (`GET /orders/{id}/tracking`, `GET /orders/{id}/invoice`; state machine transitions verified in CI & Playwright E2E).
- [x] **Payment verification works in test mode** — **Verified Live (`dep-dcbqp5nlk1mc73fdg11g`, commit `8b90a35` + `PAYMENT_TEST_SIMULATOR_ENABLED=true`)**: clicking `Pay Online (₹337.48)` on Order `ORD-261208-ZM47NV` opened `"Razorpay Test-Card Sandbox"` (`4111 1111 1111 1111`), verified HMAC-SHA256 (`POST /payments/razorpay/order` `201` → `/simulator/authorize` `200` → `/verify` `200`), updated status to `Paid`, and persisted receipt `pay_sim_7f2062eb9de1df50` on `/payments`. *(Swap to real `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` anytime on Render to switch to merchant checkout.)*
- [x] **API validation works** — Verified Live (`GET /public/service-areas/check?pincode=abc` returned structured HTTP `422 VALIDATION_ERROR`).
- [x] **Security checks pass** — Verified Live (`https://`, CORS allowlist, no leaked DB URLs, zero unexpected 500 tracebacks) + `SECURITY_AUDIT.md` & `test_security_optimization.py` (`74` backend tests pass in CI).

### Deployment
- [x] **GitHub repository updated** — `https://github.com/Brijesh1990/loundry-wale` (`main` at `8b90a35`, CI Run #5 green).
- [x] **Vercel frontend live** — `https://loundry-wale.vercel.app`.
- [x] **Render backend live** — `https://loundry-wale-api.onrender.com`.
- [x] **Environment variables configured** — Core production/DB/CORS/JWT/SSL vars live on Render & Vercel (`18` keys on Render; `2` public keys on Vercel); optional feature keys (`SEED_SUPER_ADMIN_*`, `PAYMENT_TEST_SIMULATOR_ENABLED`/`RAZORPAY_*`, `SMTP_*`) documented for operator activation.
- [x] **CORS working** — Verified Live across preflight `OPTIONS` + `GET`/`POST`/`DELETE` (`0` CORS errors).
- [x] **HTTPS working** — Verified Live across both Vercel and Render (`SameSite=None; Secure` cookies active).
- [x] **Database backups configured** — Verified Live on TiDB Cloud `loundry-wale-db`: automated **Daily** backups (`18:00 UTC`, `1-day` retention) enabled by default on Starter tier (custom schedule/longer retention requires paid spending limit).
- [x] **Health endpoint working** — Verified Live (`GET /health` → `200 ok`, `database: up`).
- [x] **Production logs reviewed** — Verified Live in Render Runtime Logs (`20–52 ms` latency on public endpoints, `0` unexpected `500` tracebacks).

---

## 3. All 12 Final Deliverables Index

1. **Complete source code:** Monorepo workspace (`frontend/`, `backend/`, `docs/`, `render.yaml`, `frontend/vercel.json`, `.github/workflows/ci.yml`).
2. **GitHub repository URL:** https://github.com/Brijesh1990/loundry-wale
3. **Live frontend URL:** https://loundry-wale.vercel.app
4. **Live backend URL:** https://loundry-wale-api.onrender.com (Health: `/health`)
5. **Swagger documentation URL:** https://loundry-wale-api.onrender.com/docs (ReDoc: `/redoc`, OpenAPI JSON: `/openapi.json`)
6. **Database schema:** [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) & [backend/alembic/versions/2026_12_05_0001_initial_schema.py](backend/alembic/versions/2026_12_05_0001_initial_schema.py) (33 InnoDB tables, 64 indexes/unique constraints)
7. **Environment variable documentation:** [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md), [backend/.env.example](backend/.env.example), and [frontend/.env.example](frontend/.env.example)
8. **Admin setup instructions:** [docs/ADMIN_AND_USER_GUIDE.md](docs/ADMIN_AND_USER_GUIDE.md)
9. **Customer usage instructions:** [docs/ADMIN_AND_USER_GUIDE.md](docs/ADMIN_AND_USER_GUIDE.md)
10. **Deployment guide:** [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)
11. **Testing report:** [TESTING_REPORT.md](TESTING_REPORT.md) + [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md)
12. **Security report:** [SECURITY_AUDIT.md](SECURITY_AUDIT.md)

---

## 4. Remaining User Configuration Actions (When Ready)

1. **Seed Initial Super Admin on Render Environment (`https://dashboard.render.com/web/srv-dcb6rv2vcj2c73c9fet0/env`):** Add `SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD`, and `SEED_SUPER_ADMIN_PHONE` directly in Render (note: saving local `backend/.env` does not sync to Render), click Save & wait for `Live`, verify login at `/admin`, then set `RUN_SEED_ON_STARTUP=false` and remove `SEED_SUPER_ADMIN_PASSWORD`.
2. **Optional Merchant Razorpay Keys:** Whenever you want live Razorpay popup Checkout instead of the Test-Card Sandbox, add `RAZORPAY_KEY_ID` (`rzp_test_...` / `rzp_live_...`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` on Render (and set `PAYMENT_TEST_SIMULATOR_ENABLED=false` before live keys).
3. **Optional Transactional Email:** Add `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` on Render.
