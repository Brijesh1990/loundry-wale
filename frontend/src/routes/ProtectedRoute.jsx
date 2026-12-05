import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getDashboardPathForRole } from '../context/authContextValue'
import { Skeleton } from '../components/ui/Skeleton'

function AuthBootstrapLoader() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-16" aria-busy="true" aria-label="Checking session">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  )
}

/**
 * Protects routes requiring authentication and (optionally) specific roles.
 * Always pairs with backend RBAC enforcement—never relies on UI hiding alone.
 */
export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, isBootstrapping, role } = useAuth()
  const location = useLocation()

  if (isBootstrapping) return <AuthBootstrapLoader />

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to={getDashboardPathForRole(role)} replace />
  }

  return <Outlet />
}

/** Redirects already-authenticated users away from /login or /register to their role dashboard. */
export function GuestOnlyRoute() {
  const { isAuthenticated, isBootstrapping, role } = useAuth()

  if (isBootstrapping) return <AuthBootstrapLoader />
  if (isAuthenticated) return <Navigate to={getDashboardPathForRole(role)} replace />
  return <Outlet />
}
