import { test, expect } from '@playwright/test'

const VIEWPORTS = [
  { name: '320px-mobile', width: 320, height: 640 },
  { name: '375px-mobile', width: 375, height: 812 },
  { name: '425px-mobile', width: 425, height: 812 },
  { name: '768px-tablet', width: 768, height: 1024 },
  { name: '1024px-laptop', width: 1024, height: 768 },
  { name: '1440px-desktop', width: 1440, height: 900 },
]

const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/services',
  '/pricing',
  '/price-calculator',
  '/how-it-works',
  '/offers',
  '/contact',
  '/faq',
  '/login',
  '/register',
  '/privacy-policy',
  '/terms',
]

test.describe('Phase 11 – Responsive, Console, Broken Links, Images & Accessibility QA', () => {
  test('passes zero-overflow, zero-console-error, and broken-image checks across all 6 viewports', async ({
    page,
  }) => {
    const consoleErrors = []
    const pageErrors = []
    const serverErrors = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`)
    })

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      for (const route of ['/', '/services', '/price-calculator', '/contact', '/login']) {
        await page.goto(route, { waitUntil: 'networkidle' })
        // Scroll lazy images into view so we genuinely verify every photograph loads cleanly
        await page.evaluate(async () => {
          const imgs = Array.from(document.querySelectorAll('img'))
          for (const img of imgs) {
            if (img.loading === 'lazy') img.loading = 'eager'
          }
          await Promise.all(
            imgs.map(
              (img) =>
                img.complete
                  ? Promise.resolve()
                  : new Promise((res) => {
                      img.addEventListener('load', res, { once: true })
                      img.addEventListener('error', res, { once: true })
                    }),
            ),
          )
        })
        const metrics = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - window.innerWidth
          const brokenImgs = Array.from(document.querySelectorAll('img'))
            .filter((img) => img.offsetParent !== null && (!img.complete || img.naturalWidth === 0))
            .map((img) => img.src)
          const h1Count = document.querySelectorAll('h1').length
          const hasMain = Boolean(document.querySelector('main'))
          const hasHeader = Boolean(document.querySelector('header'))
          return { overflow, brokenImgs, h1Count, hasMain, hasHeader, title: document.title }
        })

        expect(metrics.overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(1)
        expect(metrics.brokenImgs, `Broken images on ${route} at ${vp.name}`).toEqual([])
        expect(metrics.h1Count, `Expected 1 <h1> on ${route}`).toBe(1)
        expect(metrics.hasMain, `Missing <main> on ${route}`).toBe(true)
        expect(metrics.hasHeader, `Missing <header> on ${route}`).toBe(true)
        expect(metrics.title.length, `Missing document title on ${route}`).toBeGreaterThan(5)
      }
    }

    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(serverErrors, `5xx responses: ${serverErrors.join('; ')}`).toEqual([])
  })

  test('verifies all 13 public routes, zero broken internal links, and load performance', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const timings = {}

    for (const route of PUBLIC_ROUTES) {
      const start = Date.now()
      await page.goto(route, { waitUntil: 'networkidle' })
      timings[route] = Date.now() - start
      await expect(page.locator('h1')).toBeVisible()
      await expect(page.getByText(/Page Not Found/i)).toHaveCount(0)
    }

    // Collect every unique internal link on the homepage & footer and verify none hit 404
    await page.goto('/', { waitUntil: 'networkidle' })
    const internalLinks = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href^="/"]')).map((a) =>
        a.getAttribute('href'),
      )
      return Array.from(new Set(links)).filter((h) => h && !h.startsWith('//'))
    })

    for (const href of internalLinks) {
      await page.goto(href, { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/404 — Page Not Found/i), `Broken internal link ${href}`).toHaveCount(0)
    }

    // Sanity performance budget on local dev server (< 5000ms per route)
    for (const [route, ms] of Object.entries(timings)) {
      expect(ms, `Slow load on ${route}: ${ms}ms`).toBeLessThan(5000)
    }
  })
})
