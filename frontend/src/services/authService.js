import api from './api'

/**
 * Authentication & profile API service wired to FastAPI /api/v1/auth and /api/v1/users.
 */

export async function loginUser(payload) {
  const { data } = await api.post('/auth/login', payload)
  return data
}

export async function registerUser(payload) {
  const { data } = await api.post('/auth/register', payload)
  return data
}

let inflightRefresh = null

export async function refreshSession() {
  if (!inflightRefresh) {
    inflightRefresh = api
      .post('/auth/refresh')
      .then((res) => res.data)
      .finally(() => {
        inflightRefresh = null
      })
  }
  return inflightRefresh
}

export async function logoutUser() {
  const { data } = await api.post('/auth/logout')
  return data
}

export async function logoutAllDevices() {
  const { data } = await api.post('/auth/logout-all')
  return data
}

export async function requestPasswordReset(email) {
  const { data } = await api.post('/auth/forgot-password', { email })
  return data
}

export async function resetPassword(payload) {
  const { data } = await api.post('/auth/reset-password', payload)
  return data
}

export async function fetchCurrentUser() {
  const { data } = await api.get('/auth/me')
  return data
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/users/me', payload)
  return data
}

export async function changePassword(payload) {
  const { data } = await api.post('/auth/change-password', payload)
  return data
}
