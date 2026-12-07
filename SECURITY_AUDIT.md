# Loundry Wale – Security Audit Report

_Phase 12 Security Review & Hardening Audit (2026-12-07)_

---

## 1. Executive Summary

A full-stack security review was performed across the FastAPI backend (`backend/app`), SQLAlchemy 2.x data layer, React 19 frontend (`frontend/src`), payment/webhook handlers, and environment configuration. All high- and medium-severity security findings discovered during Phases 11–12 have been remediated and locked down with automated regression tests (`backend/tests/test_security_optimization.py`, `backend/tests/test_qa_security_validation.py`, `backend/tests/test_auth.py`, `backend/tests/test_payments_coupons.py`).

| Domain | Status | Primary Controls |
|---|---|---|
| **CORS & Origin Policy** | ✅ Verified | Explicit allowlist (`CORS_ORIGINS`), credentials-enabled, no wildcard `*`, HTTPS-enforced in production (`Settings._validate_production`) |
| **HTTP Security Headers** | ✅ Hardened | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, `X-Permitted-Cross-Domain-Policies`, strict CSP, production HSTS (`preload`), default `Cache-Control: no-store` on private `/api/*` |
| **Authentication & Sessions** | ✅ Verified | Argon2id password hashing, 15-min HS256 PyJWT access tokens held in JS memory only (zero `localStorage` tokens), rotating `HttpOnly`/`SameSite`/`Secure` refresh cookies with token-family reuse detection & full revocation |
| **CSRF Protection** | ✅ Verified | `require_csrf_protection` checks `Origin`/`Referer` allowlist + `X-Requested-With` on cookie-authenticated refresh/logout endpoints |
| **Authorization (RBAC & IDOR)** | ✅ Verified | 5-role RBAC (`super_admin`, `admin`, `customer`, `delivery_staff`, `laundry_operator`), granular permission checks (`require_permissions`), Super Admin guards for Admin creation & critical tax/pricing settings, strict ownership checks across 9 customer/staff endpoints |
| **Input Validation & Injection** | ✅ Hardened | Strict Pydantic v2 schemas (`extra="forbid"` on pricing/booking), bounded `max_length=100` on all search query params, parameterized SQLAlchemy ORM queries across all repositories, `X-Request-ID` regex sanitization (`^[A-Za-z0-9._-]{1,64}$`), proxy-safe `client_ip()` clamped to 45 chars |
| **XSS & Formula Injection** | ✅ Hardened | HTML GST invoices escape all customer/item fields via `html.escape()` + `script-src 'none'` CSP; CSV report exports neutralize leading `=`, `+`, `-`, `@` spreadsheet formula characters |
| **Rate Limiting & DoS Protection** | ✅ Hardened | Thread-safe `SlidingWindowRateLimiter` with bounded memory cap (`MAX_BUCKETS=10,000` + periodic stale-key pruning) protecting auth, forgot/reset/change password, booking creation, pricing calculation, Razorpay order/verify, coupon validation, contact, and newsletter endpoints |
| **Payment & Sensitive Data Protection** | ✅ Verified | Server-side INR calculation & paise conversion, non-production `rzp_live_*` key block, constant-time `hmac.compare_digest` HMAC-SHA256 verification on checkout & webhooks, idempotent `gateway_event_id` deduplication, card/UPI/bank field stripping before DB persistence, zero raw card data columns |
| **Audit Logging & Safe Errors** | ✅ Verified | Immutable `audit_logs` on auth, bookings, status transitions, assignments, payments, refunds, staff/customer status changes, reviews, tickets & CMS writes; global exception handler returns sanitized JSON without stack traces or DB credentials |

---

## 2. Phase 12 Security Hardening Applied

1. **Bounded-Memory Rate Limiter & Expanded Endpoint Coverage** ([rate_limit.py](file:///d:/Loundary-Wale-app/backend/app/core/rate_limit.py)):
   - Added periodic stale-bucket eviction and a hard `MAX_BUCKETS = 10_000` LRU cap to prevent worker RAM exhaustion under spoofed `X-Forwarded-For` floods.
   - Sanitized `client_ip(request)` with character allowlisting (`[0-9A-Fa-f:.]`) and 45-character truncation to safely fit `VARCHAR(45)` `ip_address` columns.
   - Added rate limits on `POST /api/v1/auth/change-password` (`10/min`), `POST /api/v1/bookings` (`20/min`), `POST /api/v1/pricing/calculate` (`60/min`), `POST /api/v1/payments/razorpay/order` (`20/min`), `POST /api/v1/payments/razorpay/verify` (`20/min`), and `POST /api/v1/coupons/validate` (`30/min`).
2. **Proxy-Aware Audit IP Normalization** ([admin_ops.py](file:///d:/Loundary-Wale-app/backend/app/api/v1/admin_ops.py), [engagement.py](file:///d:/Loundary-Wale-app/backend/app/api/v1/engagement.py)):
   - Replaced local `request.client.host` helpers with the shared sanitized `client_ip(request)` utility so Render/Vercel reverse-proxy deployments record true client IPs in `audit_logs`.
3. **Defense-in-Depth HTTP Headers & Request ID Sanitization** ([security.py](file:///d:/Loundary-Wale-app/backend/app/middleware/security.py)):
   - Added `X-Permitted-Cross-Domain-Policies: none`, `Cross-Origin-Resource-Policy: same-site` (`cross-origin` on `/api/v1/media/`), and `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` in production.
   - Enforced default `Cache-Control: no-store` on all `/api/*` endpoints unless explicitly marked public, preventing proxies/CDNs from caching private user/payment responses.
   - Validated incoming `X-Request-ID` against `^[A-Za-z0-9._-]{1,64}$` to block log forging and header injection.
   - Applied a dedicated script-disabled CSP (`default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; object-src 'none'; frame-ancestors 'none'`) to HTML GST invoices.
4. **Strict Production Startup Validation** ([config.py](file:///d:/Loundary-Wale-app/backend/app/core/config.py)):
   - Extended `Settings._validate_production` to require `https://` on `FRONTEND_URL` and all `CORS_ORIGINS` when `APP_ENV=production` (preventing password-reset links from pointing to `http://localhost` or insecure origins).
5. **Search Query Parameter Bounds** ([admin_ops.py](file:///d:/Loundary-Wale-app/backend/app/api/v1/admin_ops.py)):
   - Enforced `max_length=100` on `q` across `/admin/customers`, `/admin/staff`, and `/admin/bookings`.
6. **Frontend Secret Hygiene & Crawler Isolation**:
   - Verified zero backend secrets exist in `frontend/.env.example` or any `VITE_*` reference (`VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_RAZORPAY_KEY_ID` public test key only).
   - Configured `robots.txt` and dynamic `RouteMeta` (`noindex,nofollow`) so authenticated portals (`/admin/*`, `/dashboard`, `/bookings`, `/orders`, `/payments`, `/staff`, `/operator`) are excluded from search-engine indexing.

---

## 3. OWASP Top 10 Coverage Matrix

| OWASP Risk | Control Implemented | Automated Verification |
|---|---|---|
| **A01 Broken Access Control** | Role & permission dependencies (`require_roles`, `require_permissions`), ownership checks on bookings/orders/addresses/tickets/notifications | `test_auth.py`, `test_qa_security_validation.py` (9-endpoint IDOR test) |
| **A02 Cryptographic Failures** | Argon2id hashing, SHA-256 hashed refresh/reset tokens in DB, HMAC-SHA256 Razorpay verification, TLS/HSTS + MySQL SSL support (`DB_SSL_REQUIRED`, `DB_SSL_CA`) | `test_auth.py`, `test_payments_coupons.py`, `test_health.py` |
| **A03 Injection** | SQLAlchemy ORM parameterized queries, Pydantic v2 validation, HTML escaping, CSV formula sanitization | `test_qa_security_validation.py` (5-endpoint SQLi + invoice XSS test) |
| **A04 Insecure Design** | Server-side INR pricing (`extra="forbid"`), transactional slot locking (`FOR UPDATE`), idempotent bookings & webhooks, 13-state order machine | `test_catalog_pricing.py`, `test_bookings.py`, `test_orders.py` |
| **A05 Security Misconfiguration** | Startup validation blocking weak secrets, wildcard CORS, HTTP origins, or insecure cookies in `APP_ENV=production`; defensive headers | `test_health.py`, `test_security_optimization.py` |
| **A06 Vulnerable Components** | Pinned `requirements.txt` & `package-lock.json`; `npm audit` reported `0` vulnerabilities | Verified during Phase 11 |
| **A07 Auth Failures** | Brute-force rate limits, token rotation with reuse detection, non-enumerating `/forgot-password`, password complexity rules | `test_auth.py` |
| **A08 Integrity Failures** | Magic-byte image validation (`PNG`/`JPEG`/`WEBP`, ≤2 MB), Razorpay HMAC verification, immutable audit logs | `test_catalog_pricing.py`, `test_payments_coupons.py` |
| **A09 Logging & Monitoring** | Structured request logging with sanitized `X-Request-ID`, latency ms, and DB `audit_logs`; zero secrets or passwords logged | `test_security_optimization.py`, `test_admin_dashboards.py` |
| **A10 SSRF** | Backend makes outbound HTTP calls exclusively to fixed Razorpay API base (`https://api.razorpay.com/v1`) — zero user-controlled outbound URLs | Code review (`razorpay_client.py`) |

---

## 4. Residual Operational Recommendations (Pre-Production)

1. **Multi-worker Rate Limiting:** The built-in `SlidingWindowRateLimiter` protects single-process deployments cleanly; if horizontally scaling Render beyond 1 worker/instance, back rate limits with Redis or Cloudflare WAF rules.
2. **Managed MySQL TLS:** Set `DB_SSL_REQUIRED=true` (and `DB_SSL_CA` if your managed MySQL provider requires a custom CA) in Render production environment variables.
3. **Production Secret Generation:** Generate distinct 64-byte random hex secrets for `SECRET_KEY` and `JWT_SECRET_KEY` via `python -c "import secrets; print(secrets.token_hex(32))"`.
