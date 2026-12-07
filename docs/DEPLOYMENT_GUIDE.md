# Loundry Wale – Production Deployment Guide

_Covers Phase 14 (Backend on Render + Managed MySQL 8). Vercel frontend (Phase 15) and Environment reference (Phase 16) sections will be expanded as those phases complete._

---

## 1. Managed Cloud MySQL 8 Database (Prerequisite)

Render's local container filesystem is **ephemeral** — all database tables and uploaded service images (`media_files`) persist in Managed Cloud MySQL 8 with TLS/SSL and automated daily backups.

### Recommended Managed MySQL 8 Providers
- **TiDB Cloud Serverless (MySQL 8 compatible, built-in TLS, Singapore region)**
- **Aiven for MySQL 8 (SSL/TLS + automated backups, Singapore/Mumbai)**
- **AWS RDS for MySQL 8 / DigitalOcean Managed MySQL 8**

### Database Setup Checklist
1. Create a MySQL 8 database named `loundry_wale` (`utf8mb4` / `utf8mb4_unicode_ci`).
2. Create a dedicated least-privilege application user for `loundry_wale`.
3. Enable **TLS / SSL** and **Automated Daily Backups** in your provider console.
4. Build your SQLAlchemy connection URL (URL-encode special characters like `@`, `#`, `%` in the password):
   ```text
   mysql+pymysql://<USER>:<URL_ENCODED_PASSWORD>@<HOST>:<PORT>/loundry_wale
   ```
   *(If your provider supplies `mysql://...`, Loundry Wale automatically normalizes it to `mysql+pymysql://...`.)*
5. If your provider uses a custom CA certificate (e.g. Aiven / AWS RDS):
   - Either upload the CA file as a **Render Secret File** (e.g. `/etc/secrets/ca.pem`) and set `DB_SSL_CA=/etc/secrets/ca.pem`, **or**
   - Paste the PEM contents directly into `DB_SSL_CA` (single-line with `\n` or multi-line).
   - If your provider uses a public root CA trusted by Linux (e.g. TiDB Cloud), leave `DB_SSL_CA` blank and keep `DB_SSL_REQUIRED=true`.

---

## 2. Backend Deployment on Render (Phase 14)

### Option A: One-Click Blueprint via `render.yaml` (Recommended)
1. Push your latest `main` branch to GitHub (`https://github.com/Brijesh1990/loundry-wale`).
2. In the **Render Dashboard**, click **New + → Blueprint**.
3. Connect the GitHub repository **`Brijesh1990/loundry-wale`** — Render detects [render.yaml](../render.yaml) automatically.
4. Fill in the prompted `sync: false` environment variables (secrets are never stored in Git):
   - `DATABASE_URL` → your Managed MySQL 8 URL
   - `DB_SSL_CA` → optional CA path or inline PEM (leave blank if using OS trust store)
   - `FRONTEND_URL` → `https://<your-vercel-domain>.vercel.app` (must use `https://`)
   - `CORS_ORIGINS` → `https://<your-vercel-domain>.vercel.app` (comma-separated explicit `https://` origins; no `*`)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` → start with **Test Mode** (`rzp_test_*`)
   - `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`
   - For first deploy only: set `RUN_SEED_ON_STARTUP=true` along with `SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD`, `SEED_SUPER_ADMIN_PHONE`.
5. Click **Apply** to deploy `loundry-wale-api`.

### Option B: Manual Render Web Service Configuration
If creating the service manually instead of using Blueprint:

| Setting | Value |
|---|---|
| **Repository** | `https://github.com/Brijesh1990/loundry-wale` |
| **Branch** | `main` |
| **Root Directory** | `backend` |
| **Runtime** | `Python 3` (`PYTHON_VERSION=3.12.11`) |
| **Region** | `Singapore` (closest to India) |
| **Build Command** | `pip install --upgrade pip && pip install -r requirements.txt` |
| **Start Command (with auto-migrations)** | `python -m app.scripts.render_start` |
| **Start Command (direct Uvicorn alternative)** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'` |
| **Health Check Path** | `/health` |

> **Important (First Deploy Bootstrap):**
> 1. On the first deploy, set `RUN_MIGRATIONS_ON_STARTUP=true` and `RUN_SEED_ON_STARTUP=true` (plus `SEED_SUPER_ADMIN_*`).
> 2. Once `/health` returns `200` and Super Admin login succeeds, set `RUN_SEED_ON_STARTUP=false` and remove `SEED_SUPER_ADMIN_PASSWORD` from Render Environment Variables.
> 3. `SECRET_KEY` and `JWT_SECRET_KEY` must be **two distinct** random secrets (≥ 32 chars each). Generate them offline via:
>    ```bash
>    python -c "import secrets; print(secrets.token_hex(32))"
>    ```

---

## 3. Post-Deployment Verification (Phase 14 Tasks 12–16)

Once Render shows the service as **Live** (e.g. `https://loundry-wale-api.onrender.com`), run the built-in smoke verifier from your machine:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1

# Public health, security headers, Swagger/OpenAPI, CORS & MySQL catalog queries:
python -m app.scripts.verify_deployment `
  --base-url https://loundry-wale-api.onrender.com `
  --frontend-origin https://your-frontend-domain.vercel.app

# Optional: include authenticated Super Admin login & dashboard API verification:
$env:VERIFY_EMAIL = "your-admin-email@example.com"
$env:VERIFY_PASSWORD = "<your-admin-password>"
python -m app.scripts.verify_deployment `
  --base-url https://loundry-wale-api.onrender.com `
  --frontend-origin https://your-frontend-domain.vercel.app
```

### Expected Live Checks
- **`GET /health`** → HTTP `200` with `{"status": "ok", "database": "up", ...}` and zero credential/DB-host leaks
- **`GET /docs` & `/openapi.json`** → HTTP `200` Swagger UI and OpenAPI schema
- **CORS** → `Access-Control-Allow-Origin` reflects only your configured `FRONTEND_URL` / `CORS_ORIGINS`
- **Database & Catalog** → `/api/v1/categories`, `/api/v1/services`, `/api/v1/public/offers`, `/api/v1/public/faqs` return HTTP `200` with seeded records
- **Auth & RBAC** → `POST /api/v1/auth/login` → `200`, `GET /api/v1/auth/me` → `200`, `GET /api/v1/admin/dashboard/summary` → `200`

### Razorpay Webhook Registration
After the Render backend URL is live, configure a Razorpay Webhook pointing to:
```text
https://<your-render-service>.onrender.com/api/v1/payments/razorpay/webhook
```
Subscribe to events: `payment.captured`, `payment.failed`, and `refund.processed`, and store the matching webhook secret in `RAZORPAY_WEBHOOK_SECRET`.
