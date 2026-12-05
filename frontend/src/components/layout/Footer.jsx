import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin, Clock, ShieldCheck } from 'lucide-react'
import Logo from '../common/Logo'
import { DEFAULT_BUSINESS_INFO } from '../../utils/publicCatalogFallback'

const SERVICE_LINKS = [
  { label: 'Wash & Fold', to: '/services/wash-and-fold' },
  { label: 'Wash & Steam Iron', to: '/services/wash-and-iron' },
  { label: 'Eco Dry Cleaning', to: '/services/dry-cleaning' },
  { label: 'Steam Ironing', to: '/services/steam-ironing' },
  { label: 'Shoe & Sneaker Spa', to: '/services/shoe-cleaning' },
  { label: 'Carpet & Curtain Care', to: '/services/carpet-cleaning' },
]

const COMPANY_LINKS = [
  { label: 'About Us', to: '/about' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Special Offers', to: '/offers' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact Us', to: '/contact' },
]

const LEGAL_LINKS = [
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms & Conditions', to: '/terms' },
  { label: 'Customer Login', to: '/login' },
  { label: 'Create Account', to: '/register' },
]

const CURRENT_YEAR = new Date().getFullYear()

/** Professional brand footer with service shortcuts, cities, contact info & legal links. */
export default function Footer() {

  return (
    <footer className="bg-primary text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand column */}
          <div className="lg:col-span-4">
            <Logo variant="light" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              Doorstep laundry, eco dry cleaning, steam ironing, and specialty fabric care crafted
              for modern Indian homes. Hygienic individual washes with transparent ₹ pricing.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-medium text-accent">
              <ShieldCheck className="h-4 w-4 shrink-0 text-secondary" />
              100% Separate Wash Guarantee · RO Soft Water
            </div>
          </div>

          {/* Services */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">
              Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              {SERVICE_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="transition-colors hover:text-secondary">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              {COMPANY_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="transition-colors hover:text-secondary">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">
              Get in Touch
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <a
                  href={`tel:${DEFAULT_BUSINESS_INFO.phone.replace(/\s+/g, '')}`}
                  className="hover:text-white"
                >
                  {DEFAULT_BUSINESS_INFO.phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <a href={`mailto:${DEFAULT_BUSINESS_INFO.email}`} className="hover:text-white">
                  {DEFAULT_BUSINESS_INFO.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <span>{DEFAULT_BUSINESS_INFO.hours}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <span>{DEFAULT_BUSINESS_INFO.address}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Service cities strip */}
        <div className="mt-10 border-t border-white/12 pt-6">
          <p className="text-xs text-white/65">
            <span className="font-semibold text-white/85">Target Launch Cities:</span>{' '}
            {DEFAULT_BUSINESS_INFO.cities.join(' · ')}
          </p>
        </div>

        {/* Bottom bar */}
        <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-white/12 pt-6 text-xs text-white/65 sm:flex-row">
          <p>© {CURRENT_YEAR} Loundry Wale. All rights reserved. Prices shown in Indian Rupees (₹).</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="transition-colors hover:text-white">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
