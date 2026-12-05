import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as orderService from '../services/orderService'
import * as engagementService from '../services/engagementService'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const CUSTOMER_SESSION = {
  access_token: 'cust-jwt',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 1,
    full_name: 'Kavya Menon',
    email: 'kavya@example.com',
    phone: '+919845088111',
    role: 'customer',
    role_name: 'Customer',
    permissions: [],
    is_active: true,
    referral_code: 'LWKAVYA1',
  },
}

const ADMIN_SESSION = {
  access_token: 'admin-jwt',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 2,
    full_name: 'Super Admin',
    email: 'admin@loundrywale.in',
    phone: '+919876543210',
    role: 'super_admin',
    role_name: 'Super Admin',
    permissions: ['reviews:moderate', 'tickets:manage', 'settings:manage', 'services:manage', 'reports:view'],
    is_active: true,
    referral_code: 'LWSUPER1',
  },
}

describe('Phase 10 – Reviews, Support Tickets, Notifications & CMS Settings', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(engagementService, 'fetchUnreadCount').mockResolvedValue({ unread_count: 2 })
    vi.spyOn(engagementService, 'listNotifications').mockResolvedValue([
      {
        id: 101,
        type: 'order_status',
        title: 'Order ORD-261205-DEL001: Delivered',
        message: 'Fresh laundry delivered at your doorstep!',
        link: '/orders/42/track',
        is_read: false,
        created_at: '2026-12-05T10:00:00',
      },
    ])
  })

  it('allows customer to open support tickets and mark notifications read via NotificationBell', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)
    vi.spyOn(engagementService, 'listMyTickets').mockResolvedValue([])
    const createSpy = vi.spyOn(engagementService, 'createTicket').mockResolvedValue({
      id: 10,
      ticket_number: 'TKT-261205-ABC123',
      subject: 'Delicate silk saree instructions',
    })
    const markAllSpy = vi.spyOn(engagementService, 'markAllNotificationsRead').mockResolvedValue()

    renderAt('/support')
    expect(await screen.findByText(/No support tickets yet/i)).toBeInTheDocument()

    // NotificationBell interaction
    await user.click(screen.getByRole('button', { name: /Open notifications/i }))
    expect(await screen.findByText('Order ORD-261205-DEL001: Delivered')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Mark all read/i }))
    expect(markAllSpy).toHaveBeenCalled()

    // Create a support ticket
    await user.click(screen.getByRole('button', { name: /New Support Ticket/i }))
    await user.type(screen.getByLabelText(/Subject/i), 'Delicate silk saree instructions')
    await user.type(screen.getByLabelText(/Details/i), 'Please dry clean only with mild solvent.')
    await user.click(screen.getByRole('button', { name: /Submit Ticket/i }))

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Delicate silk saree instructions',
        category: 'order',
      }),
    )
  })

  it('renders post-delivery review form on OrderTrackingPage and submits rating', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)
    vi.spyOn(orderService, 'fetchOrderTracking').mockResolvedValue({
      order_id: 42,
      order_number: 'ORD-261205-DEL001',
      booking_id: 42,
      booking_number: 'LW-261205-BOOK01',
      status: 'delivered',
      payment_status: 'paid',
      payment_method: 'online',
      delivery_type: 'standard',
      pickup_slot: { slot_date: '2026-12-04', label: '9:00 AM – 11:00 AM' },
      address_snapshot: { line1: '88B Koramangala', city: 'Bengaluru', state: 'Karnataka', pincode: '560034' },
      estimated_delivery_at: '2026-12-05T11:00:00',
      subtotal: '500.00',
      express_surcharge: '0.00',
      delivery_charge: '0.00',
      discount_amount: '0.00',
      tax_rate: '18.00',
      tax_amount: '90.00',
      total_amount: '590.00',
      items: [],
      timeline: [],
    })
    const reviewSpy = vi.spyOn(engagementService, 'submitOrderReview').mockResolvedValue({ id: 5 })

    renderAt('/orders/42/track')
    expect(await screen.findByText(/Rate Your Laundry Experience/i)).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText(/Share how your garments/i), 'Crisp steam press!')
    await user.click(screen.getByRole('button', { name: /Submit Verified Review/i }))

    expect(reviewSpy).toHaveBeenCalledWith(42, { rating: 5, comment: 'Crisp steam press!' })
    expect(await screen.findByText(/Your verified review has been saved/i)).toBeInTheDocument()
  })

  it('allows Admin to moderate reviews and update Business Settings CMS', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(ADMIN_SESSION)
    vi.spyOn(engagementService, 'adminListReviews').mockResolvedValue([
      {
        id: 1,
        order_id: 42,
        order_number: 'ORD-261205-DEL001',
        customer_id: 1,
        customer_name: 'Kavya Menon',
        rating: 5,
        comment: 'Crisp steam press!',
        is_published: true,
        created_at: '2026-12-05T11:00:00',
      },
    ])
    const modSpy = vi.spyOn(engagementService, 'adminModerateReview').mockResolvedValue({})

    const { unmount } = renderAt('/admin/reviews')
    expect(await screen.findByText('Crisp steam press!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Hide from Public/i }))
    expect(modSpy).toHaveBeenCalledWith(1, false)
    unmount()

    vi.spyOn(engagementService, 'adminListSettings').mockResolvedValue([
      { key: 'support_hours', value: '8 AM – 9 PM', is_public: true, updated_at: '2026-12-05T10:00:00' },
    ])
    vi.spyOn(engagementService, 'adminListServiceAreas').mockResolvedValue([])
    vi.spyOn(engagementService, 'adminListBanners').mockResolvedValue([])
    vi.spyOn(engagementService, 'adminListFaqs').mockResolvedValue([])
    vi.spyOn(engagementService, 'adminListContactMessages').mockResolvedValue([])
    vi.spyOn(engagementService, 'adminListNewsletterSubscribers').mockResolvedValue([])
    const saveSpy = vi.spyOn(engagementService, 'adminUpsertSetting').mockResolvedValue({})

    renderAt('/admin/settings')
    const input = await screen.findByLabelText(/Value for support_hours/i)
    await user.clear(input)
    await user.type(input, '7 AM – 10 PM Daily')
    await user.click(screen.getByRole('button', { name: /^Save$/i }))
    expect(saveSpy).toHaveBeenCalledWith('support_hours', {
      value: '7 AM – 10 PM Daily',
      is_public: true,
    })
  })
})
