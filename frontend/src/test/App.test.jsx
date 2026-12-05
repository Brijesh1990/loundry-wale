import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import * as healthService from '../services/healthService'
import { formatINR, isValidIndianPhone, isValidPincode } from '../utils/format'

describe('App shell', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('shows API and database status from the backend', async () => {
    vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({
      status: 'ok', database: 'up', environment: 'test', version: '0.1.0',
    })
    render(<MemoryRouter><App /></MemoryRouter>)
    expect(await screen.findByText(/API: ok/)).toBeInTheDocument()
    expect(screen.getByText(/Database: up/)).toBeInTheDocument()
  })

  it('shows a friendly error when the API is unreachable', async () => {
    vi.spyOn(healthService, 'fetchHealth').mockRejectedValue(new Error('Network Error'))
    render(<MemoryRouter><App /></MemoryRouter>)
    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument()
  })
})

describe('India-specific helpers', () => {
  it('formats INR', () => {
    expect(formatINR(1250)).toBe('₹1,250.00')
    expect(formatINR('125000.5')).toBe('₹1,25,000.50')
  })
  it('validates Indian mobile numbers', () => {
    expect(isValidIndianPhone('9876543210')).toBe(true)
    expect(isValidIndianPhone('+91 9876543210')).toBe(true)
    expect(isValidIndianPhone('5876543210')).toBe(false)
    expect(isValidIndianPhone('98765')).toBe(false)
  })
  it('validates pincodes', () => {
    expect(isValidPincode('560001')).toBe(true)
    expect(isValidPincode('060001')).toBe(false)
    expect(isValidPincode('56001')).toBe(false)
  })
})
