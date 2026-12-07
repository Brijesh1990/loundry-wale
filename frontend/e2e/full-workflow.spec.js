import crypto from 'node:crypto'
import { test, expect } from '@playwright/test'

const RZP_TEST_SECRET = 'e2e_rzp_secret_123456'
const CUSTOMER_EMAIL = 'e2e.priya@example.com'
const CUSTOMER_PASS = 'StrongPass@123'

async function loginAs(page, email, password = 'StrongPass@123') {
  await page.goto('/login')
  await page.getByLabel(/Email Address/i).fill(email)
  await page.getByLabel(/^Password$/i).fill(password)
  await page.getByRole('button', { name: /Sign In/i }).click()
}

test.describe('Phase 11 – Full 11-Workflow End-to-End Platform Journey', () => {
  test('executes all 11 mandatory workflows end-to-end against live FastAPI & React', async ({
    page,
  }) => {
    const consoleErrors = []
    const pageErrors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // Intercept Razorpay Checkout external script in test mode so Checkout calls our
    // real backend HMAC-SHA256 verification endpoint without external network dependency.
    await page.route('https://checkout.razorpay.com/v1/checkout.js', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.Razorpay = function(options) {
            this.on = function() {};
            this.open = async function() {
              const paymentId = 'pay_e2e_' + Math.random().toString(16).slice(2, 10);
              const sig = await window.__signRzpE2E(options.order_id, paymentId);
              await options.handler({
                razorpay_order_id: options.order_id,
                razorpay_payment_id: paymentId,
                razorpay_signature: sig,
              });
            };
          };
        `,
      })
    })

    await page.exposeFunction('__signRzpE2E', (orderId, paymentId) =>
      crypto.createHmac('sha256', RZP_TEST_SECRET).update(`${orderId}|${paymentId}`).digest('hex'),
    )

    // =========================================================================
    // WORKFLOW 1: Customer Registration
    // =========================================================================
    await page.goto('/register')
    await page.getByLabel(/Full Name/i).fill('Priya E2E Customer')
    await page.getByLabel(/Email Address/i).fill(CUSTOMER_EMAIL)
    await page.getByLabel(/Mobile Number/i).fill('9845077889')
    await page.getByLabel(/^Password/i).fill(CUSTOMER_PASS)
    await page.getByLabel(/Confirm Password/i).fill(CUSTOMER_PASS)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: /Create Account/i }).click()

    await expect(page).toHaveURL(/\/login\?registered=1/)

    // =========================================================================
    // WORKFLOW 2: Customer Login
    // =========================================================================
    await loginAs(page, CUSTOMER_EMAIL, CUSTOMER_PASS)
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText(/Priya E2E Customer/i).first()).toBeVisible()

    // =========================================================================
    // WORKFLOW 3 & 4: Service Selection & Live Server Price Calculation
    // =========================================================================
    await page.goto('/services')
    await expect(page.getByRole('heading', { name: /Our Laundry & Cleaning Services/i })).toBeVisible()
    await expect(page.getByText('Dry Cleaning').first()).toBeVisible()

    await page.goto('/price-calculator')
    await expect(page.getByRole('heading', { name: /Dynamic Laundry Price Calculator/i })).toBeVisible()
    await page.getByRole('tab', { name: /Dry Cleaning/i }).click()
    const blazerRow = page.locator('div', { hasText: 'Formal Blazer / Jacket' }).filter({ has: page.getByRole('button', { name: /Add/i }) }).last()
    await blazerRow.getByRole('button', { name: /Add/i }).click()
    await page.getByRole('button', { name: /Calculate Exact Price/i }).click()
    await expect(page.getByText(/Estimated Total|Final Total|Subtotal/i).first()).toBeVisible()

    // =========================================================================
    // WORKFLOW 5: Complete 6-Step Booking Creation (Online Razorpay + Coupon)
    // =========================================================================
    await page.goto('/book')
    await expect(page.getByRole('heading', { name: /Step 1: Select Services & Garments/i })).toBeVisible()
    await page.getByRole('button', { name: /Dry Cleaning/i }).first().click()
    const wizRow = page.locator('div', { hasText: 'Formal Blazer / Jacket' }).filter({ has: page.getByRole('button', { name: /Add/i }) }).last()
    await wizRow.getByRole('button', { name: /Add/i }).click()
    await page.getByRole('button', { name: /Increase Formal Blazer/i }).click()
    await page.getByRole('button', { name: /Continue/i }).click()

    // Step 2: Add Indian Address (560034 serviceable)
    await expect(page.getByRole('heading', { name: /Step 2: Choose Pickup Address/i })).toBeVisible()
    const formVisible = await page.getByRole('heading', { name: 'New Doorstep Address' }).isVisible()
    if (!formVisible) {
      await page.getByRole('button', { name: /Add New Address/i }).click()
    }
    const addrForm = page.locator('form', { hasText: 'New Doorstep Address' })
    await addrForm.locator('input').nth(0).fill('Priya E2E')
    await addrForm.locator('input').nth(1).fill('9845077889')
    await addrForm.locator('input').nth(2).fill('45A Koramangala 6th Block')
    await addrForm.locator('input').nth(4).fill('Bengaluru')
    await addrForm.locator('input').nth(5).fill('560034')
    await addrForm.getByRole('button', { name: /Save Address/i }).click()
    await expect(page.getByText(/560034/)).toBeVisible()
    await page.getByRole('button', { name: /Continue/i }).click()

    // Step 3: Select Pickup Slot
    await expect(page.getByRole('heading', { name: /Step 3: Choose Pickup Date/i })).toBeVisible()
    await page.locator('button', { hasText: /spots left/i }).first().click()
    await page.getByRole('button', { name: /Continue/i }).click()

    // Step 4: Delivery Preferences
    await expect(page.getByRole('heading', { name: /Step 4: Delivery Preferences/i })).toBeVisible()
    await page.getByRole('button', { name: /Continue/i }).click()

    // Step 5: Apply WELCOME20 Coupon + Select Online (Razorpay) + Confirm Booking
    await expect(page.getByRole('heading', { name: /Step 5: Review Server-Verified Summary/i })).toBeVisible()
    await page.getByLabel(/Apply Promo Coupon/i).fill('WELCOME20')
    await page.getByRole('button', { name: /^Apply$/i }).click()
    await expect(page.getByText(/Discount \(WELCOME20\)/i)).toBeVisible()
    await page.getByRole('button', { name: /Online \(Razorpay\)/i }).click()
    await page.getByRole('button', { name: /Confirm Booking/i }).click()

    // Step 6: Booking Confirmed!
    await expect(page.getByRole('heading', { name: /Booking Confirmed!/i })).toBeVisible()
    const orderNumber = (await page.locator('span.font-mono', { hasText: /^ORD-/ }).textContent())?.trim()
    expect(orderNumber).toMatch(/^ORD-/)

    // =========================================================================
    // WORKFLOW 11: Payment Verification in Test Mode (Real HMAC-SHA256 on Backend)
    // =========================================================================
    await page.getByRole('button', { name: /Pay Online/i }).click()
    await expect(page.getByText(/^Paid$/i).first()).toBeVisible()

    // Navigate to Booking Detail -> Order Tracking to capture the tracking URL
    await page.getByRole('link', { name: /View Booking Details/i }).click()
    await expect(page).toHaveURL(/\/bookings\/\d+/)
    await page.getByRole('link', { name: /Track Live Order/i }).click()
    await expect(page).toHaveURL(/\/orders\/\d+\/track/)
    const trackingUrl = page.url()

    // =========================================================================
    // WORKFLOW 6: Admin Login & Recharts Dashboard Verification
    // =========================================================================
    await page.getByRole('button', { name: /Sign Out/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, 'e2e.admin@loundrywale.in')
    await expect(page).toHaveURL(/\/admin/)
    await expect(page.getByRole('heading', { name: /Operations Overview/i })).toBeVisible()
    await expect(page.getByRole('navigation', { name: /Admin sidebar navigation/i })).toBeVisible()

    // =========================================================================
    // WORKFLOW 7: Admin Order Assignment (Pickup Rider + Laundry Operator)
    // =========================================================================
    await page.goto('/admin/orders')
    await expect(page.getByText(orderNumber)).toBeVisible()
    await page.locator('tr', { hasText: orderNumber }).getByRole('link', { name: /Manage/i }).click()
    await expect(page).toHaveURL(/\/admin\/orders\/\d+/)

    // Assign Pickup Rider
    await page.locator('select').first().selectOption('pickup')
    const riderSelect = page.locator('select').nth(1)
    await expect(riderSelect).toContainText('Ravi E2E Rider')
    await riderSelect.selectOption({ label: 'Ravi E2E Rider (+919845000002)' }).catch(async () => {
      const optVal = await riderSelect.locator('option', { hasText: 'Ravi E2E Rider' }).getAttribute('value')
      await riderSelect.selectOption(optVal)
    })
    await page.getByRole('button', { name: /Assign Staff/i }).click()
    await expect(page.getByText(/Pickup Assigned/i).first()).toBeVisible()

    // Assign Laundry Operator
    await page.locator('select').first().selectOption('processing')
    const opSelect = page.locator('select').nth(1)
    const opVal = await opSelect.locator('option', { hasText: 'Kiran E2E Operator' }).getAttribute('value')
    await opSelect.selectOption(opVal)
    await page.getByRole('button', { name: /Assign Staff/i }).click()
    await expect(page.locator('li', { hasText: 'Kiran E2E Operator' })).toBeVisible()

    // =========================================================================
    // WORKFLOW 9 (Part A): Delivery Staff Pickup Status Updates
    // =========================================================================
    await page.getByRole('button', { name: /Logout/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, 'e2e.rider@loundrywale.in')
    await expect(page).toHaveURL(/\/staff/)
    await expect(page.getByText(orderNumber)).toBeVisible()

    await page.getByRole('button', { name: /Accept Task/i }).click()
    await page.getByRole('button', { name: /Mark Picked Up/i }).click()
    await expect(page.getByText(/Picked Up/i).first()).toBeVisible()
    await page.getByRole('button', { name: /Mark Received at Facility/i }).click()
    await expect(page.getByText(/No active tasks assigned yet/i)).toBeVisible()

    // =========================================================================
    // WORKFLOW 8: Laundry Operator Processing (Facility Pipeline)
    // =========================================================================
    await page.getByRole('button', { name: /Sign Out/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, 'e2e.operator@loundrywale.in')
    await expect(page).toHaveURL(/\/operator/)
    await expect(page.getByText(orderNumber)).toBeVisible()

    await page.getByPlaceholder(/Log stain, button, or fabric inspection notes/i).fill('No stains found; eco dry clean approved')
    await page.getByRole('button', { name: /Save Inspection/i }).click()

    for (const nextBtn of [
      /Move to Inspection in Progress/i,
      /Move to Washing/i,
      /Move to Drying/i,
      /Move to Steam Ironing/i,
      /Move to Quality Check/i,
      /Move to Ready for Delivery/i,
    ]) {
      await page.getByRole('button', { name: nextBtn }).click()
    }
    await expect(page.getByText(/Moved order to Ready for Delivery/i)).toBeVisible()
    await page.waitForLoadState('networkidle')

    // =========================================================================
    // WORKFLOW 9 (Part B): Admin Delivery Dispatch + Delivery Staff Final Drop
    // =========================================================================
    await page.getByRole('button', { name: /Sign Out/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, 'e2e.admin@loundrywale.in')
    await expect(page).toHaveURL(/\/admin/)
    await page.goto('/admin/deliveries')
    await expect(page.getByText(orderNumber)).toBeVisible()
    const delSelect = page.getByLabel(`Assign delivery rider for ${orderNumber}`)
    const delVal = await delSelect.locator('option', { hasText: 'Ravi E2E Rider' }).getAttribute('value')
    await delSelect.selectOption(delVal)
    await page.getByRole('button', { name: /Assign Delivery/i }).click()
    await expect(page.getByText(/Delivery partner assigned/i)).toBeVisible()
    await page.waitForLoadState('networkidle')

    await page.getByRole('button', { name: /Logout/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, 'e2e.rider@loundrywale.in')
    await expect(page).toHaveURL(/\/staff/)
    await expect(page.getByText(orderNumber)).toBeVisible()
    await page.getByRole('button', { name: /Accept Task/i }).click()
    await page.getByRole('button', { name: /Mark Out for Delivery/i }).click()
    await page.getByRole('button', { name: /Mark Delivered/i }).click()
    await expect(page.getByText(/No active tasks assigned yet/i)).toBeVisible()

    // =========================================================================
    // WORKFLOW 10: Customer Order Tracking, GST Invoice & Verified Review
    // =========================================================================
    await page.getByRole('button', { name: /Sign Out/i }).click()
    await expect(page).toHaveURL(/\/login/)
    await loginAs(page, CUSTOMER_EMAIL, CUSTOMER_PASS)
    await expect(page).toHaveURL(/\/dashboard/)
    await page.goto(trackingUrl)

    await expect(page.getByText(orderNumber)).toBeVisible()
    await expect(page.getByText(/^Delivered$/i).first()).toBeVisible()
    await expect(page.getByText(/^Paid$/i).first()).toBeVisible()

    // Open GST Invoice Modal
    await page.getByRole('button', { name: /View GST Invoice/i }).click()
    await expect(page.getByText(/Tax Invoice INV-/i)).toBeVisible()
    await page.getByRole('button', { name: /Close/i }).first().click().catch(() => page.keyboard.press('Escape'))

    // Submit Post-Delivery Verified 5-Star Review
    await expect(page.getByRole('heading', { name: /Rate Your Laundry Experience/i })).toBeVisible()
    await page.getByPlaceholder(/Share how your garments/i).fill('Super crisp blazers and on-time doorstep delivery!')
    await page.getByRole('button', { name: /Submit Verified Review/i }).click()
    await expect(page.getByText(/Thank you! Your verified review has been saved/i)).toBeVisible()

    // Zero uncaught JS or browser console errors across the entire 11-workflow journey!
    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('; ')}`).toEqual([])
    expect(consoleErrors, `Browser console errors: ${consoleErrors.join('; ')}`).toEqual([])
  })
})
