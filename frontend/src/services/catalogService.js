import api from './api'

/**
 * Catalog, authoritative price calculator, and Admin Service/Pricing CRUD API client.
 */

export async function calculatePrice(payload) {
  const { data } = await api.post('/pricing/calculate', payload)
  return data
}

// --- Admin Categories ---
export async function adminListCategories() {
  const { data } = await api.get('/admin/categories')
  return data
}

export async function adminCreateCategory(payload) {
  const { data } = await api.post('/admin/categories', payload)
  return data
}

export async function adminUpdateCategory(id, payload) {
  const { data } = await api.patch(`/admin/categories/${id}`, payload)
  return data
}

export async function adminDeleteCategory(id) {
  await api.delete(`/admin/categories/${id}`)
}

// --- Admin Services ---
export async function adminListServices(params = {}) {
  const { data } = await api.get('/admin/services', { params })
  return data
}

export async function adminCreateService(payload) {
  const { data } = await api.post('/admin/services', payload)
  return data
}

export async function adminUpdateService(id, payload) {
  const { data } = await api.patch(`/admin/services/${id}`, payload)
  return data
}

export async function adminDeleteService(id) {
  await api.delete(`/admin/services/${id}`)
}

export async function adminUploadServiceImage(serviceId, file) {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post(`/admin/services/${serviceId}/image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

// --- Admin Dynamic Pricing ---
export async function adminCreateServicePrice(serviceId, payload) {
  const { data } = await api.post(`/admin/services/${serviceId}/prices`, payload)
  return data
}

export async function adminUpdateServicePrice(priceId, payload) {
  const { data } = await api.patch(`/admin/prices/${priceId}`, payload)
  return data
}

export async function adminDeleteServicePrice(priceId) {
  await api.delete(`/admin/prices/${priceId}`)
}
