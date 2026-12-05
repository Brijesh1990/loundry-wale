import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as publicService from '../services/publicService'
import * as catalogService from '../services/catalogService'
import * as bookingService from '../services/bookingService'

const CUSTOMER_SESSION = {
  access_token: 'cust-jwt',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 7,
    full_name: 'Meera Iyer',
    email: 'meera@example.com',
    phone: '+919845012345',
    role: 'customer',
    role_name: 'Customer',
    permissions: [],
    is_active: true,
    referral_code: 'LWMEERA1',
  },
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Phase 6 – 6-Step Booking Wizard & Customer Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)
  })

  it('completes all 6 booking steps with server price quote and Idempotency-Key', async () => {
    const user = userEvent.setup()

    vi.spyOn(publicService, 'fetchServices').mockResolvedValue([
      {
        id: 3,
        slug: 'dry-cleaning',
        name: 'Eco Dry Cleaning',
        min_order_amount: '249.00',
        turnaround_hours_standard: 72,
        turnaround_hours_express: 24,
        is_express_available: true,
        prices: [{ id: 301, item_name: 'Formal Blazer / Jacket', unit: 'piece', unit_price: '249.00' }],
      },
    ])
    vi.spyOn(bookingService, 'listAddresses').mockResolvedValue([
      {
        id: 11,
        label: 'home',
        contact_name: 'Meera Iyer',
        contact_phone: '+919845012345',
        line1: 'Flat 402, Palm Grove',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560102',
        is_default: true,
        is_serviceable: true,
      },
    ])
    vi.spyOn(bookingService, 'listPickupSlots').mockResolvedValue([
      {
        id: 55,
        slot_date: '2026-12-06',
        start_time: '09:00:00',
        end_time: '11:00:00',
        label: '9:00 AM – 11:00 AM',
        capacity: 10,
        booked_count: 2,
        available: 8,
        is_full: false,
      },
    ])
    vi.spyOn(catalogService, 'calculatePrice').mockResolvedValue({
      lines: [
        {
          service_id: 3,
          service_price_id: 301,
          service_name: 'Eco Dry Cleaning',
          item_name: 'Formal Blazer / Jacket',
          unit: 'piece',
          unit_price: '249.00',
          quantity: '2',
          line_total: '498.00',
        },
      ],
      delivery_type: 'standard',
      subtotal: '498.00',
      express_surcharge: '0.00',
      express_surcharge_percent: '0.00',
      delivery_charge: '49.00',
      free_delivery_threshold: '499.00',
      discount: '0.00',
      coupon: null,
      coupon_message: null,
      tax_rate: '18.00',
      tax_amount: '98.46',
      total: '645.46',
      currency: 'INR',
      min_order_required: '249.00',
      min_order_ok: true,
      estimated_turnaround_hours: 72,
    })
    const createSpy = vi.spyOn(bookingService, 'createBooking').mockResolvedValue({
      id: 99,
      booking_number: 'LW-261205-ABC123',
      pickup_slot: { slot_date: '2026-12-06', label: '9:00 AM – 11:00 AM' },
      total_amount: '645.46',
      status: 'confirmed',
      order: { id: 99, order_number: 'ORD-261205-XYZ789', status: 'booking_confirmed' },
    })

    renderAt('/book')
    await screen.findByText('Formal Blazer / Jacket')

    // Step 1: add blazer (qty 1 -> 2)
    await user.click(screen.getByRole('button', { name: /^Add$/i }))
    await user.click(screen.getByRole('button', { name: /Increase Formal Blazer/i }))
    await user.click(screen.getByRole('button', { name: /Continue/i }))

    // Step 2: address already preselected -> continue
    await screen.findByText(/Step 2: Choose Pickup Address/i)
    await user.click(screen.getByRole('button', { name: /Continue/i }))

    // Step 3: pickup slot already preselected -> continue
    await screen.findByText(/9:00 AM – 11:00 AM/i)
    await user.click(screen.getByRole('button', { name: /Continue/i }))

    // Step 4: delivery preference -> continue to summary
    await screen.findByText(/Step 4: Delivery Preferences/i)
    await user.click(screen.getByRole('button', { name: /Continue/i }))

    // Step 5: server total appears -> confirm booking
    expect(await screen.findByText('₹645.46')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Confirm Booking/i }))

    // Step 6: confirmation rendered
    expect(await screen.findByText('LW-261205-ABC123')).toBeInTheDocument()
    expect(createSpy).toHaveBeenCalledTimes(1)
    expect(createSpy.mock.calls[0][1]).toBeTruthy() // Idempotency-Key present
  })

  it('renders Customer Dashboard KPIs and upcoming pickup from live API', async () => {
    vi.spyOn(bookingService, 'fetchCustomerDashboard').mockResolvedValue({
      total_bookings: 4,
      active_orders: 1,
      completed_orders: 3,
      cancelled_orders: 0,
      pending_payments_count: 1,
      pending_payments_amount: '645.46',
      upcoming_pickup: {
        booking_id: 99,
        booking_number: 'LW-261205-ABC123',
        order_id: 99,
        order_number: 'ORD-261205-XYZ789',
        order_status: 'booking_confirmed',
        pickup_date: '2026-12-06',
        pickup_window: '9:00 AM – 11:00 AM',
        city: 'Bengaluru',
        pincode: '560102',
        total_amount: '645.46',
      },
      recent_bookings: [],
    })

    renderAt('/dashboard')
    expect(await screen.findByText('LW-261205-ABC123')).toBeInTheDocument()
    expect(screen.getAllByText('₹645.46').length).toBeGreaterThan(0)
  })
})
