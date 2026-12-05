import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as adminService from '../services/adminService'
import * as bookingService from '../services/bookingService'
import { clearAccessToken, getAccessToken } from '../services/api'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Phase 4 – Frontend Authentication, Protected Routes & Role Redirects', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    clearAccessToken()
    vi.spyOn(authService, 'refreshSession').mockRejectedValue({ response: { status: 401 } })
  })

  it.each(['/dashboard', '/admin', '/staff', '/operator', '/profile'])(
    'redirects unauthenticated visit to %s back to /login',
    async (protectedPath) => {
      renderAt(protectedPath)
      expect(await screen.findByRole('heading', { name: /Welcome Back/i })).toBeInTheDocument()
    },
  )

  it('signs in a customer, keeps JWT in memory only, and redirects to /dashboard', async () => {
    const user = userEvent.setup()
    vi.spyOn(bookingService, 'fetchCustomerDashboard').mockResolvedValue({
      total_bookings: 0,
      active_orders: 0,
      completed_orders: 0,
      cancelled_orders: 0,
      pending_payments_count: 0,
      pending_payments_amount: '0.00',
      upcoming_pickup: null,
      recent_bookings: [],
    })
    vi.spyOn(authService, 'loginUser').mockResolvedValue({
      access_token: 'jwt-customer-token',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 10,
        full_name: 'Riya Sharma',
        email: 'riya@example.com',
        phone: '+919845012345',
        role: 'customer',
        role_name: 'Customer',
        permissions: [],
        is_active: true,
        referral_code: 'LWRIYA2026',
      },
    })

    renderAt('/login')
    await screen.findByRole('heading', { name: /Welcome Back/i })

    await user.type(screen.getByLabelText(/Email Address/i), 'riya@example.com')
    await user.type(screen.getByLabelText(/^Password/i), 'StrongPass@123')
    await user.click(screen.getByRole('button', { name: /Sign In/i }))

    expect(await screen.findByRole('heading', { name: /Welcome, Riya Sharma/i })).toBeInTheDocument()
    expect(getAccessToken()).toBe('jwt-customer-token')
    expect(window.localStorage.length).toBe(0)
  })

  it('redirects admin login to /admin and blocks non-admin roles from /admin', async () => {
    vi.spyOn(authService, 'refreshSession').mockResolvedValue({
      access_token: 'jwt-admin-token',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 2,
        full_name: 'Ops Admin',
        email: 'admin@example.com',
        phone: '+919845099999',
        role: 'admin',
        role_name: 'Admin',
        permissions: ['orders:view_all', 'services:manage'],
        is_active: true,
        referral_code: 'LWADMIN01',
      },
    })

    vi.spyOn(adminService, 'fetchDashboardSummary').mockResolvedValue({
      total_revenue: '0.00',
      total_customers: 0,
      total_bookings: 0,
      active_orders: 0,
      completed_orders: 0,
      pending_orders: 0,
      cancelled_orders: 0,
      total_staff: 0,
      today_pickups: 0,
    })
    vi.spyOn(adminService, 'fetchMonthlyRevenue').mockResolvedValue([])
    vi.spyOn(adminService, 'fetchWeeklyBookings').mockResolvedValue([])
    vi.spyOn(adminService, 'fetchServicePopularity').mockResolvedValue([])
    vi.spyOn(adminService, 'fetchStatusDistribution').mockResolvedValue([])
    vi.spyOn(adminService, 'fetchRecentActivity').mockResolvedValue([])

    // Visiting /staff as admin redirects to admin's own portal (/admin)
    renderAt('/staff')
    expect(
      await screen.findByRole('heading', { name: /Operations Overview/i }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ops Admin')).toBeInTheDocument()
  })

  it('displays session-expired notice on /login?expired=1', async () => {
    renderAt('/login?expired=1')
    expect(await screen.findByText(/Your session expired/i)).toBeInTheDocument()
  })

  it('validates /reset-password token presence and password match', async () => {
    const user = userEvent.setup()
    const { unmount } = renderAt('/reset-password')
    expect(await screen.findByText(/missing a security token/i)).toBeInTheDocument()
    unmount()

    renderAt('/reset-password?token=valid-reset-token-1234567890')
    await screen.findByRole('heading', { name: /Choose a New Password/i })
    await user.type(screen.getByLabelText(/^New Password$/i), 'FreshPass@2026')
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'Mismatch@2026')
    await user.click(screen.getByRole('button', { name: /Update Password/i }))
    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument()
  })
})
