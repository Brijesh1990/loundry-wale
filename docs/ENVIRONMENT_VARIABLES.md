# Loundry Wale – Environment Variable Configuration (Phase 16)

All backend settings are loaded and strictly validated through Pydantic Settings ([backend/app/core/config.py](../backend/app/core/config.py)). Frontend variables are read at Vite build time exclusively from `VITE_*` public variables.

> **Security Rules:**
> - **Never commit real `.env` files** (excluded by [.gitignore](../.gitignore)).
> - **Use separate credentials** for local development, staging/test, and production.
> - **Generate secrets outside the application** using cryptographically secure randomness:
>   ```bash
>   python -c "import secrets; print(secrets.token_urlsafe(48))"
>   ```
> - **Never put private backend secrets in `VITE_*`** — every `VITE_*` value is compiled into the public browser bundle.

---

## 1. Frontend Environment Variables (`frontend/.env.example`)

| Variable | Required | Public? | Example | Purpose |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | Public | `https://your-backend-domain/api/v1` *(or `/api/v1` with proxy/rewrite)* | Base URL for Axios API client (`frontend/src/services/api.js`); trailing slashes are stripped automatically |
| `VITE_APP_NAME` | No | Public | `Loundry Wale` | Brand title used across document `<title>` tags |
| `VITE_RAZORPAY_KEY_ID` | Optional | Public | `your_public_test_key` | Public Razorpay Key ID (`rzp_test_*` in test mode); checkout also receives the authoritative public key from `POST /api/v1/payments/razorpay/order` |

---

## 2. Backend Environment Variables (`backend/.env.example`)

### Core & Secrets
| Variable | Required in Prod | Default (Dev) | Validation in `APP_ENV=production` |
|---|---|---|---|
| `APP_NAME` | No | `Loundry Wale` | Display name in OpenAPI & health endpoint |
| `APP_ENV` | **Yes** | `development` | Must be `production` in prod (`development` \| `test` \| `production`) |
| `LOG_LEVEL` | No | `INFO` | Python logging level (`INFO`, `WARNING`, `ERROR`) |
| `SECRET_KEY` | **Yes** | dev placeholder | **Fail-fast:** ≥ 32 chars, non-placeholder, must differ from `JWT_SECRET_KEY` |
| `JWT_SECRET_KEY` | **Yes** | dev placeholder | **Fail-fast:** ≥ 32 chars, non-placeholder, must differ from `SECRET_KEY` |
| `JWT_ALGORITHM` | No | `HS256` | Restricted to `HS256`, `HS384`, or `HS512` (rejects `none`) |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | No | `15` | Bounded `1..120` minutes |
| `JWT_REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Bounded `1..60` days |

### Database (Managed MySQL 8)
| Variable | Required in Prod | Default (Dev) | Validation / Notes |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | `""` | **Fail-fast:** required, cannot contain `USER:PASSWORD@HOST` placeholder; `mysql://` auto-normalized to `mysql+pymysql://` |
| `TEST_DATABASE_URL` | No (CI/QA) | `""` | Separate MySQL database for live MySQL integration tests |
| `DB_SSL_REQUIRED` | Recommended (`true`) | `false` | Enables strict `ssl.CERT_REQUIRED` + `check_hostname=True` (`TLSv1.2+`) |
| `DB_SSL_CA` | Optional | `""` | Path to CA cert (e.g. `/etc/secrets/ca.pem`) **or** inline PEM certificate text |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` / `DB_POOL_RECYCLE_SECONDS` | No | `5` / `10` / `280` | SQLAlchemy connection pool tuning with `pool_pre_ping=True` |

### Web, CORS & Refresh Cookies
| Variable | Required in Prod | Default (Dev) | Validation in `APP_ENV=production` |
|---|---|---|---|
| `FRONTEND_URL` | **Yes** | `http://localhost:5173` | **Fail-fast:** must start with `https://` (used for password reset links) |
| `CORS_ORIGINS` | **Yes** | localhost origins | **Fail-fast:** comma-separated explicit `https://` origins; wildcard `*` rejected |
| `REFRESH_COOKIE_SECURE` | **Yes** (`true`) | `false` | **Fail-fast:** must be `true` in production (and whenever `SameSite=none`) |
| `REFRESH_COOKIE_SAMESITE` | No | `lax` | Use `lax` with same-origin Vercel `/api` rewrite; use `none` for direct cross-origin Vercel → Render calls |

### Payments (Razorpay)
| Variable | Required in Prod | Notes |
|---|---|---|
| `RAZORPAY_KEY_ID` | For online payments | Non-production environments block `rzp_live_*` keys at runtime |
| `RAZORPAY_KEY_SECRET` | When Key ID set | **Fail-fast:** required & non-placeholder if `RAZORPAY_KEY_ID` is set; used for HMAC-SHA256 verification |
| `RAZORPAY_WEBHOOK_SECRET` | For webhooks | Verifies `X-Razorpay-Signature` header on `/api/v1/payments/razorpay/webhook` |
| `PAYMENT_TEST_SIMULATOR_ENABLED` | Optional (`false`) | Opt-in Razorpay Test-Card Sandbox (`Visa 4111...1111` success/decline) verified via backend HMAC-SHA256 when `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset; blocked alongside `rzp_live_*` keys |

### Transactional Email (SMTP)
| Variable | Required in Prod | Default | Notes |
|---|---|---|---|
| `SMTP_HOST` | For email | `""` | Safe log fallback when unset in dev |
| `SMTP_PORT` | No | `587` | Standard STARTTLS port |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | For email | `""` | Provider SMTP credentials |
| `SMTP_FROM_EMAIL` | When `SMTP_HOST` set | `""` | **Fail-fast:** required in production if `SMTP_HOST` is configured |
| `SMTP_USE_TLS` | No | `true` | Uses STARTTLS |

### Deployment Bootstrap Flags (Render)
| Variable | Default | Notes |
|---|---|---|
| `RUN_MIGRATIONS_ON_STARTUP` | `false` (`true` in `render.yaml`) | Runs `alembic upgrade head` before starting Uvicorn |
| `RUN_SEED_ON_STARTUP` | `false` | Set `true` for initial deploy only, then revert to `false` |
| `SEED_SUPER_ADMIN_EMAIL` / `_PASSWORD` / `_PHONE` | `""` | Used once by `python -m app.scripts.seed`; remove password env var after bootstrap |
