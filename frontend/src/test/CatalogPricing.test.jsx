import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as publicService from '../services/publicService'
import * as catalogService from '../services/catalogService'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Phase 5 – Price Calculator & Admin Service Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(authService, 'refreshSession').mockRejectedValue({ response: { status: 401 } })
  })

  it('calls backend POST /pricing/calculate and renders server-verified INR breakdown', async () => {
    const user = userEvent.setup()
    vi.spyOn(publicService, 'fetchServices').mockResolvedValue([
      {
        id: 2,
        slug: 'wash-and-iron',
        category_slug: 'wash-and-iron',
        category_name: 'Wash & Iron',
        name: 'Wash & Steam Iron',
        short_description: 'Crisp steam-ironed daily wear.',
        min_order_amount: '199.00',
        turnaround_hours_standard: 48,
        turnaround_hours_express: 24,
        is_express_available: true,
        prices: [{ id: 201, item_name: 'Shirt / T-Shirt', unit: 'piece', unit_price: '25.00' }],
      },
    ])

    const calcSpy = vi.spyOn(catalogService, 'calculatePrice').mockResolvedValue({
      lines: [
        {
          service_id: 2,
          service_price_id: 201,
          service_name: 'Wash & Steam Iron',
          item_name: 'Shirt / T-Shirt',
          unit: 'piece',
          unit_price: '25.00',
          quantity: '2',
          line_total: '50.00',
        },
      ],
      delivery_type: 'standard',
      subtotal: '50.00',
      express_surcharge: '0.00',
      express_surcharge_percent: '0.00',
      delivery_charge: '49.00',
      free_delivery_threshold: '499.00',
      discount: '0.00',
      coupon: null,
      coupon_message: null,
      tax_rate: '18.00',
      tax_amount: '17.82',
      total: '116.82',
      currency: 'INR',
      min_order_required: '199.00',
      min_order_ok: false,
      estimated_turnaround_hours: 48,
    })

    renderAt('/price-calculator')
    expect(await screen.findByRole('heading', { name: /Dynamic Laundry Price Calculator/i })).toBeInTheDocument()
    await screen.findByText('Shirt / T-Shirt')

    // Add Shirt / T-Shirt and increment to 2
    await user.click(screen.getByRole('button', { name: /^Add$/i }))
    await user.click(screen.getByRole('button', { name: /Increase Shirt/i }))
    await user.click(screen.getByRole('button', { name: /Calculate Exact Price/i }))

    expect(calcSpy).toHaveBeenCalledWith({
      items: [{ service_price_id: 201, quantity: 2 }],
      delivery_type: 'standard',
      coupon_code: null,
      pincode: null,
    })
    expect(await screen.findByText('₹116.82')).toBeInTheDocument()
    expect(screen.getByText(/Server Verified/i)).toBeInTheDocument()
  })

  it('allows admin to view and add an item price on /admin/services', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue({
      access_token: 'admin-jwt',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 1,
        full_name: 'Super Admin',
        email: 'admin@example.com',
        phone: '+919876543210',
        role: 'admin',
        role_name: 'Admin',
        permissions: ['services:manage'],
        is_active: true,
        referral_code: 'LWADMIN',
      },
    })

    vi.spyOn(catalogService, 'adminListCategories').mockResolvedValue([
      { id: 1, name: 'Wash & Fold', slug: 'wash-and-fold', is_active: true, service_count: 1 },
    ])
    vi.spyOn(catalogService, 'adminListServices').mockResolvedValue([
      {
        id: 10,
        category_id: 1,
        category_name: 'Wash & Fold',
        name: 'Wash & Fold',
        slug: 'wash-and-fold',
        short_description: 'Separate wash',
        pricing_unit: 'per_kg',
        min_order_amount: '199.00',
        turnaround_hours_standard: 48,
        turnaround_hours_express: 24,
        is_express_available: true,
        is_active: true,
        is_featured: true,
        sort_order: 1,
        prices: [{ id: 101, item_name: 'Regular Wash', unit: 'kg', unit_price: '79.00', is_active: true, sort_order: 1 }],
      },
    ])
    const createPriceSpy = vi.spyOn(catalogService, 'adminCreateServicePrice').mockResolvedValue({
      id: 102,
      service_id: 10,
      item_name: 'Blanket Wash',
      unit: 'piece',
      unit_price: '199.00',
      is_active: true,
      sort_order: 2,
    })

    renderAt('/admin/services')
    expect(await screen.findByRole('heading', { name: /Service & Rate Card Management/i })).toBeInTheDocument()
    expect(await screen.findByText('Regular Wash')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add Item Price/i }))
    await user.type(screen.getByLabelText(/Garment \/ Item Name/i), 'Blanket Wash')
    await user.type(screen.getByLabelText(/Unit Price/i), '199')
    await user.click(screen.getByRole('button', { name: /Save Rate/i }))

    expect(createPriceSpy).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ item_name: 'Blanket Wash', unit_price: '199.00' }),
    )
  })
})
