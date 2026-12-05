# Loundry Wale – Development Status

_Last updated: 2026-12-05_

## Phase overview

| Phase | Name | Status | Verification |
|-------|------|--------|--------------|
| 0 | Planning & requirements | ✅ Done | 5 specification documents in `docs/` |
| 1 | Project initialization | ✅ Done | See below |
| 2 | Public responsive frontend | ⏳ Next | – |
| 3 | Database & MySQL integration | ⛔ Blocked on local MySQL credentials | – |
| 4–10 | Feature phases | Not started | – |
| 11 | Testing | Not started | – |
| 12 | Security & performance | Not started | – |
| 13 | GitHub | 🟡 Local git repo initialized, not pushed | – |
| 14–15 | Render / Vercel deployment | Not started (needs accounts) | – |
| 16 | Environment configuration | 🟡 `.env.example` files + production startup validation in place | Unit-tested |
| 17 | Acceptance | Not started | – |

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

### Decisions made
- **PyJWT** instead of `python-jose` (actively maintained, as the spec allows).
- Monorepo root = this workspace (`d:\Loundary-Wale-app`). GitHub repo name will be `loundry-wale`.
- Same-origin `/api` proxy (Vite in dev, Vercel rewrite in prod) so refresh cookies stay first-party.
- Uploaded images are stored in MySQL (`media_files`) because Render's disk is ephemeral.

### Known notes
- Starlette prints a deprecation warning that suggests `httpx2` for `TestClient`. Harmless for now; to be revisited in Phase 11.
- The Phase 1 frontend bundle is about 321 kB (105 kB gzip). Route-based code splitting comes in Phase 2/12.

## Open items needed from the project owner
1. **MySQL access (Phase 3):** a MySQL user/password for the local `MySQL80` service that can create `loundry_wale` and `loundry_wale_test`. Put it in `backend/.env` yourself (`DATABASE_URL`, `TEST_DATABASE_URL`). Credentials should not be pasted into chat.
2. Razorpay test keys (Phase 8), SMTP (Phase 10), GitHub/Render/Vercel/cloud MySQL accounts (Phases 13–15).
