import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as adminService from '../services/adminService'
import * as orderService from '../services/orderService'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const SUPER_ADMIN_SESSION = {
  access_token: 'super-admin-jwt',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 1,
    full_name: 'Super Admin',
    email: 'admin@loundrywale.in',
    phone: '+919876543210',
    role: 'super_admin',
    role_name: 'Super Admin',
    permissions: [
      'reports:view',
      'users:manage',
      'staff:manage',
      'orders:view_all',
      'orders:assign',
      'services:manage',
      'payments:manage',
      'coupons:manage',
      'reviews:moderate',
      'tickets:manage',
      'settings:manage',
      'audit:view',
    ],
    is_active: true,
    referral_code: 'LWSUPER1',
  },
}

describe('Phase 9 – Admin Sidebar, Recharts Analytics, Staff/Customer CRUD & Reports', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(SUPER_ADMIN_SESSION)
  })

  it('renders all 17 Admin sidebar items and live DB analytics KPIs on /admin', async () => {
    vi.spyOn(adminService, 'fetchDashboardSummary').mockResolvedValue({
      total_revenue: '12450.50',
      total_customers: 48,
      total_bookings: 95,
      active_orders: 14,
      completed_orders: 76,
      pending_orders: 6,
      cancelled_orders: 5,
      total_staff: 9,
      today_pickups: 7,
    })
    vi.spyOn(adminService, 'fetchMonthlyRevenue').mockResolvedValue([
      { month: '2026-11', label: 'Nov 26', revenue: '5200.00', orders_count: 20 },
      { month: '2026-12', label: 'Dec 26', revenue: '7250.50', orders_count: 28 },
    ])
    vi.spyOn(adminService, 'fetchWeeklyBookings').mockResolvedValue([
      { date: '2026-12-05', label: 'Sat 05', bookings: 11, revenue: '4100.00' },
    ])
    vi.spyOn(adminService, 'fetchServicePopularity').mockResolvedValue([
      { service_id: 1, service_name: 'Eco Dry Cleaning', orders_count: 30, items_count: 64, revenue: '8200.00' },
    ])
    vi.spyOn(adminService, 'fetchStatusDistribution').mockResolvedValue([
      { status: 'washing', label: 'Washing / Dry Clean', count: 8 },
      { status: 'delivered', label: 'Delivered', count: 76 },
    ])
    vi.spyOn(adminService, 'fetchRecentActivity').mockResolvedValue([
      {
        id: 'hist-1',
        kind: 'order_status',
        title: 'Order ORD-261205-ABC123 → Washing / Dry Clean',
        subtitle: 'Loaded in eco drum',
        actor_name: 'Kiran Operator',
        created_at: '2026-12-05T10:30:00',
      },
    ])

    renderAt('/admin')

    expect(await screen.findByText(/₹12,450\.50/, {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByText('Order ORD-261205-ABC123 → Washing / Dry Clean')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: /Admin sidebar navigation/i })
    for (const label of [
      'Overview',
      'Customers',
      'Services',
      'Categories',
      'Pricing',
      'Bookings',
      'Orders',
      'Staff',
      'Pickup Management',
      'Delivery Management',
      'Payments',
      'Coupons',
      'Reviews',
      'Support Tickets',
      'Reports',
      'Settings',
    ]) {
      expect(within(nav).getByText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: /Logout/i })).toBeInTheDocument()
  })

  it('lists customers and opens customer profile detail modal on /admin/customers', async () => {
    const user = userEvent.setup()
    vi.spyOn(adminService, 'adminListCustomers').mockResolvedValue({
      items: [
        {
          id: 9,
          full_name: 'Ananya Sharma',
          email: 'ananya@example.com',
          phone: '+919845099112',
          is_active: true,
          referral_code: 'LWANA123',
          total_bookings: 4,
          total_spent: '2150.00',
          created_at: '2026-11-10T09:00:00',
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
      pages: 1,
    })
    vi.spyOn(adminService, 'adminGetCustomer').mockResolvedValue({
      id: 9,
      full_name: 'Ananya Sharma',
      email: 'ananya@example.com',
      phone: '+919845099112',
      is_active: true,
      referral_code: 'LWANA123',
      total_bookings: 4,
      total_spent: '2150.00',
      created_at: '2026-11-10T09:00:00',
      addresses: [
        {
          id: 1,
          label: 'home',
          line1: '77A Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560038',
        },
      ],
      recent_bookings: [],
    })

    renderAt('/admin/customers')
    expect(await screen.findByText('Ananya Sharma')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /View/i }))
    expect(await screen.findByText(/77A Indiranagar/i)).toBeInTheDocument()
    expect(screen.getByText('LWANA123')).toBeInTheDocument()
  })

  it('creates a new Delivery Staff account on /admin/staff', async () => {
    const user = userEvent.setup()
    vi.spyOn(adminService, 'adminListStaff').mockResolvedValue([])
    const createSpy = vi.spyOn(adminService, 'adminCreateStaff').mockResolvedValue({
      id: 55,
      full_name: 'Suresh Rider',
      role_code: 'delivery_staff',
      employee_code: 'LW-DEL-123456',
    })

    renderAt('/admin/staff')
    expect(await screen.findByText(/No staff accounts found/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add Staff Member/i }))
    await user.type(screen.getByLabelText(/Full Name/i), 'Suresh Rider')
    await user.type(screen.getByLabelText(/Email Address/i), 'suresh@loundrywale.in')
    await user.type(screen.getByLabelText(/Indian Mobile/i), '9845011223')
    await user.type(screen.getByLabelText(/Temporary Strong Password/i), 'StrongPass@123')
    await user.type(screen.getByLabelText(/Vehicle Number/i), 'KA01AB1234')
    await user.type(screen.getByLabelText(/Service Pincodes/i), '560102, 560034')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        full_name: 'Suresh Rider',
        email: 'suresh@loundrywale.in',
        role_code: 'delivery_staff',
        vehicle_number: 'KA01AB1234',
        service_pincodes: ['560102', '560034'],
      }),
    )
  })

  it('bulk-generates pickup slots on /admin/pickups and downloads CSV report on /admin/reports', async () => {
    const user = userEvent.setup()
    vi.spyOn(orderService, 'adminListOrders').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(orderService, 'adminListStaffOptions').mockResolvedValue([])
    vi.spyOn(adminService, 'adminListSlots').mockResolvedValue([])
    const genSpy = vi
      .spyOn(adminService, 'adminGenerateSlots')
      .mockResolvedValue({ created_count: 15, skipped_count: 0 })

    const { unmount } = renderAt('/admin/pickups')
    expect(await screen.findByRole('heading', { name: /Pickup Management/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Bulk Generate Slots/i }))
    await user.click(screen.getByRole('button', { name: /^Generate Slots$/i }))
    expect(genSpy).toHaveBeenCalled()
    unmount()

    vi.spyOn(adminService, 'adminFetchRevenueReport').mockResolvedValue({
      date_from: '2026-11-06',
      date_to: '2026-12-05',
      total_online: '8400.00',
      total_cod: '3100.00',
      total_refunded: '200.00',
      total_net_revenue: '11300.00',
      days: [],
    })
    vi.spyOn(adminService, 'adminFetchOrdersReport').mockResolvedValue({
      date_from: '2026-11-06',
      date_to: '2026-12-05',
      total_orders: 12,
      delivered_orders: 9,
      cancelled_orders: 1,
      gross_amount: '11500.00',
      rows: [],
    })
    vi.spyOn(adminService, 'adminListAuditLogs').mockResolvedValue({ items: [], total: 0 })
    const csvSpy = vi.spyOn(adminService, 'adminDownloadReportCsv').mockResolvedValue()

    renderAt('/admin/reports')
    expect(await screen.findByText(/₹11,300\.00/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Revenue CSV/i }))
    expect(csvSpy).toHaveBeenCalledWith('revenue', expect.any(Object))
  })
})
