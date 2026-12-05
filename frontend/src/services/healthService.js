import api from './api'

/** GET /health – resolves with the health payload even for 503 (degraded) responses. */
export async function fetchHealth() {
  const res = await api.get('/health', { validateStatus: (s) => s === 200 || s === 503 })
  return res.data
}
