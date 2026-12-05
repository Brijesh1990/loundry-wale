import axios from 'axios'

/**
 * Shared Axios instance.
 * VITE_API_BASE_URL defaults to the same-origin "/api/v1" (Vite dev proxy / Vercel rewrite).
 * Auth interceptors (access token + silent refresh) are added in Phase 4.
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: { 'X-Requested-With': 'LoundryWale' },
})

/** Normalise backend/network errors into a user-friendly message. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.detail && typeof error.response.data.detail === 'string') {
    return error.response.data.detail
  }
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond.'
  if (!error?.response) return 'Unable to reach the server. Check your connection.'
  return fallback
}

export default api
