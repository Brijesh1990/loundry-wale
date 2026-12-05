import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as orderService from '../services/orderService'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Phase 7 – Order Tracking, Staff Portal & Operator Hub', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders customer live order tracking timeline and opens GST invoice modal', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue({
      access_token: 'cust-jwt',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 1,
        full_name: 'Arjun Mehta',
        email: 'arjun@example.com',
        phone: '+919845099887',
        role: 'customer',
        role_name: 'Customer',
        permissions: [],
        is_active: true,
        referral_code: 'LWARJUN1',
      },
    })

    vi.spyOn(orderService, 'fetchOrderTracking').mockResolvedValue({
      order_id: 42,
      order_number: 'ORD-261205-TRACK1',
      booking_id: 42,
      booking_number: 'LW-261205-BOOK01',
      status: 'washing',
      payment_status: 'pending',
      payment_method: 'cod',
      delivery_type: 'standard',
      pickup_slot: { slot_date: '2026-12-06', label: '9:00 AM – 11:00 AM' },
      address_snapshot: { line1: '14B Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038' },
      estimated_delivery_at: '2026-12-08T11:00:00',
      subtotal: '498.00',
      express_surcharge: '0.00',
      delivery_charge: '49.00',
      discount_amount: '0.00',
      tax_rate: '18.00',
      tax_amount: '98.46',
      total_amount: '645.46',
      assigned_rider_name: 'Ravi Rider',
      items: [
        { id: 1, service_name: 'Eco Dry Cleaning', item_name: 'Formal Blazer', unit: 'piece', unit_price: '249.00', quantity: '2', line_total: '498.00' },
      ],
      timeline: [
        { id: 1, to_status: 'booking_confirmed', note: 'Booking confirmed', created_at: '2026-12-05T10:00:00' },
        { id: 2, to_status: 'washing', note: 'Eco solvent wash started', created_at: '2026-12-06T14:00:00' },
      ],
    })

    vi.spyOn(orderService, 'fetchOrderInvoice').mockResolvedValue({
      invoice_number: 'INV-261205-TRACK1',
      business_name: 'Loundry Wale',
      business_address: 'HSR Layout, Bengaluru',
      business_phone: '+91 98765 43210',
      business_email: 'care@loundrywale.in',
      order_number: 'ORD-261205-TRACK1',
      booking_number: 'LW-261205-BOOK01',
      customer_name: 'Arjun Mehta',
      customer_phone: '+919845099887',
      items: [
        { id: 1, service_name: 'Eco Dry Cleaning', item_name: 'Formal Blazer', unit: 'piece', unit_price: '249.00', quantity: '2', line_total: '498.00' },
      ],
      subtotal: '498.00',
      express_surcharge: '0.00',
      delivery_charge: '49.00',
      discount_amount: '0.00',
      tax_rate: '18.00',
      tax_amount: '98.46',
      total_amount: '645.46',
    })

    renderAt('/orders/42/track')
    expect(await screen.findByText('ORD-261205-TRACK1')).toBeInTheDocument()
    expect(screen.getByText('Ravi Rider')).toBeInTheDocument()
    expect(screen.getByText(/Eco solvent wash started/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /View GST Invoice/i }))
    expect(await screen.findByText(/Tax Invoice INV-261205-TRACK1/i)).toBeInTheDocument()
  })

  it('allows Delivery Staff to accept and advance an assigned pickup task', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue({
      access_token: 'staff-jwt',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 20,
        full_name: 'Ravi Rider',
        email: 'ravi@example.com',
        phone: '+919845000020',
        role: 'delivery_staff',
        role_name: 'Delivery Staff',
        permissions: [],
        is_active: true,
        referral_code: 'LWSTAFF1',
      },
    })
    vi.spyOn(orderService, 'fetchStaffDashboard').mockResolvedValue({
      assigned_pickups: 1,
      assigned_deliveries: 0,
      pending_tasks: 1,
      completed_tasks: 2,
    })
    vi.spyOn(orderService, 'fetchStaffTasks').mockResolvedValue([
      {
        assignment_id: 7,
        assignment_type: 'pickup',
        assignment_status: 'accepted',
        order_id: 42,
        order_number: 'ORD-261205-PICK01',
        booking_number: 'LW-261205-BOOK01',
        order_status: 'pickup_assigned',
        payment_method: 'cod',
        payment_status: 'pending',
        total_amount: '645.46',
        customer_name: 'Arjun Mehta',
        customer_phone: '+919845099887',
        address_snapshot: { line1: '14B Indiranagar', city: 'Bengaluru', pincode: '560038' },
        pickup_date: '2026-12-06',
        pickup_window: '9:00 AM – 11:00 AM',
        next_statuses: ['picked_up'],
        can_collect_cod: false,
      },
    ])
    vi.spyOn(orderService, 'fetchStaffHistory').mockResolvedValue([])
    const statusSpy = vi.spyOn(orderService, 'staffUpdateOrderStatus').mockResolvedValue({})

    renderAt('/staff')
    expect(await screen.findByText('ORD-261205-PICK01')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Mark Picked Up/i }))
    expect(statusSpy).toHaveBeenCalledWith(42, { to_status: 'picked_up' })
  })

  it('allows Laundry Operator to inspect and advance a facility queue order', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue({
      access_token: 'op-jwt',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 30,
        full_name: 'Kiran Operator',
        email: 'kiran@example.com',
        phone: '+919845000030',
        role: 'laundry_operator',
        role_name: 'Laundry Operator',
        permissions: [],
        is_active: true,
        referral_code: 'LWOP0001',
      },
    })
    vi.spyOn(orderService, 'fetchOperatorDashboard').mockResolvedValue({
      received_at_facility: 1,
      inspection_in_progress: 0,
      washing: 0,
      drying: 0,
      ironing: 0,
      quality_check: 0,
      ready_for_delivery: 0,
      total_in_facility: 1,
    })
    vi.spyOn(orderService, 'fetchOperatorOrders').mockResolvedValue([
      {
        order_id: 42,
        order_number: 'ORD-261205-FAC001',
        booking_number: 'LW-261205-BOOK01',
        status: 'received_at_facility',
        delivery_type: 'express',
        inspection_notes: null,
        special_instructions: 'Cold wash only',
        estimated_delivery_at: '2026-12-07T11:00:00',
        items: [{ id: 1, service_name: 'Wash & Iron', item_name: 'Shirt', unit: 'piece', quantity: '5' }],
        next_statuses: ['inspection_in_progress'],
      },
    ])
    const opSpy = vi.spyOn(orderService, 'operatorUpdateOrderStatus').mockResolvedValue({})

    renderAt('/operator')
    expect(await screen.findByText('ORD-261205-FAC001')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Move to Inspection in Progress/i }))
    expect(opSpy).toHaveBeenCalledWith(42, { to_status: 'inspection_in_progress' })
  })
})
