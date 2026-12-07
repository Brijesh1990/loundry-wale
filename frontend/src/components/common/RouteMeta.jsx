import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const DEFAULT_META = {
  title: 'Loundry Wale – Your Laundry, Our Responsibility',
  description:
    'Doorstep laundry, eco dry cleaning, steam ironing, and sneaker spa across India with 100% separate wash, transparent INR pricing, and live order tracking.',
  robots: 'index,follow',
}

const ROUTE_META = [
  {
    match: (p) => p === '/',
    title: 'Loundry Wale – Your Laundry, Our Responsibility',
    description:
      'Schedule doorstep laundry, eco dry cleaning, and steam pressing across India. Free pickup above ₹499, transparent ₹ pricing, and live stage tracking.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/services' || p.startsWith('/services/'),
    title: 'Laundry & Dry Cleaning Services | Loundry Wale',
    description:
      'Explore Wash & Fold, Wash & Iron, Eco Dry Cleaning, Steam Ironing, Shoe & Sneaker Spa, and Home Textile Care with per-kg and per-piece INR rates.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/pricing',
    title: 'Transparent ₹ Pricing | Loundry Wale',
    description:
      'View clear Indian Rupee laundry, dry cleaning, and steam ironing prices with instant GST billing and zero hidden charges.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/price-calculator',
    title: 'Instant Laundry Price Calculator (INR) | Loundry Wale',
    description:
      'Estimate your exact laundry and dry cleaning bill in Indian Rupees with express turnaround options and coupon discounts.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/how-it-works',
    title: 'How Doorstep Laundry Works | Loundry Wale',
    description:
      'From 2-hour doorstep pickup and 100% separate RO-water wash to 6-stage quality checks and fresh delivery.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/offers',
    title: 'Laundry Offers & Coupon Codes | Loundry Wale',
    description:
      'Save on your next laundry pickup with verified Loundry Wale coupon codes and first-order discounts.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/about',
    title: 'About Loundry Wale – Hygienic Laundry Care in India',
    description:
      'Learn how Loundry Wale delivers spotless garment care with RO-purified water, eco-safe solvents, and vetted doorstep riders.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/faq',
    title: 'Frequently Asked Questions | Loundry Wale',
    description:
      'Answers on pickup timings, 24-hour express laundry, fabric care, Razorpay payments, and cancellation policies.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/contact',
    title: 'Contact Loundry Wale Support',
    description:
      'Reach Loundry Wale customer care for doorstep pickup assistance, bulk laundry plans, or service area inquiries.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/privacy-policy',
    title: 'Privacy Policy | Loundry Wale',
    description: 'How Loundry Wale safeguards your personal details, addresses, and payment privacy.',
    robots: 'index,follow',
  },
  {
    match: (p) => p === '/terms',
    title: 'Terms & Conditions | Loundry Wale',
    description: 'Service terms, garment care standards, cancellations, and refund policies for Loundry Wale.',
    robots: 'index,follow',
  },
  {
    match: (p) =>
      p.startsWith('/admin') ||
      p.startsWith('/dashboard') ||
      p.startsWith('/book') ||
      p.startsWith('/bookings') ||
      p.startsWith('/orders') ||
      p.startsWith('/addresses') ||
      p.startsWith('/payments') ||
      p.startsWith('/support') ||
      p.startsWith('/profile') ||
      p.startsWith('/staff') ||
      p.startsWith('/operator') ||
      p === '/reset-password',
    title: 'Loundry Wale Portal',
    description: 'Authenticated portal for Loundry Wale customers, operations, and staff.',
    robots: 'noindex,nofollow',
  },
]

function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * Synchronises route-aware SEO meta tags (description, Open Graph, robots, canonical)
 * across public pages while keeping private/admin portals noindex.
 */
export default function RouteMeta() {
  const { pathname } = useLocation()

  useEffect(() => {
    const matched = ROUTE_META.find((entry) => entry.match(pathname)) || DEFAULT_META
    upsertMeta('name', 'description', matched.description)
    upsertMeta('name', 'robots', matched.robots)
    upsertMeta('property', 'og:title', matched.title)
    upsertMeta('property', 'og:description', matched.description)
    if (typeof window !== 'undefined' && window.location?.origin) {
      upsertCanonical(`${window.location.origin}${pathname}`)
    }
  }, [pathname])

  return null
}
