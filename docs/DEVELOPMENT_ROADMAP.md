# Loundry Wale – Development Roadmap

Each phase ends with verification (tests and/or manual checks) and an update to `DEVELOPMENT_STATUS.md`. The next phase does not start until the current one is verified.

| Phase | Name | Key outputs | Exit criteria | External dependency |
|-------|------|-------------|---------------|---------------------|
| 0 | Planning & requirements | REQUIREMENTS, SYSTEM_ARCHITECTURE, DATABASE_DESIGN, API_DESIGN, ROADMAP | Documents reviewed | – |
| 1 | Project initialization | Monorepo, Vite app, FastAPI app, env examples, `/health` | `npm run build` passes; `/health` returns 200; pytest smoke test passes | – |
| 2 | Public responsive frontend | 13 public pages, design system, logo, animations | Builds; responsive checks at 6 widths; no console errors | – |
| 3 | Database & MySQL | Models (33 tables), Alembic migration, seed script | `alembic upgrade head` on local MySQL; seed is idempotent; `/health` reports `db: up` | **Local MySQL credentials** |
| 4 | Auth & RBAC | Register/login/refresh/logout/reset, RBAC deps, auth UI | Auth test suite green | SMTP optional (logged in dev) |
| 5 | Services & pricing | Catalog APIs, admin CRUD, calculator | Pricing tests green; UI calculator uses API | – |
| 6 | Booking system | 6-step wizard, transactional booking, idempotency, dashboard | Booking + slot concurrency tests green | – |
| 7 | Orders & tracking | State machine, assignments, timeline, staff/operator APIs | Transition matrix tests green | – |
| 8 | Payments & coupons | Razorpay test integration, webhooks, coupons | Signature/webhook tests green; manual test checkout | **Razorpay test keys** |
| 9 | Dashboards | Admin (Recharts), staff, operator dashboards | DB-driven analytics verified | – |
| 10 | Business features | Reviews, tickets, notifications, email, invoices, referrals, banners, settings | Feature tests green | SMTP credentials |
| 11 | QA | pytest, Vitest, Playwright E2E, TESTING_REPORT | All suites green; critical/high bugs fixed | – |
| 12 | Security & performance | SECURITY_AUDIT, PERFORMANCE_REPORT, PRODUCTION_CHECKLIST | Checklist complete | – |
| 13 | GitHub | Repository `loundry-wale`, commit history, CI workflow | Pushed; CI green | **GitHub account/auth** |
| 14 | Render backend | `render.yaml`, deployed API | Live `/health` = 200 with DB up | **Render account + cloud MySQL** |
| 15 | Vercel frontend | `vercel.json`, deployed SPA | Live routes work; API reachable | **Vercel account** |
| 16 | Environment config | Validated settings, env docs | Prod startup validation verified | Production secrets |
| 17 | Acceptance | Final checklist, deliverables | Every checklist item verified | – |

## Information needed from you, by phase
1. **Phase 3:** a MySQL user with privileges to create `loundry_wale` and `loundry_wale_test` databases on the local MySQL80 service (or the root password, entered only into `backend/.env`, which is git-ignored).
2. **Phase 8:** Razorpay **test mode** Key ID and Key Secret, plus a webhook secret.
3. **Phase 10:** SMTP credentials (e.g. a Gmail App Password or Brevo SMTP key). Optional, since emails are logged if missing.
4. **Phase 13:** GitHub account, with `gh auth login` or a remote URL you create.
5. **Phase 14–15:** Render and Vercel accounts connected to GitHub, and a managed MySQL instance (Aiven free tier recommended), with its connection string kept in Render env vars.

## Risks & mitigations
| Risk | Mitigation |
|------|------------|
| Third-party cookie blocking (Vercel ↔ Render on different sites) | Vercel `/api` rewrite proxy makes cookies first-party |
| Render free tier sleeps (cold starts ~30–60 s) | Frontend shows loading skeletons and retries; document the paid-tier option |
| Render ephemeral disk | Images stored in MySQL `media_files` |
| Local Python 3.14 vs Render default | Pin `PYTHON_VERSION=3.12.x` on Render; test both locally where possible |
| In-memory rate limiter does not scale horizontally | Documented; swap for Redis when scaling past one instance |
