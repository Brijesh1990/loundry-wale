import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { CalendarCheck, Calculator, Info, Truck, Zap, ReceiptIndianRupee, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchServices } from '../../services/publicService'
import { FALLBACK_SERVICES } from '../../utils/publicCatalogFallback'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function PricingPage() {
  useDocumentTitle('Pricing')
  const { openSchedulePickup } = useOutletContext()
  const [activeSlug, setActiveSlug] = useState('all')

  const { data: services, isLive } = usePublicData(fetchServices, FALLBACK_SERVICES, 'pricing-services')
  const list = Array.isArray(services) ? services : FALLBACK_SERVICES
  const visibleServices = activeSlug === 'all' ? list : list.filter((s) => s.slug === activeSlug)

  return (
    <PageTransition>
      {/* Hero */}
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl" data-aos="fade-up">
              <Badge tone="accent">Transparent INR Rate Card</Badge>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
                Clear, Honest Laundry Pricing
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
                Every rate is displayed upfront in Indian Rupees (₹). Final order totals—including
                coupons, express options, and GST—are always computed authoritatively by our server.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button variant="accent" size="lg" to="/price-calculator">
                <Calculator className="h-5 w-5" /> Price Calculator
              </Button>
              <Button variant="secondary" size="lg" onClick={openSchedulePickup}>
                <CalendarCheck className="h-5 w-5" /> Schedule Pickup
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Charge Summary Cards */}
      <section className="border-b border-slate-200/80 bg-white py-8">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-surface p-4">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
            <div>
              <p className="font-display text-sm font-bold text-primary">Pickup &amp; Delivery</p>
              <p className="mt-0.5 text-xs text-muted">
                Free on orders above ₹499 (₹49 standard fee below threshold; configurable).
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-surface p-4">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
            <div>
              <p className="font-display text-sm font-bold text-primary">Express Turnaround</p>
              <p className="mt-0.5 text-xs text-muted">
                24-hr priority service available on eligible categories (configurable surcharge).
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-surface p-4">
            <ReceiptIndianRupee className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-display text-sm font-bold text-primary">Server-Verified Totals</p>
              <p className="mt-0.5 text-xs text-muted">
                Use our{' '}
                <Link to="/price-calculator" className="font-semibold text-secondary-600 hover:underline">
                  interactive Price Calculator
                </Link>{' '}
                for live server-verified totals.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Category tabs + Tables */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter pricing by service">
              <button
                type="button"
                role="tab"
                aria-selected={activeSlug === 'all'}
                onClick={() => setActiveSlug('all')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeSlug === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-white text-muted border border-slate-200 hover:border-primary/40 hover:text-primary'
                }`}
              >
                All Categories
              </button>
              {list.map((svc) => (
                <button
                  key={svc.slug}
                  type="button"
                  role="tab"
                  aria-selected={activeSlug === svc.slug}
                  onClick={() => setActiveSlug(svc.slug)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeSlug === svc.slug
                      ? 'bg-primary text-white'
                      : 'bg-white text-muted border border-slate-200 hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {svc.name}
                </button>
              ))}
            </div>

            <Badge tone={isLive ? 'secondary' : 'primary'}>
              {isLive ? 'Live MySQL Pricing' : 'Admin-Configurable Starter Rates'}
            </Badge>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {visibleServices.map((svc, idx) => (
              <Card key={svc.slug} data-aos="fade-up" data-aos-delay={(idx % 2) * 70} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-primary-50/50 px-5 py-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-primary">{svc.name}</h2>
                    <p className="text-xs text-muted">
                      Standard: {svc.turnaround_hours_standard}h
                      {svc.turnaround_hours_express ? ` · Express: ${svc.turnaround_hours_express}h` : ''}
                    </p>
                  </div>
                  <Link
                    to={`/services/${svc.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-600 hover:text-primary"
                  >
                    Service Details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="overflow-x-auto px-5 py-2">
                  <table className="w-full min-w-[240px] text-left text-sm">
                    <tbody className="divide-y divide-slate-100">
                      {(svc.prices || []).map((row) => (
                        <tr key={row.id || row.item_name}>
                          <td className="py-3 pr-3 font-medium text-ink">{row.item_name}</td>
                          <td className="px-2 py-3 text-xs text-muted">per {row.unit}</td>
                          <td className="py-3 pl-3 text-right font-display font-bold text-primary">
                            {formatINR(row.unit_price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-10 flex items-start gap-3 rounded-2xl border border-primary/15 bg-white p-5 text-xs leading-relaxed text-muted shadow-xs sm:text-sm">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
            <p>
              <strong>Note on configurable pricing:</strong> All item rates, express surcharges,
              delivery fees, and GST percentages are configurable by Loundry Wale admins in the
              MySQL database. Prices displayed here are starter reference values until live backend
              pricing APIs are activated in Phases 3–5.
            </p>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
