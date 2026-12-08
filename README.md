# Loundry Wale

> **Your Laundry, Our Responsibility.** A production-ready full-stack laundry booking, facility processing, live order tracking, payment, and operations management platform built for India.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19 · Vite 8 (Rolldown) · Tailwind CSS 4 · React Router 7 · Axios · React Hook Form · Framer Motion · AOS · Recharts · Lucide React · React Hot Toast |
| **Backend** | Python 3.12+ · FastAPI · SQLAlchemy 2.x · Alembic · MySQL 8 (`PyMySQL`) · Pydantic v2 · PyJWT · Argon2id (`argon2-cffi`) |
| **Payments & Email** | Razorpay Checkout + HMAC-SHA256 Server Verification + Idempotent Webhooks · Cash on Delivery · SMTP Transactional Emails |
| **Testing & QA** | `pytest` + `pytest-cov` (65 backend tests) · `Vitest` + React Testing Library (55 frontend tests) · `oxlint` (0 warnings) · `Playwright` (11-workflow Chrome E2E + 6-viewport responsive QA) |
| **Deployment** | GitHub (`loundry-wale`) · Render (FastAPI backend) · Managed MySQL 8 (SSL/TLS) · Vercel (React SPA + `/api` proxy) |

---

## Key Features by Role

- **Public Website (13 Pages + Dynamic SEO):** Responsive homepage (18 sections), Services & Details, Transparent ₹ Pricing, Live Server-Verified INR Price Calculator, Pincode Serviceability Checker, Offers & Coupons, How It Works, About, Help Center FAQs, Contact Us, Newsletter, Privacy Policy, and Terms.
- **Customer Portal (`/dashboard`, `/book`, `/bookings`, `/orders/:id/track`, `/addresses`, `/payments`, `/support`, `/profile`):** 6-step animated booking wizard with idempotent submission, Indian address book, 2-hour pickup slots, online Razorpay Checkout & COD payments, live 13-stage order tracking with printable GST invoices, verified post-delivery reviews, support tickets, referral code, and in-app notification bell.
- **Admin & Super Admin Portal (`/admin/*`):** 17-item responsive sidebar, DB-driven Recharts analytics dashboard (revenue, bookings, service popularity, order status distribution), Services & dynamic INR pricing CRUD + image uploads, Orders & staff/operator dispatch, Pickup slot bulk generator, Delivery dispatch desk, Payments/COD settlement & refunds, Coupons CRUD, Customers & Staff management, CSV/JSON reports, Audit Logs, Reviews moderation, Support Tickets, and 5-tab Business Settings CMS.
- **Delivery Staff Portal (`/staff`):** Assigned pickups & deliveries queue, accept task, field status updates, internal rider notes, and COD collection.
- **Laundry Operator Portal (`/operator`):** 6-stage facility processing queue (Inspection → Washing → Drying → Ironing → Quality Check / Rework → Ready for Delivery) with inspection notes.

---

## Repository Structure

```text
loundry-wale/
├── .github/workflows/ci.yml      Automated Backend pytest + Frontend lint/test/build CI
├── frontend/                     React 19 + Vite 8 SPA (src/, public/, e2e/)
├── backend/                      FastAPI service (app/, alembic/, tests/)
├── docs/                         Architecture, DB, API, Roadmap, Responsive QA & User Guides
├── DEVELOPMENT_STATUS.md         Phase-by-phase build & verification status
├── TESTING_REPORT.md             Backend, Frontend & Playwright E2E QA report
├── SECURITY_AUDIT.md             OWASP Top 10 & security hardening audit
├── PERFORMANCE_REPORT.md         Bundle splitting, image optimization & caching benchmarks
├── PRODUCTION_CHECKLIST.md       Pre-deployment readiness checklist
└── README.md
```

---

## Prerequisites

- **Node.js 20+** (verified on Node 24.x) and `npm`
- **Python 3.12+** (verified locally on Python 3.14; Render targets Python 3.12)
- **MySQL 8.0+** (or managed cloud MySQL 8 with SSL/TLS)

> **Windows PowerShell note:** if `npm` is blocked by execution policy, use `npm.cmd` and `npx.cmd`.

---

## Local Development Setup

### 1. Backend (FastAPI + MySQL 8)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
Copy-Item .env.example .env           # Edit with your local DB/keys — NEVER commit .env
```

Initialize MySQL schema and seed default roles, categories, services, slots, coupons, and settings:

```powershell
python -m app.scripts.init_db         # Creates MySQL schema if missing
alembic upgrade head                  # Applies all 33 InnoDB tables & 64 indexes
python -m app.scripts.seed            # Idempotent initial catalog & RBAC seed
uvicorn app.main:app --reload --port 8000
```

- **Health Check:** `http://127.0.0.1:8000/health`
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`

### 2. Frontend (React 19 + Vite 8)

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev                           # http://127.0.0.1:5173 (proxies /api → :8000)
```

---

## Automated Testing Commands

```powershell
# Backend unit & integration tests (isolated SQLite fallback; MySQL 8 via TEST_DATABASE_URL)
cd backend
pytest --cov=app

# Frontend lint, unit/component tests, and production bundle
cd frontend
npm run lint
npm test
npm run build

# Full Playwright E2E (11 mandatory workflows + 6-viewport responsive & accessibility crawl)
npm run test:e2e
```

---

## Documentation & Reports

| Document | Purpose |
|---|---|
| [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) | Live phase-by-phase build & verification status |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Business workflow, 5 roles, functional & non-functional requirements |
| [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | System architecture, auth/CSRF, 13-status order state machine & deployment design |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | 33 InnoDB tables, keys, 64 indexes, transactions & seeding |
| [docs/API_DESIGN.md](docs/API_DESIGN.md) | Full planned REST API design |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Implemented & verified REST API reference |
| [docs/ADMIN_AND_USER_GUIDE.md](docs/ADMIN_AND_USER_GUIDE.md) | Admin setup, staff dispatch & customer usage instructions |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Render backend, managed MySQL 8 SSL/TLS, Vercel frontend & smoke verification guide |
| [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) | Complete frontend & backend environment variable reference and startup validation rules |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Complete Phase 0–17 roadmap & external dependencies |
| [docs/RESPONSIVE_DESIGN_REPORT.md](docs/RESPONSIVE_DESIGN_REPORT.md) | 6-viewport Chrome responsive design verification (`320px`–`1440px`) |
| [TESTING_REPORT.md](TESTING_REPORT.md) | Full backend, frontend & Playwright E2E QA report |
| [SECURITY_AUDIT.md](SECURITY_AUDIT.md) | Security audit, OWASP Top 10 controls & hardening log |
| [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) | Rolldown chunking, `-88.8%` image optimization, GZip & caching benchmarks |
| [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) | Pre-launch checklist across GitHub, MySQL, Render, Vercel & Razorpay |
| [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md) | Phase 17 live production acceptance audit & deliverables index |

---

## Security & Secret Management

- **Never commit secrets:** `.env`, `.env.*`, `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, and `*.db` are strictly ignored via `.gitignore`.
- **Frontend variables (`VITE_*`):** Only public values (`VITE_API_BASE_URL`, `VITE_APP_NAME`, public `VITE_RAZORPAY_KEY_ID`) belong in frontend env vars — never private keys or DB URLs.
- **Production fail-fast validation:** When `APP_ENV=production`, FastAPI refuses to boot if `SECRET_KEY` / `JWT_SECRET_KEY` are weak or identical, `DATABASE_URL` is missing, `FRONTEND_URL` or `CORS_ORIGINS` are non-HTTPS / wildcard, or `REFRESH_COOKIE_SECURE` is `false`.

---

## License

Proprietary. All rights reserved.
