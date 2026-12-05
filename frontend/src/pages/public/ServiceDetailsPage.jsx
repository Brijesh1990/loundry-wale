import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchServiceBySlug } from '../../services/publicService'
import { FALLBACK_SERVICES, resolveServiceImage } from '../../utils/publicCatalogFallback'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'
import ServiceCard from '../../components/common/ServiceCard'

export default function ServiceDetailsPage() {
  const { slug } = useParams()
  const { openSchedulePickup } = useOutletContext()

  const fallbackService = FALLBACK_SERVICES.find((s) => s.slug === slug) || null
  const { data: service, isLive } = usePublicData(
    () => fetchServiceBySlug(slug),
    fallbackService,
    `service-${slug}`,
  )

  useDocumentTitle(service ? service.name : 'Service Not Found')

  if (!service) {
    return (
      <PageTransition>
        <section className="mx-auto max-w-2xl px-4 py-20 text-center">
          <h1 className="font-display text-3xl font-bold text-primary">Service Not Found</h1>
          <p className="mt-3 text-muted">
            We couldn’t find the laundry service you requested. Browse our full service menu below.
          </p>
          <Button variant="primary" to="/services" className="mt-6">
            <ArrowLeft className="h-4 w-4" /> Back to Services
          </Button>
        </section>
      </PageTransition>
    )
  }

  const related = FALLBACK_SERVICES.filter((s) => s.slug !== service.slug).slice(0, 3)

  return (
    <PageTransition>
      {/* Breadcrumb + Hero */}
      <section className="bg-white border-b border-slate-200/80 py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-600 hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> All Services
          </Link>

          <div className="mt-6 grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6" data-aos="fade-right">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary">{service.category_name || service.name}</Badge>
                {service.is_express_available && (
                  <Badge tone="accent">
                    <Zap className="h-3.5 w-3.5" /> {service.turnaround_hours_express}h Express Available
                  </Badge>
                )}
              </div>
              <h1 className="mt-4 font-display text-3xl font-extrabold text-primary sm:text-4xl">
                {service.name}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted">{service.description}</p>

              {/* Key specs */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-surface p-3.5">
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <Clock className="h-3.5 w-3.5 text-secondary" /> Standard
                  </span>
                  <p className="mt-1 font-display text-base font-bold text-primary">
                    {service.turnaround_hours_standard} Hours
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-surface p-3.5">
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <Zap className="h-3.5 w-3.5 text-accent-600" /> Express
                  </span>
                  <p className="mt-1 font-display text-base font-bold text-primary">
                    {service.turnaround_hours_express
                      ? `${service.turnaround_hours_express} Hours`
                      : 'Standard Only'}
                  </p>
                </div>
                <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-surface p-3.5 sm:col-span-1">
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-secondary" /> Min. Order
                  </span>
                  <p className="mt-1 font-display text-base font-bold text-primary">
                    {formatINR(service.min_order_amount)}
                  </p>
                </div>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button variant="primary" size="lg" onClick={openSchedulePickup}>
                  <CalendarCheck className="h-5 w-5" /> Schedule Pickup
                </Button>
                <Button variant="outline" size="lg" to="/price-calculator">
                  Estimate in Price Calculator
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6" data-aos="fade-left">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-primary-50 shadow-xl">
                <img
                  src={resolveServiceImage(service)}
                  alt={service.name}
                  className="aspect-4/3 w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Highlights + Price Table + Care Process */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Rate card */}
          <div className="lg:col-span-7" data-aos="fade-up">
            <Card className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-primary">
                  Garment Rate Card (INR)
                </h2>
                <Badge tone={isLive ? 'secondary' : 'neutral'}>
                  {isLive ? 'Live Database Rates' : 'Configurable Starter Rates'}
                </Badge>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[260px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-muted">
                      <th className="py-3 pr-4">Item / Package</th>
                      <th className="px-3 py-3">Unit</th>
                      <th className="py-3 pl-4 text-right">Rate (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(service.prices || []).map((row) => (
                      <tr key={row.id || row.item_name} className="hover:bg-surface/70">
                        <td className="py-3.5 pr-4 font-medium text-ink">{row.item_name}</td>
                        <td className="px-3 py-3.5 text-muted">per {row.unit}</td>
                        <td className="py-3.5 pl-4 text-right font-display font-bold text-primary">
                          {formatINR(row.unit_price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex items-start gap-2 rounded-xl bg-surface p-3.5 text-xs text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <span>
                  All prices are managed by Loundry Wale administrators in MySQL and calculated
                  authoritatively on the backend (plus applicable GST &amp; express/delivery rules).
                </span>
              </div>
            </Card>
          </div>

          {/* Highlights & Steps */}
          <div className="space-y-6 lg:col-span-5" data-aos="fade-up" data-aos-delay="80">
            {Array.isArray(service.highlights) && service.highlights.length > 0 && (
              <Card className="p-6">
                <h2 className="font-display text-lg font-bold text-primary">What’s Included</h2>
                <ul className="mt-4 space-y-2.5 text-sm text-ink">
                  {service.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {Array.isArray(service.process) && service.process.length > 0 && (
              <Card className="p-6">
                <h2 className="font-display text-lg font-bold text-primary">Care Workflow</h2>
                <ol className="mt-4 space-y-3 text-sm text-muted">
                  {service.process.map((step, idx) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="pt-0.5 text-ink">{step}</span>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>
        </div>
      </section>

      {/* Related services */}
      <section className="border-t border-slate-200/80 bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-primary">Other Services You May Need</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item, idx) => (
              <ServiceCard key={item.slug} service={item} aosDelay={idx * 60} />
            ))}
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
