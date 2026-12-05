import api from './api'

/** Order tracking, GST invoice, admin order ops, delivery staff, and operator API client. */

export const ORDER_STATUS_LABELS = {
  booking_confirmed: 'Booking Confirmed',
  pickup_assigned: 'Pickup Assigned',
  picked_up: 'Picked Up',
  received_at_facility: 'Received at Facility',
  inspection_in_progress: 'Inspection in Progress',
  washing: 'Washing / Dry Cleaning',
  drying: 'Drying',
  ironing: 'Steam Ironing',
  quality_check: 'Quality Check',
  ready_for_delivery: 'Ready for Delivery',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const ORDER_MILESTONES = [
  'booking_confirmed',
  'pickup_assigned',
  'picked_up',
  'received_at_facility',
  'inspection_in_progress',
  'washing',
  'drying',
  'ironing',
  'quality_check',
  'ready_for_delivery',
  'out_for_delivery',
  'delivered',
]

// Customer tracking & invoice
export async function fetchOrderTracking(orderId) {
  const { data } = await api.get(`/orders/${orderId}/tracking`)
  return data
}

export async function fetchOrderInvoice(orderId) {
  const { data } = await api.get(`/orders/${orderId}/invoice`)
  return data
}

// Admin orders
export async function adminListOrders(params = {}) {
  const { data } = await api.get('/admin/orders', { params })
  return data
}

export async function adminListStaffOptions() {
  const { data } = await api.get('/admin/orders/staff-options')
  return data
}

export async function adminGetOrder(orderId) {
  const { data } = await api.get(`/admin/orders/${orderId}`)
  return data
}

export async function adminAssignStaff(orderId, payload) {
  const { data } = await api.post(`/admin/orders/${orderId}/assign`, payload)
  return data
}

export async function adminUpdateOrderStatus(orderId, payload) {
  const { data } = await api.post(`/admin/orders/${orderId}/status`, payload)
  return data
}

// Delivery staff
export async function fetchStaffDashboard() {
  const { data } = await api.get('/staff/dashboard')
  return data
}

export async function fetchStaffTasks(params = {}) {
  const { data } = await api.get('/staff/tasks', { params })
  return data
}

export async function fetchStaffHistory() {
  const { data } = await api.get('/staff/history')
  return data
}

export async function acceptStaffTask(assignmentId) {
  const { data } = await api.post(`/staff/tasks/${assignmentId}/accept`)
  return data
}

export async function staffUpdateOrderStatus(orderId, payload) {
  const { data } = await api.post(`/staff/orders/${orderId}/status`, payload)
  return data
}

export async function staffAddOrderNote(orderId, note) {
  const { data } = await api.post(`/staff/orders/${orderId}/notes`, { note })
  return data
}

export async function staffCollectCod(orderId) {
  const { data } = await api.post(`/staff/orders/${orderId}/collect-cod`)
  return data
}

// Laundry operator
export async function fetchOperatorDashboard() {
  const { data } = await api.get('/operator/dashboard')
  return data
}

export async function fetchOperatorOrders(stage) {
  const { data } = await api.get('/operator/orders', { params: stage ? { stage } : {} })
  return data
}

export async function operatorUpdateOrderStatus(orderId, payload) {
  const { data } = await api.post(`/operator/orders/${orderId}/status`, payload)
  return data
}

export async function operatorUpdateInspection(orderId, inspection_notes) {
  const { data } = await api.patch(`/operator/orders/${orderId}/inspection`, { inspection_notes })
  return data
}
