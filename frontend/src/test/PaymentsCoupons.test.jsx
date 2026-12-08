import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as orderService from '../services/orderService'
import * as paymentService from '../services/paymentService'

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
    full_name: 'Meera Nair',
    email: 'meera@example.com',
    phone: '+919845011223',
    role: 'customer',
    role_name: 'Customer',
    permissions: [],
    is_active: true,
    referral_code: 'LWMEERA1',
  },
}

const ADMIN_SESSION = {
  access_token: 'admin-jwt',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 2,
    full_name: 'Admin User',
    email: 'admin@loundrywale.in',
    phone: '+919876543210',
    role: 'super_admin',
    role_name: 'Super Admin',
    permissions: ['payments:manage', 'coupons:manage'],
    is_active: true,
    referral_code: 'LWADMIN1',
  },
}

describe('Phase 8 – Razorpay Payments, Refunds & Coupons', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    delete window.Razorpay
  })

  afterEach(() => {
    delete window.Razorpay
  })

  it('renders customer payment history table with INR totals and gateway reference', async () => {
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)
    vi.spyOn(paymentService, 'listMyPayments').mockResolvedValue({
      items: [
        {
          id: 11,
          order_id: 42,
          order_number: 'ORD-261205-PAY001',
          customer_id: 1,
          customer_name: 'Meera Nair',
          method: 'online',
          gateway: 'razorpay',
          gateway_order_id: 'order_rzp_001',
          gateway_payment_id: 'pay_rzp_verified_1',
          amount: '645.46',
          currency: 'INR',
          status: 'captured',
          refund_amount: '0.00',
          paid_at: '2026-12-05T11:30:00',
          created_at: '2026-12-05T11:25:00',
        },
      ],
      total: 1,
      page: 1,
      page_size: 25,
      pages: 1,
    })

    renderAt('/payments')
    expect(await screen.findByText('ORD-261205-PAY001')).toBeInTheDocument()
    expect(screen.getByText('pay_rzp_verified_1')).toBeInTheDocument()
    expect(screen.getByText(/₹645\.46/)).toBeInTheDocument()
    expect(screen.getByText('Paid')).toBeInTheDocument()
  })

  it('runs Razorpay Checkout from OrderTrackingPage and verifies HMAC signature on backend', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)

    const trackingMock = vi.spyOn(orderService, 'fetchOrderTracking').mockResolvedValue({
      order_id: 42,
      order_number: 'ORD-261205-PAY002',
      booking_id: 42,
      booking_number: 'LW-261205-BOOK02',
      status: 'booking_confirmed',
      payment_status: 'pending',
      payment_method: 'online',
      delivery_type: 'standard',
      pickup_slot: { slot_date: '2026-12-06', label: '9:00 AM – 11:00 AM' },
      address_snapshot: {
        line1: '12 HSR Layout',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560102',
      },
      estimated_delivery_at: '2026-12-08T11:00:00',
      subtotal: '500.00',
      express_surcharge: '0.00',
      delivery_charge: '0.00',
      discount_amount: '0.00',
      tax_rate: '18.00',
      tax_amount: '90.00',
      total_amount: '590.00',
      items: [
        {
          id: 1,
          service_name: 'Wash & Fold',
          item_name: 'Laundry Load',
          unit: 'kg',
          unit_price: '100.00',
          quantity: '5',
          line_total: '500.00',
        },
      ],
      timeline: [],
    })

    const createOrderSpy = vi.spyOn(paymentService, 'createRazorpayOrder').mockResolvedValue({
      payment_id: 15,
      order_id: 42,
      order_number: 'ORD-261205-PAY002',
      key_id: 'rzp_test_demo123',
      razorpay_order_id: 'order_test_999',
      amount_paise: 59000,
      amount: '590.00',
      currency: 'INR',
      customer_name: 'Meera Nair',
      customer_email: 'meera@example.com',
      customer_phone: '+919845011223',
    })
    vi.spyOn(paymentService, 'loadRazorpayCheckoutScript').mockResolvedValue(true)
    const verifySpy = vi.spyOn(paymentService, 'verifyRazorpayPayment').mockResolvedValue({
      id: 15,
      status: 'captured',
    })

    window.Razorpay = vi.fn(function mockRazorpay(options) {
      return {
        on: vi.fn(),
        open: vi.fn(() => {
          options.handler({
            razorpay_order_id: 'order_test_999',
            razorpay_payment_id: 'pay_test_777',
            razorpay_signature: 'valid_hmac_signature_hex_value',
          })
        }),
      }
    })

    renderAt('/orders/42/track')
    const payBtn = await screen.findByRole('button', { name: /Pay Online/i }, { timeout: 4000 })
    await user.click(payBtn)

    expect(createOrderSpy).toHaveBeenCalledWith(42)
    expect(verifySpy).toHaveBeenCalledWith({
      razorpay_order_id: 'order_test_999',
      razorpay_payment_id: 'pay_test_777',
      razorpay_signature: 'valid_hmac_signature_hex_value',
    })
    expect(trackingMock).toHaveBeenCalledTimes(2)
  })

  it('allows Admin to settle COD payment and process refund on AdminPaymentsPage', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(ADMIN_SESSION)
    vi.spyOn(paymentService, 'adminListPayments').mockResolvedValue({
      items: [
        {
          id: 21,
          order_id: 50,
          order_number: 'ORD-261205-COD01',
          customer_id: 1,
          customer_name: 'Meera Nair',
          method: 'cod',
          gateway: null,
          gateway_payment_id: null,
          amount: '350.00',
          currency: 'INR',
          status: 'created',
          refund_amount: '0.00',
          created_at: '2026-12-05T10:00:00',
        },
        {
          id: 22,
          order_id: 51,
          order_number: 'ORD-261205-ONL01',
          customer_id: 1,
          customer_name: 'Meera Nair',
          method: 'online',
          gateway: 'razorpay',
          gateway_payment_id: 'pay_live_test_22',
          amount: '700.00',
          currency: 'INR',
          status: 'captured',
          refund_amount: '0.00',
          created_at: '2026-12-05T10:15:00',
        },
      ],
      total: 2,
      page: 1,
      page_size: 30,
      pages: 1,
    })
    const markPaidSpy = vi.spyOn(paymentService, 'adminMarkCodPaid').mockResolvedValue({})
    const refundSpy = vi.spyOn(paymentService, 'adminRefundPayment').mockResolvedValue({})

    renderAt('/admin/payments')
    expect(await screen.findByText('ORD-261205-COD01')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Mark Paid/i }))
    expect(markPaidSpy).toHaveBeenCalledWith(21)

    await user.click(screen.getByRole('button', { name: /^Refund$/i }))
    expect(await screen.findByText(/Refund Order ORD-261205-ONL01/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Process Refund/i }))
    expect(refundSpy).toHaveBeenCalledWith(22, {
      amount: '700.00',
      reason: 'Admin initiated refund',
    })
  })

  it('allows Admin to list and create promotional coupons on AdminCouponsPage', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(ADMIN_SESSION)
    vi.spyOn(paymentService, 'adminListCoupons').mockResolvedValue([
      {
        id: 1,
        code: 'WELCOME20',
        description: '20% off your first order',
        discount_type: 'percent',
        discount_value: '20.00',
        max_discount: '250.00',
        min_order_amount: '299.00',
        valid_from: '2026-01-01T00:00:00',
        valid_until: '2026-12-31T23:59:59',
        usage_limit: 500,
        per_user_limit: 1,
        used_count: 12,
        is_active: true,
        created_at: '2026-01-01T00:00:00',
      },
    ])
    const createSpy = vi.spyOn(paymentService, 'adminCreateCoupon').mockResolvedValue({
      id: 2,
      code: 'FESTIVE25',
    })

    renderAt('/admin/coupons')
    expect(await screen.findByText('WELCOME20')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Create Coupon/i }))
    await user.type(screen.getByLabelText(/Coupon Code/i), 'festive25')
    await user.type(screen.getByLabelText(/Description/i), 'Festive laundry discount')
    await user.click(screen.getByRole('button', { name: /Save Coupon/i }))

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'FESTIVE25',
        description: 'Festive laundry discount',
        discount_type: 'percent',
      }),
    )
  })

  it('opens Razorpay Test-Card Sandbox modal and verifies test card success on backend', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'refreshSession').mockResolvedValue(CUSTOMER_SESSION)
    vi.spyOn(orderService, 'fetchOrderTracking').mockResolvedValue({
      order_id: 77,
      order_number: 'ORD-261208-SIM77',
      booking_id: 77,
      booking_number: 'LW-261208-SIM77',
      status: 'booking_confirmed',
      payment_status: 'pending',
      payment_method: 'online',
      delivery_type: 'standard',
      pickup_slot: { slot_date: '2026-12-09', label: '2:00 PM – 4:00 PM' },
      address_snapshot: {
        line1: '12 HSR Layout',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560102',
      },
      estimated_delivery_at: '2026-12-11T16:00:00',
      subtotal: '237.00',
      express_surcharge: '0.00',
      delivery_charge: '49.00',
      discount_amount: '0.00',
      tax_rate: '18.00',
      tax_amount: '51.48',
      total_amount: '337.48',
      items: [],
      timeline: [],
    })

    vi.spyOn(paymentService, 'createRazorpayOrder').mockResolvedValue({
      payment_id: 91,
      order_id: 77,
      order_number: 'ORD-261208-SIM77',
      key_id: 'rzp_test_simulator',
      mode: 'test_simulator',
      razorpay_order_id: 'order_sim_abcdef123456',
      amount_paise: 33748,
      amount: '337.48',
      currency: 'INR',
      customer_name: 'Meera Nair',
      customer_email: 'meera@example.com',
      customer_phone: '+919845011223',
    })
    const simAuthSpy = vi.spyOn(paymentService, 'simulateRazorpayCard').mockResolvedValue({
      outcome: 'success',
      razorpay_order_id: 'order_sim_abcdef123456',
      razorpay_payment_id: 'pay_sim_9876543210ab',
      razorpay_signature: 'sim_hmac_signature_hex',
    })
    const verifySpy = vi.spyOn(paymentService, 'verifyRazorpayPayment').mockResolvedValue({
      id: 91,
      status: 'captured',
    })

    renderAt('/orders/77/track')
    const payBtn = await screen.findByRole('button', { name: /Pay Online/i }, { timeout: 4000 })
    await user.click(payBtn)

    expect(await screen.findByText(/Razorpay Test-Card Sandbox/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Test Success\)/i }))

    expect(simAuthSpy).toHaveBeenCalledWith({
      razorpay_order_id: 'order_sim_abcdef123456',
      outcome: 'success',
      card_brand: 'Visa Test',
      card_last4: '1111',
    })
    expect(verifySpy).toHaveBeenCalledWith({
      razorpay_order_id: 'order_sim_abcdef123456',
      razorpay_payment_id: 'pay_sim_9876543210ab',
      razorpay_signature: 'sim_hmac_signature_hex',
    })
  })
})
