import api from './api'

/**
 * Phase 10 API client: notifications, reviews, support tickets, CMS & business settings.
 */

// Notifications
export async function listNotifications(params = {}) {
  const { data } = await api.get('/notifications', { params })
  return data
}

export async function fetchUnreadCount() {
  const { data } = await api.get('/notifications/unread-count')
  return data
}

export async function markNotificationRead(id) {
  const { data } = await api.post(`/notifications/${id}/read`)
  return data
}

export async function markAllNotificationsRead() {
  await api.post('/notifications/read-all')
}

// Customer & Admin Reviews
export async function submitOrderReview(orderId, payload) {
  const { data } = await api.post(`/orders/${orderId}/review`, payload)
  return data
}

export async function listMyReviews() {
  const { data } = await api.get('/reviews/me')
  return data
}

export async function adminListReviews() {
  const { data } = await api.get('/admin/reviews')
  return data
}

export async function adminModerateReview(reviewId, isPublished) {
  const { data } = await api.patch(`/admin/reviews/${reviewId}`, { is_published: isPublished })
  return data
}

// Support Tickets (Customer & Admin)
export async function listMyTickets() {
  const { data } = await api.get('/tickets')
  return data
}

export async function createTicket(payload) {
  const { data } = await api.post('/tickets', payload)
  return data
}

export async function getTicketDetail(ticketId) {
  const { data } = await api.get(`/tickets/${ticketId}`)
  return data
}

export async function replyTicket(ticketId, payload) {
  const { data } = await api.post(`/tickets/${ticketId}/messages`, payload)
  return data
}

export async function adminListTickets(params = {}) {
  const { data } = await api.get('/admin/tickets', { params })
  return data
}

export async function adminGetTicket(ticketId) {
  const { data } = await api.get(`/admin/tickets/${ticketId}`)
  return data
}

export async function adminUpdateTicket(ticketId, payload) {
  const { data } = await api.patch(`/admin/tickets/${ticketId}`, payload)
  return data
}

export async function adminReplyTicket(ticketId, payload) {
  const { data } = await api.post(`/admin/tickets/${ticketId}/messages`, payload)
  return data
}

// Contact Messages & Newsletter
export async function adminListContactMessages(params = {}) {
  const { data } = await api.get('/admin/contact-messages', { params })
  return data
}

export async function adminUpdateContactStatus(id, status) {
  const { data } = await api.patch(`/admin/contact-messages/${id}`, { status })
  return data
}

export async function adminListNewsletterSubscribers() {
  const { data } = await api.get('/admin/newsletter-subscribers')
  return data
}

// Business Settings, Service Areas, Banners & FAQs
export async function adminListSettings() {
  const { data } = await api.get('/admin/settings')
  return data
}

export async function adminUpsertSetting(key, payload) {
  const { data } = await api.put(`/admin/settings/${encodeURIComponent(key)}`, payload)
  return data
}

export async function adminListServiceAreas() {
  const { data } = await api.get('/admin/service-areas')
  return data
}

export async function adminCreateServiceArea(payload) {
  const { data } = await api.post('/admin/service-areas', payload)
  return data
}

export async function adminUpdateServiceArea(id, payload) {
  const { data } = await api.patch(`/admin/service-areas/${id}`, payload)
  return data
}

export async function adminDeleteServiceArea(id) {
  await api.delete(`/admin/service-areas/${id}`)
}

export async function adminListBanners() {
  const { data } = await api.get('/admin/banners')
  return data
}

export async function adminCreateBanner(payload) {
  const { data } = await api.post('/admin/banners', payload)
  return data
}

export async function adminUpdateBanner(id, payload) {
  const { data } = await api.patch(`/admin/banners/${id}`, payload)
  return data
}

export async function adminDeleteBanner(id) {
  await api.delete(`/admin/banners/${id}`)
}

export async function adminListFaqs() {
  const { data } = await api.get('/admin/faqs')
  return data
}

export async function adminCreateFaq(payload) {
  const { data } = await api.post('/admin/faqs', payload)
  return data
}

export async function adminUpdateFaq(id, payload) {
  const { data } = await api.patch(`/admin/faqs/${id}`, payload)
  return data
}

export async function adminDeleteFaq(id) {
  await api.delete(`/admin/faqs/${id}`)
}
