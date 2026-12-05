import api from './api'

/**
 * Public API service.
 * Attempts real backend endpoints first; callers decide how to handle
 * Phase 2 responses where database-backed routes (Phase 3/5/10) return 404/503.
 */

export async function fetchPublicSettings() {
  const { data } = await api.get('/public/settings')
  return data
}

export async function fetchCategories() {
  const { data } = await api.get('/categories')
  return data
}

export async function fetchServices(params = {}) {
  const { data } = await api.get('/services', { params })
  return data
}

export async function fetchServiceBySlug(slug) {
  const { data } = await api.get(`/services/${encodeURIComponent(slug)}`)
  return data
}

export async function fetchOffers() {
  const { data } = await api.get('/public/offers')
  return data
}

export async function fetchFaqs() {
  const { data } = await api.get('/public/faqs')
  return data
}

export async function fetchTestimonials() {
  const { data } = await api.get('/public/testimonials')
  return data
}

export async function checkServiceArea(pincode) {
  const { data } = await api.get('/public/service-areas/check', { params: { pincode } })
  return data
}

export async function submitContactMessage(payload) {
  const { data } = await api.post('/public/contact', payload)
  return data
}

export async function subscribeNewsletter(email) {
  const { data } = await api.post('/public/newsletter', { email })
  return data
}

/** True when a Phase 3+/5+/10+ backend route is not yet mounted or DB is unconfigured. */
export function isEndpointUnavailable(error) {
  const status = error?.response?.status
  return !error?.response || status === 404 || status === 501 || status === 503
}
