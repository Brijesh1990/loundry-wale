import api from './api'

/**
 * Razorpay Checkout script loader, customer & admin payment APIs, and coupon CRUD.
 */

let razorpayScriptPromise = null

export function loadRazorpayCheckoutScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true)
  }
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => resolve(true)
      script.onerror = () => {
        razorpayScriptPromise = null
        resolve(false)
      }
      document.body.appendChild(script)
    })
  }
  return razorpayScriptPromise
}

// Customer payments
export async function listMyPayments(params = {}) {
  const { data } = await api.get('/payments', { params })
  return data
}

export async function createRazorpayOrder(orderId) {
  const { data } = await api.post('/payments/razorpay/order', { order_id: orderId })
  return data
}

export async function verifyRazorpayPayment(payload) {
  const { data } = await api.post('/payments/razorpay/verify', payload)
  return data
}

export async function recordRazorpayFailure(payload) {
  const { data } = await api.post('/payments/razorpay/failure', payload)
  return data
}

export async function simulateRazorpayCard(payload) {
  const { data } = await api.post('/payments/razorpay/simulator/authorize', payload)
  return data
}

export async function validateCoupon(payload) {
  const { data } = await api.post('/coupons/validate', payload)
  return data
}

// Admin payments & refunds
export async function adminListPayments(params = {}) {
  const { data } = await api.get('/admin/payments', { params })
  return data
}

export async function adminMarkCodPaid(paymentId) {
  const { data } = await api.post(`/admin/payments/${paymentId}/mark-paid`)
  return data
}

export async function adminRefundPayment(paymentId, payload) {
  const { data } = await api.post(`/admin/payments/${paymentId}/refund`, payload)
  return data
}

// Admin coupons
export async function adminListCoupons() {
  const { data } = await api.get('/admin/coupons')
  return data
}

export async function adminCreateCoupon(payload) {
  const { data } = await api.post('/admin/coupons', payload)
  return data
}

export async function adminUpdateCoupon(id, payload) {
  const { data } = await api.patch(`/admin/coupons/${id}`, payload)
  return data
}

export async function adminDeleteCoupon(id) {
  await api.delete(`/admin/coupons/${id}`)
}
