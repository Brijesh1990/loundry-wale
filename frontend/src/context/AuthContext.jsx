import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AuthContext, getDashboardPathForRole } from './authContextValue'
import {
  clearAccessToken,
  registerSessionExpiredHandler,
  setAccessToken,
} from '../services/api'
import {
  fetchCurrentUser,
  loginUser,
  logoutAllDevices,
  logoutUser,
  refreshSession,
  registerUser,
} from '../services/authService'

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [isBootstrapping, setIsBootstrapping] = useState(true)

  // Silent session restore using HttpOnly refresh cookie on initial app load.
  useEffect(() => {
    let active = true
    refreshSession()
      .then((data) => {
        if (!active) return
        setAccessToken(data.access_token)
        setUser(data.user)
      })
      .catch(() => {
        if (!active) return
        clearAccessToken()
        setUser(null)
      })
      .finally(() => {
        if (active) setIsBootstrapping(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Handle session expiration triggered by Axios refresh failure.
  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setUser(null)
      clearAccessToken()
      toast.error('Your session expired. Please sign in again.')
      navigate('/login?expired=1', { replace: true })
    })
    return () => registerSessionExpiredHandler(null)
  }, [navigate])

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials)
    setAccessToken(data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    return registerUser(payload)
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutUser()
    } catch {
      // Clear local memory even if backend is unreachable.
    } finally {
      clearAccessToken()
      setUser(null)
    }
  }, [])

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllDevices()
    } finally {
      clearAccessToken()
      setUser(null)
    }
  }, [])

  const refreshUser = useCallback(async () => {
    const latest = await fetchCurrentUser()
    setUser(latest)
    return latest
  }, [])

  const value = useMemo(() => {
    const role = user?.role ?? null
    const permissions = user?.permissions ?? []
    return {
      user,
      role,
      permissions,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      login,
      register,
      logout,
      logoutAll,
      refreshUser,
      setUser,
      hasRole: (...roles) => Boolean(role && roles.includes(role)),
      hasPermission: (perm) => role === 'super_admin' || permissions.includes(perm),
      dashboardPath: getDashboardPathForRole(role),
    }
  }, [user, isBootstrapping, login, register, logout, logoutAll, refreshUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
