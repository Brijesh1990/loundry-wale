import api from './api'

/**
 * Authentication API service.
 * Connected to real FastAPI endpoints (implemented in Phase 4).
 * Never fakes authentication success on the frontend.
 */

export async function loginUser(payload) {
  const { data } = await api.post('/auth/login', payload)
  return data
}

export async function registerUser(payload) {
  const { data } = await api.post('/auth/register', payload)
  return data
}

export async function requestPasswordReset(email) {
  const { data } = await api.post('/auth/forgot-password', { email })
  return data
}
