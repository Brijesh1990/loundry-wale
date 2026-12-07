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
- [ ] Verify `git status` and `.gitignore` exclude `.env`, `.env.*`, `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, and `*.db`.
- [ ] Confirm zero secrets, API keys, or real DB URLs exist anywhere in git history.
- [ ] Push repository to GitHub `loundry-wale`.

### B. Managed MySQL 8 Database (Phases 3 & 14)
- [ ] Provision managed MySQL 8 instance with SSL/TLS and automated daily backups enabled.
- [ ] Configure `DATABASE_URL` (and `TEST_DATABASE_URL` in CI/staging) with `DB_SSL_REQUIRED=true`.
- [ ] Run `alembic upgrade head` against production MySQL.
- [ ] Run idempotent `python -m app.scripts.seed` with secure `SEED_SUPER_ADMIN_EMAIL` / `SEED_SUPER_ADMIN_PASSWORD` / `SEED_SUPER_ADMIN_PHONE`, then remove seed password env vars after initial bootstrap.
- [ ] Verify live `test_live_mysql_schema_and_idempotent_seed` passes against MySQL 8.

### C. Backend Deployment on Render (Phase 14)
- [ ] Create Render Web Service pointing to root directory `backend`.
- [ ] Configure build command (`pip install -r requirements.txt`) and start command (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- [ ] Set all required production env vars (`APP_ENV=production`, distinct 64-hex `SECRET_KEY` & `JWT_SECRET_KEY`, `DATABASE_URL`, `DB_SSL_REQUIRED=true`, `FRONTEND_URL=https://...`, `CORS_ORIGINS=https://...`, `REFRESH_COOKIE_SECURE=true`, `RAZORPAY_*`, `SMTP_*`).
- [ ] Confirm `GET /health` returns HTTP `200` with `{"status": "ok", "database": "up"}`.
- [ ] Confirm `GET /docs` serves Swagger UI cleanly.

### D. Frontend Deployment on Vercel (Phase 15)
- [ ] Import GitHub `loundry-wale` repo with root directory `frontend`.
- [ ] Configure `vercel.json` with `/api/*` rewrite to Render backend + SPA fallback rewrite to `/index.html`.
- [ ] Set public frontend env vars only (`VITE_API_BASE_URL`, `VITE_APP_NAME=Loundry Wale`, `VITE_RAZORPAY_KEY_ID`). Never place private secrets in `VITE_*`.
- [ ] Verify HTTPS, same-origin refresh cookies, login, booking, live tracking, and mobile responsive navigation on the live Vercel URL.

### E. Payment Gateway & Email Verification (External Services)
- [ ] Configure Razorpay Test Mode keys first (`rzp_test_*`) and register webhook URL `https://<backend>/api/v1/payments/razorpay/webhook` with matching `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Complete end-to-end Razorpay test payment & webhook reconciliation on staging before switching to live keys.
- [ ] Verify live SMTP inbox delivery for password reset, booking confirmation, and order status updates.
