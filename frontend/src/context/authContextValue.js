import { createContext } from 'react'

export const AuthContext = createContext(null)

/** Resolve the default dashboard path for each of the 5 Loundry Wale roles. */
export function getDashboardPathForRole(role) {
  switch (role) {
    case 'super_admin':
    case 'admin':
      return '/admin'
    case 'delivery_staff':
      return '/staff'
    case 'laundry_operator':
      return '/operator'
    default:
      return '/dashboard'
  }
}

export function getRoleDisplayLabel(role) {
  switch (role) {
    case 'super_admin':
      return 'Super Admin'
    case 'admin':
      return 'Admin'
    case 'delivery_staff':
      return 'Delivery Staff'
    case 'laundry_operator':
      return 'Laundry Operator'
    default:
      return 'Customer'
  }
}
