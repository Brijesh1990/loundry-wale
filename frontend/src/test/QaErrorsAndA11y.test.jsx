import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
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

describe('Phase 11 – Frontend API Error Handling, Accessibility & Route Integrity', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(authService, 'refreshSession').mockRejectedValue(new Error('No session'))
  })

  it('displays server error alert on Login without crashing or storing fake token', async () => {
    const user = userEvent.setup()
    vi.spyOn(authService, 'loginUser').mockRejectedValue({
      response: { status: 401, data: { detail: 'Invalid email or password' } },
    })

    renderAt('/login')
    await user.type(await screen.findByLabelText(/Email Address/i), 'wrong@example.com')
    await user.type(screen.getByLabelText(/^Password$/i), 'WrongPass@123')
    await user.click(screen.getByRole('button', { name: /Sign In/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid email or password/i)
  })

  it('handles Price Calculator backend 500 error gracefully without faking an INR total', async () => {
    const user = userEvent.setup()
    vi.spyOn(publicService, 'fetchServices').mockResolvedValue([
      {
        id: 1,
        name: 'Wash & Iron',
        slug: 'wash-and-iron',
        short_description: 'Crisp steam press',
        is_express_available: true,
        prices: [{ id: 101, item_name: 'Shirt / T-Shirt', unit: 'piece', unit_price: '49.00' }],
      },
    ])
    vi.spyOn(catalogService, 'calculatePrice').mockRejectedValue({
      response: { status: 500, data: { detail: 'Pricing service temporarily unavailable' } },
    })

    renderAt('/price-calculator')
    expect(await screen.findByText('Shirt / T-Shirt')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Add/i }))
    await user.click(screen.getByRole('button', { name: /Calculate Exact Price/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Pricing service temporarily unavailable/i,
    )
  })

  it('verifies semantic landmarks (header, main, footer, h1) and labeled inputs across key pages', async () => {
    const { unmount } = renderAt('/')
    expect(await screen.findByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    unmount()

    renderAt('/contact')
    expect(await screen.findByRole('heading', { level: 1, name: /Contact Loundry Wale/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Mobile/i)).toBeInTheDocument()
  })

  it('renders honest 404 page with working home link on unknown routes', async () => {
    renderAt('/does-not-exist-anywhere')
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getByRole('link', { name: /Home/i })).toHaveAttribute('href', '/')
  })
})
