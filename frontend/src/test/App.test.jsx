import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as authService from '../services/authService'
import * as publicService from '../services/publicService'
import { formatINR, isValidIndianPhone, isValidPincode } from '../utils/format'
import { validateStrongPassword } from '../utils/validators'

function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Phase 2 – Public website & navigation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    const notFound = { response: { status: 404 } }
    vi.spyOn(authService, 'refreshSession').mockRejectedValue({ response: { status: 401 } })
    vi.spyOn(publicService, 'fetchServices').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchCategories').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchServiceBySlug').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchOffers').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchFaqs').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchTestimonials').mockRejectedValue(notFound)
  })

  it('renders Homepage with required brand headline, CTAs, and sections', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: /Laundry Day\? Leave It to Us!/i })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Schedule Pickup/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /View Services/i })).toBeInTheDocument()
    expect(screen.getByText(/Check Pickup Availability in Your Area/i)).toBeInTheDocument()
    expect(screen.getByText(/How Loundry Wale Works/i)).toBeInTheDocument()
    expect(screen.getByText(/Why Households Choose Loundry Wale/i)).toBeInTheDocument()
    expect(screen.getByText(/Try 24-Hour Express Laundry/i)).toBeInTheDocument()
    expect(screen.getByText(/Special Launch Offers/i)).toBeInTheDocument()
    expect(screen.getByText(/Frequently Asked Questions/i)).toBeInTheDocument()
  })

  it('opens and closes the mobile navigation drawer', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await screen.findByRole('heading', { name: /Laundry Day\?/i })

    const toggle = screen.getByRole('button', { name: /Open navigation menu/i })
    await user.click(toggle)
    expect(screen.getByRole('dialog', { name: /Mobile navigation/i })).toBeInTheDocument()

    const closeBtn = screen.getAllByRole('button', { name: /Close navigation menu/i })[0]
    await user.click(closeBtn)
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Mobile navigation/i })).not.toBeInTheDocument()
    })
  })

  it('opens Schedule Pickup modal and transitions steps without faking booking success', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await screen.findByRole('heading', { name: /Laundry Day\?/i })

    await user.click(screen.getAllByRole('button', { name: /Schedule Pickup/i })[0])
    expect(await screen.findByText(/Schedule a Doorstep Pickup/i)).toBeInTheDocument()
    expect(screen.getByText(/Select Services & Garments/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Next$/i }))
    expect(await screen.findByText(/Choose Pickup Address/i)).toBeInTheDocument()
    expect(screen.getByText(/Real MySQL bookings only/i)).toBeInTheDocument()
  })

  it.each([
    ['/about', /Reimagining Everyday Laundry Care/i],
    ['/services', /Our Laundry & Cleaning Services/i],
    ['/services/wash-and-fold', /Garment Rate Card/i],
    ['/pricing', /Clear, Honest Laundry Pricing/i],
    ['/how-it-works', /Tracked at Every Step/i],
    ['/offers', /Exclusive Laundry Savings/i],
    ['/contact', /Contact Loundry Wale/i],
    ['/faq', /Frequently Asked Questions/i],
    ['/login', /Welcome Back/i],
    ['/register', /Create Your Customer Account/i],
    ['/privacy-policy', /Privacy Policy/i],
    ['/terms', /Terms & Conditions/i],
    ['/non-existent-route', /Looks like this sock went missing/i],
  ])('renders route %s cleanly', async (route, headingPattern) => {
    renderAt(route)
    expect(await screen.findByRole('heading', { name: headingPattern })).toBeInTheDocument()
  })
})

describe('Phase 2 – Form validation & honest API handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    const notFound = { response: { status: 404 } }
    vi.spyOn(authService, 'refreshSession').mockRejectedValue({ response: { status: 401 } })
    vi.spyOn(publicService, 'fetchServices').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchOffers').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchFaqs').mockRejectedValue(notFound)
    vi.spyOn(publicService, 'fetchTestimonials').mockRejectedValue(notFound)
  })

  it('validates Indian 6-digit pincode before calling backend service-area API', async () => {
    const user = userEvent.setup()
    const checkSpy = vi
      .spyOn(publicService, 'checkServiceArea')
      .mockRejectedValue({ response: { status: 404 } })

    renderAt('/')
    const input = await screen.findByLabelText(/Enter 6-digit Indian pincode/i)
    const submit = screen.getByRole('button', { name: /Check Availability/i })

    await user.type(input, '012345')
    await user.click(submit)
    expect(await screen.findByText(/valid 6-digit Indian pincode/i)).toBeInTheDocument()
    expect(checkSpy).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, '560102')
    await user.click(submit)
    expect(checkSpy).toHaveBeenCalledWith('560102')
    expect(await screen.findByText(/Pincode 560102 validated/i)).toBeInTheDocument()
  })

  it('validates Registration form Indian phone and strong password rules', async () => {
    const user = userEvent.setup()
    renderAt('/register')
    await screen.findByRole('heading', { name: /Create Your Customer Account/i })

    await user.type(screen.getByLabelText(/Full Name/i), 'Riya Patel')
    await user.type(screen.getByLabelText(/Email Address/i), 'riya@example.com')
    await user.type(screen.getByLabelText(/Mobile Number/i), '5123456789')
    await user.type(screen.getByLabelText(/^Password/i), 'weak')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))

    expect(await screen.findByText(/valid 10-digit Indian mobile number/i)).toBeInTheDocument()
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument()
  })

  it('validates Contact form required fields and Indian phone', async () => {
    const user = userEvent.setup()
    renderAt('/contact')
    await screen.findByRole('heading', { name: /Contact Loundry Wale/i })

    await user.click(screen.getByRole('button', { name: /Send Message/i }))
    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument()
    expect(screen.getByText(/Mobile number is required/i)).toBeInTheDocument()
    expect(screen.getByText(/Email is required/i)).toBeInTheDocument()
  })
})

describe('India-specific helpers & password policy', () => {
  it('formats INR properly', () => {
    expect(formatINR(1250)).toBe('₹1,250.00')
    expect(formatINR('125000.5')).toBe('₹1,25,000.50')
  })

  it('validates Indian mobile numbers and pincodes', () => {
    expect(isValidIndianPhone('9876543210')).toBe(true)
    expect(isValidIndianPhone('+91 9876543210')).toBe(true)
    expect(isValidIndianPhone('5876543210')).toBe(false)
    expect(isValidPincode('560001')).toBe(true)
    expect(isValidPincode('060001')).toBe(false)
  })

  it('enforces strong password rules', () => {
    expect(validateStrongPassword('Loundry@2026', 'user@example.com')).toBe(true)
    expect(validateStrongPassword('user@2026A', 'user@example.com')).toMatch(/email username/i)
    expect(validateStrongPassword('Sh1!', 'a@b.com')).toMatch(/8 characters/i)
  })
})
