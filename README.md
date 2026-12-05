# Loundry Wale

> **Your Laundry, Our Responsibility.** A full-stack laundry booking and management platform for India: doorstep pickup, facility processing, live order tracking, payments in ₹, and dashboards for admins, delivery staff and laundry operators.

| | |
|---|---|
| **Frontend** | React 19 · Vite 8 · Tailwind CSS 4 · React Router 7 · Axios · React Hook Form · Framer Motion · AOS · Recharts · lucide-react · react-hot-toast |
| **Backend** | Python · FastAPI · SQLAlchemy 2.x · Alembic · MySQL 8 (PyMySQL) · Pydantic v2 · PyJWT · Argon2 |
| **Testing** | pytest · Vitest + React Testing Library · Playwright |
| **Hosting** | Vercel (frontend) · Render (backend) · managed MySQL |

Project status: see [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## Repository layout

```
.
├── frontend/          React + Vite single-page app
├── backend/           FastAPI service (app/, alembic/, tests/)
├── docs/              Requirements, architecture, database, API design, roadmap, API docs
├── DEVELOPMENT_STATUS.md
└── README.md
```

## Prerequisites
- Node.js 20+ (verified with 24.x) and npm
- Python 3.12+ (verified with 3.14 locally)
- MySQL 8.0+

> **Windows PowerShell:** if `npm` is blocked by the execution policy, run `npm.cmd` instead.

## Local setup

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
Copy-Item .env.example .env           # then edit .env – never commit it
uvicorn app.main:app --reload --port 8000
```
- Health: http://127.0.0.1:8000/health
- Swagger UI: http://127.0.0.1:8000/docs
- Tests: `pytest --cov=app`

Database migrations (available from Phase 3):
```powershell
alembic upgrade head
python -m app.scripts.seed
```

### 2. Frontend
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev        # http://127.0.0.1:5173  (proxies /api → :8000)
npm test           # Vitest
npm run build      # production build in dist/
npm run lint       # oxlint
```

## Documentation
| Document | Purpose |
|----------|---------|
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Business workflow, roles, functional and non-functional requirements |
| [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | Architecture, security, state machine, deployment, testing strategy |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Tables, keys, indexes, transactions, seed data |
| [docs/API_DESIGN.md](docs/API_DESIGN.md) | Full planned REST API contract |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Endpoints implemented so far |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Phase plan and external dependencies |
| [docs/RESPONSIVE_DESIGN_REPORT.md](docs/RESPONSIVE_DESIGN_REPORT.md) | Phase 2 live 6-viewport responsive & QA verification |

## Security notes
- Secrets live only in `backend/.env` (git-ignored) or in hosting-provider environment variables.
- `VITE_*` variables are public and end up in the browser bundle, so never put secrets in them.
- With `APP_ENV=production`, the backend refuses to start if secrets are weak or missing, or if CORS is a wildcard.

## License
Proprietary. All rights reserved.
