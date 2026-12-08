# Loundry Wale – Production Readiness Checklist

_Phase 12 Pre-Deployment Gate (2026-12-07)_

---

## 1. Application Code & Quality Gates (Verified Locally)

- [x] **Backend Unit & Integration Tests (`pytest`):** All suites green across auth, RBAC, catalog, pricing, bookings, 13-state order pipeline, Razorpay HMAC/webhooks, coupons, admin analytics/CRUD, reviews, tickets, notifications, CMS, security & caching.
- [x] **Frontend Unit & Component Tests (`Vitest` + RTL):** All test suites green including error boundaries, API error handling, accessibility landmarks, and route SEO metadata.
- [x] **Static Linting (`oxlint`):** `0` errors and `0` warnings across the entire frontend codebase.
- [x] **Playwright Browser E2E (Real Chrome):** All 11 mandatory workflows verified end-to-end against live FastAPI + React with `0` console errors, `0` uncaught page errors, and `0` 5xx responses.
- [x] **Responsive & Asset QA:** Verified across `320px`, `375px`, `425px`, `768px`, `1024px`, and `1440px` with `0` horizontal overflow, `0` broken images, and `0` broken internal links.
- [x] **Production Bundle Optimization:** Vite 8 Rolldown chunk splitting active (`0` >500 KB warnings), images compressed by `88.8%` (`6.82 MB` → `766 KB`).
- [x] **Security Hardening:** Strict CORS, full security headers + HSTS + CSP, default `Cache-Control: no-store` on private APIs, bounded-memory rate limiting, parameterized ORM queries, HTML invoice XSS escaping, CSV formula neutralization, and production env startup validation.
- [x] **SEO & Discoverability:** Dynamic per-route meta descriptions & Open Graph tags, JSON-LD `DryCleaningOrLaundry` schema, `robots.txt`, `sitemap.xml`, and `noindex,nofollow` on private/admin portals.

---

## 2. Environment & Infrastructure Gates (Required in Phases 13–17)

### A. Source Control (Phase 13 – GitHub `loundry-wale`)
- [x] Verify `git status` and `.gitignore` exclude `.env`, `.env.*`, `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, and `*.db`.
- [x] Confirm zero secrets, API keys, or real DB URLs exist anywhere in git history.
- [x] Push repository to GitHub (`https://github.com/Brijesh1990/loundry-wale`) with passing GitHub Actions CI.

### B. Managed MySQL 8 Database (Phases 3 & 14)
- [x] Provision managed MySQL 8 instance with SSL/TLS (`TiDB Cloud Starter` `loundry-wale-db`, Singapore `ap-southeast-1`, MySQL 8 compatible TLS) and automated Daily backups (`18:00 UTC`, 1-day retention).
- [x] Configure `DATABASE_URL` with `DB_SSL_REQUIRED=true` on Render.
- [x] Run `alembic upgrade head` against production MySQL (33 InnoDB tables created).
- [x] Run idempotent `python -m app.scripts.seed` (5 roles, 14 permissions, 8 categories, 8 services, 28 INR prices, 70 pickup slots, 11 pincodes, 3 coupons, 12 settings, 5 FAQs, 1 banner).
- [ ] Add `SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD`, `SEED_SUPER_ADMIN_PHONE` on Render for initial Super Admin login, verify `/admin`, then set `RUN_SEED_ON_STARTUP=false` and remove seed password env var.

### C. Backend Deployment on Render (Phase 14)
- [x] Create Render Web Service (`loundry-wale-api`, Free tier, Singapore) pointing to root directory `backend`.
- [x] Configure build command (`pip install --upgrade pip && pip install -r requirements.txt`) and start command (`python -m app.scripts.render_start`).
- [x] Set required security & CORS env vars (`APP_ENV=production`, distinct `SECRET_KEY` & `JWT_SECRET_KEY`, `DATABASE_URL`, `DB_SSL_REQUIRED=true`, `FRONTEND_URL`, `CORS_ORIGINS`, `REFRESH_COOKIE_SECURE=true`, `REFRESH_COOKIE_SAMESITE=none`).
- [x] Confirm `GET /health` returns HTTP `200` with `{"status": "ok", "database": "up"}` (`https://loundry-wale-api.onrender.com/health`).
- [x] Confirm `GET /docs` serves Swagger UI cleanly (`https://loundry-wale-api.onrender.com/docs`).
- [x] Review runtime production logs (`20–52 ms` responses, `0` unexpected 500 tracebacks).
- [x] Trigger **Manual Deploy → Deploy latest commit** (`8b90a35`, deploy `dep-dcbqp5nlk1mc73fdg11g`) on Render to include the Razorpay Test-Card Sandbox backend.

### D. Frontend Deployment on Vercel (Phase 15)
- [x] Import GitHub `Brijesh1990/loundry-wale` repo with root directory `frontend` (`https://loundry-wale.vercel.app`).
- [x] Configure `vercel.json` with SPA fallback rewrite to `/index.html`, immutable asset caching, and security headers.
- [x] Set public frontend env vars only (`VITE_API_BASE_URL`, `VITE_APP_NAME=Loundry Wale`). Never place private secrets in `VITE_*`.
- [x] Verify HTTPS, cross-origin refresh cookies across reload, live booking, live tracking, GST invoice, and `375x812` mobile navigation on the live Vercel URL.

### E. Payment Gateway & Email Verification (External Services)
- [x] Enable `PAYMENT_TEST_SIMULATOR_ENABLED=true` on Render for **Razorpay Test-Card Sandbox** (`Visa 4111 1111 1111 1111` / Decline) *(swap to real `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + webhook `/api/v1/payments/razorpay/webhook` when onboarding merchant KYC)*.
- [x] Complete live online payment test & verify `Paid` order status (`ORD-261208-ZM47NV`, `pay_sim_7f2062eb9de1df50`) on `https://loundry-wale.vercel.app`.
- [ ] Configure `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` on Render and verify live inbox email delivery.
