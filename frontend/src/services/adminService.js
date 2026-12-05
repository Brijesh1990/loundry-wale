import api from './api'

/**
 * Phase 9 Admin Analytics, Customers, Staff, Bookings, Pickup Slots, Reports & Sidebar Views.
 */

// Dashboard Analytics
export async function fetchDashboardSummary() {
  const { data } = await api.get('/admin/dashboard/summary')
  return data
}

export async function fetchMonthlyRevenue(months = 6) {
  const { data } = await api.get('/admin/dashboard/revenue', { params: { months } })
  return data
}

export async function fetchWeeklyBookings(days = 7) {
  const { data } = await api.get('/admin/dashboard/bookings', { params: { days } })
  return data
}

export async function fetchServicePopularity(limit = 8) {
  const { data } = await api.get('/admin/dashboard/service-popularity', { params: { limit } })
  return data
}

export async function fetchStatusDistribution() {
  const { data } = await api.get('/admin/dashboard/status-distribution')
  return data
}

export async function fetchRecentActivity(limit = 12) {
  const { data } = await api.get('/admin/dashboard/recent-activity', { params: { limit } })
  return data
}

// Customers
export async function adminListCustomers(params = {}) {
  const { data } = await api.get('/admin/customers', { params })
  return data
}

export async function adminGetCustomer(id) {
  const { data } = await api.get(`/admin/customers/${id}`)
  return data
}

export async function adminUpdateCustomerStatus(id, isActive) {
  const { data } = await api.patch(`/admin/customers/${id}/status`, { is_active: isActive })
  return data
}

// Staff
export async function adminListStaff(params = {}) {
  const { data } = await api.get('/admin/staff', { params })
  return data
}

export async function adminCreateStaff(payload) {
  const { data } = await api.post('/admin/staff', payload)
  return data
}

export async function adminUpdateStaff(id, payload) {
  const { data } = await api.patch(`/admin/staff/${id}`, payload)
  return data
}

export async function adminUpdateStaffStatus(id, isActive) {
  const { data } = await api.patch(`/admin/staff/${id}/status`, { is_active: isActive })
  return data
}

// Bookings
export async function adminListBookings(params = {}) {
  const { data } = await api.get('/admin/bookings', { params })
  return data
}

// Pickup Slots
export async function adminListSlots(params = {}) {
  const { data } = await api.get('/admin/slots', { params })
  return data
}

export async function adminCreateSlot(payload) {
  const { data } = await api.post('/admin/slots', payload)
  return data
}

export async function adminGenerateSlots(payload) {
  const { data } = await api.post('/admin/slots/generate', payload)
  return data
}

export async function adminUpdateSlot(id, payload) {
  const { data } = await api.patch(`/admin/slots/${id}`, payload)
  return data
}

export async function adminDeleteSlot(id) {
  await api.delete(`/admin/slots/${id}`)
}

// Reports (JSON + authenticated CSV blob download)
export async function adminFetchRevenueReport(params = {}) {
  const { data } = await api.get('/admin/reports/revenue', { params: { ...params, format: 'json' } })
  return data
}

export async function adminFetchOrdersReport(params = {}) {
  const { data } = await api.get('/admin/reports/orders', { params: { ...params, format: 'json' } })
  return data
}

export async function adminDownloadReportCsv(type, params = {}) {
  const endpoint = type === 'orders' ? '/admin/reports/orders' : '/admin/reports/revenue'
  const response = await api.get(endpoint, {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  })
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `loundry-wale-${type}-report.csv`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

// Audit Logs & Sidebar DB Views
export async function adminListAuditLogs(params = {}) {
  const { data } = await api.get('/admin/audit-logs', { params })
  return data
}

export async function adminListReviews() {
  const { data } = await api.get('/admin/reviews')
  return data
}

export async function adminListTickets() {
  const { data } = await api.get('/admin/tickets')
  return data
}

export async function adminListSettings() {
  const { data } = await api.get('/admin/settings')
  return data
}
