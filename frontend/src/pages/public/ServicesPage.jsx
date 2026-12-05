import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Search, SlidersHorizontal, Zap, CalendarCheck } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchCategories, fetchServices } from '../../services/publicService'
import { FALLBACK_CATEGORIES, FALLBACK_SERVICES } from '../../utils/publicCatalogFallback'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import PageTransition from '../../components/ui/PageTransition'
import { ServiceCardSkeleton } from '../../components/ui/Skeleton'
import ServiceCard from '../../components/common/ServiceCard'

export default function ServicesPage() {
  useDocumentTitle('Our Services')
  const { openSchedulePickup } = useOutletContext()
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [expressOnly, setExpressOnly] = useState(false)
  const [query, setQuery] = useState('')

  const { data: categories } = usePublicData(fetchCategories, FALLBACK_CATEGORIES, 'categories')
  const { data: services, loading } = usePublicData(fetchServices, FALLBACK_SERVICES, 'services')

  const serviceList = Array.isArray(services) ? services : FALLBACK_SERVICES
  const categoryList = Array.isArray(categories) ? categories : FALLBACK_CATEGORIES

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return serviceList.filter((svc) => {
      if (selectedCategory !== 'all' && svc.category_slug !== selectedCategory) return false
      if (expressOnly && !svc.is_express_available) return false
      if (q) {
        const hay = `${svc.name} ${svc.category_name || ''} ${svc.short_description || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [serviceList, selectedCategory, expressOnly, query])

  return (
    <PageTransition>
      {/* Header */}
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl" data-aos="fade-up">
              <Badge tone="accent">Complete Fabric Care</Badge>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
                Our Laundry &amp; Cleaning Services
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
                Eight specialized garment and home-textile care services—each designed for Indian
                fabrics, transparent ₹ pricing, and reliable doorstep turnaround.
              </p>
            </div>
            <Button variant="secondary" size="lg" onClick={openSchedulePickup}>
              <CalendarCheck className="h-5 w-5" /> Schedule Pickup
            </Button>
          </div>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="border-b border-slate-200/80 bg-white py-5">
        <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Wash & Fold, Silk, Sneakers, Curtains…"
                aria-label="Search laundry services"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-slate-400 focus:border-secondary focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setExpressOnly((v) => !v)}
              aria-pressed={expressOnly}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                expressOnly
                  ? 'border-accent-600 bg-accent/25 text-primary'
                  : 'border-slate-200 bg-white text-muted hover:border-primary/30 hover:text-primary'
              }`}
            >
              <Zap className="h-4 w-4 text-accent-600" />
              Express Eligible Only
            </button>
          </div>

          {/* Category pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Service categories">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-primary text-white'
                  : 'bg-slate-100 text-muted hover:bg-primary-50 hover:text-primary'
              }`}
            >
              All Services ({serviceList.length})
            </button>
            {categoryList.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.slug}
                onClick={() => setSelectedCategory(cat.slug)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'bg-primary text-white'
                    : 'bg-slate-100 text-muted hover:bg-primary-50 hover:text-primary'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <ServiceCardSkeleton key={idx} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-card">
              <h2 className="font-display text-xl font-bold text-primary">No matching services found</h2>
              <p className="mt-2 text-sm text-muted">
                Try clearing your search or switching back to all service categories.
              </p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setQuery('')
                  setSelectedCategory('all')
                  setExpressOnly(false)
                }}
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((svc, idx) => (
                <ServiceCard key={svc.slug || svc.id} service={svc} aosDelay={(idx % 3) * 60} />
              ))}
            </div>
          )}
        </div>
      </section>
    </PageTransition>
  )
}
