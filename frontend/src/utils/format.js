/** Indian-locale formatting helpers. */

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

/** Format a number or decimal string as Indian Rupees, e.g. 1250 -> "₹1,250.00". */
export function formatINR(value) {
  const n = typeof value === 'string' ? Number.parseFloat(value) : value
  return Number.isFinite(n) ? inr.format(n) : '—'
}

export const PHONE_REGEX = /^(?:\+91[-\s]?)?[6-9]\d{9}$/
export const PINCODE_REGEX = /^[1-9]\d{5}$/

export const isValidIndianPhone = (v = '') => PHONE_REGEX.test(String(v).trim())
export const isValidPincode = (v = '') => PINCODE_REGEX.test(String(v).trim())
