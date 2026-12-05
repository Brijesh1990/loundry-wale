/**
 * Form validation helpers aligned with Loundry Wale India-oriented rules.
 * Mirrors backend Pydantic validators (Phase 4+).
 */

export const INDIAN_PHONE_REGEX = /^(?:\+91[-\s]?)?[6-9]\d{9}$/
export const PINCODE_REGEX = /^[1-9]\d{5}$/
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]

export function validateIndianPhone(value) {
  if (!value || !String(value).trim()) return 'Mobile number is required'
  if (!INDIAN_PHONE_REGEX.test(String(value).trim())) {
    return 'Enter a valid 10-digit Indian mobile number (starts with 6–9)'
  }
  return true
}

export function validatePincode(value) {
  if (!value || !String(value).trim()) return 'Pincode is required'
  if (!PINCODE_REGEX.test(String(value).trim())) {
    return 'Enter a valid 6-digit Indian pincode (e.g., 560001)'
  }
  return true
}

export function validateStrongPassword(value, email = '') {
  if (!value) return 'Password is required'
  if (value.length < 8) return 'Password must be at least 8 characters'
  if (!/[A-Z]/.test(value)) return 'Include at least one uppercase letter'
  if (!/[a-z]/.test(value)) return 'Include at least one lowercase letter'
  if (!/\d/.test(value)) return 'Include at least one number'
  if (!/[^A-Za-z0-9]/.test(value)) return 'Include at least one special character'
  const localPart = String(email || '').split('@')[0]?.toLowerCase()
  if (localPart && localPart.length >= 3 && value.toLowerCase().includes(localPart)) {
    return 'Password cannot contain your email username'
  }
  return true
}

export function getPasswordStrength(password = '') {
  if (!password) return { score: 0, label: '', color: 'bg-slate-200' }
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  const levels = [
    { label: 'Weak', color: 'bg-rose-500' },
    { label: 'Fair', color: 'bg-amber-500' },
    { label: 'Good', color: 'bg-sky-500' },
    { label: 'Strong', color: 'bg-secondary' },
  ]
  const level = levels[Math.max(0, score - 1)]
  return { score, ...level }
}
