import axios from 'axios'

/**
 * Shared Axios instance with in-memory JWT Bearer attachment and single-flight
 * HttpOnly refresh-cookie rotation on 401 responses.
 * Access tokens are NEVER written to localStorage or sessionStorage.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '')

let accessToken = null
let refreshPromise = null
let sessionExpiredHandler = null

export function setAccessToken(token) {
  accessToken = token || null
}

export function getAccessToken() {
  return accessToken
}

export function clearAccessToken() {
  accessToken = null
}

export function registerSessionExpiredHandler(fn) {
  sessionExpiredHandler = fn
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: { 'X-Requested-With': 'LoundryWale' },
})

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/reset-password']

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config
    const status = error?.response?.status
    const url = original?.url || ''

    const shouldAttemptRefresh =
      status === 401 &&
      original &&
      !original._retry &&
      !SKIP_REFRESH_PATHS.some((p) => url.includes(p))

    if (!shouldAttemptRefresh) {
      return Promise.reject(error)
    }

    original._retry = true

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post(`${API_BASE_URL}/auth/refresh`, null, {
            withCredentials: true,
            headers: { 'X-Requested-With': 'LoundryWale' },
          })
          .then((res) => {
            const newToken = res.data?.access_token
            setAccessToken(newToken)
            return newToken
          })
          .finally(() => {
            refreshPromise = null
          })
      }

      const freshToken = await refreshPromise
      if (freshToken) {
        original.headers = original.headers || {}
        original.headers.Authorization = `Bearer ${freshToken}`
        return api(original)
      }
    } catch {
      clearAccessToken()
      sessionExpiredHandler?.()
    }

    return Promise.reject(error)
  },
)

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
