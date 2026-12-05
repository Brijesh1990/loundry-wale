import api from './api'

/**
 * Customer address book, pickup slots, bookings, cancellations, and dashboard API client.
 */

export async function listAddresses() {
  const { data } = await api.get('/addresses')
  return data
}

export async function createAddress(payload) {
  const { data } = await api.post('/addresses', payload)
  return data
}

export async function updateAddress(id, payload) {
  const { data } = await api.patch(`/addresses/${id}`, payload)
  return data
}

export async function setDefaultAddress(id) {
  const { data } = await api.post(`/addresses/${id}/default`)
  return data
}

export async function deleteAddress(id) {
  await api.delete(`/addresses/${id}`)
}

export async function listPickupSlots(params = {}) {
  const { data } = await api.get('/slots', { params })
  return data
}

export async function createBooking(payload, idempotencyKey) {
  const { data } = await api.post('/bookings', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data
}

export async function listMyBookings(params = {}) {
  const { data } = await api.get('/bookings', { params })
  return data
}

export async function getBookingDetail(bookingId) {
  const { data } = await api.get(`/bookings/${bookingId}`)
  return data
}

export async function cancelBooking(bookingId, reason) {
  const { data } = await api.post(`/bookings/${bookingId}/cancel`, { reason: reason || null })
  return data
}

export async function fetchCustomerDashboard() {
  const { data } = await api.get('/customer/dashboard')
  return data
}
