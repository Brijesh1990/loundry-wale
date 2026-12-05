# Loundry Wale – Frontend

React 19 + Vite 8 single-page app for Loundry Wale. See the root [README](../README.md) for setup.

| Script | Purpose |
|--------|---------|
| `npm run dev` | Dev server on :5173. Proxies `/api` and `/health` to the backend on :8000. |
| `npm test` | Vitest + React Testing Library |
| `npm run build` | Production build → `dist/` |
| `npm run lint` | oxlint |

Source layout follows `docs/SYSTEM_ARCHITECTURE.md` §4 (`components/`, `pages/{public,customer,admin,staff,operator}`, `routes/`, `services/`, `hooks/`, `context/`, `utils/`, `styles/`).
