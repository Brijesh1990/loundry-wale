import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Clock, Zap } from 'lucide-react'
import { formatINR } from '../../utils/format'
import { resolveServiceImage } from '../../utils/publicCatalogFallback'
import Badge from '../ui/Badge'

/**
 * Interactive Service Card with Framer Motion hover lift, crisp photo,
 * starting indicative price in ₹, turnaround time, and detail link.
 */
export default function ServiceCard({ service, aosDelay = 0 }) {
  const startingPrice =
    service.starting_price ??
    (Array.isArray(service.prices) && service.prices.length > 0
      ? Math.min(...service.prices.map((p) => Number(p.unit_price)))
      : null)
  const unitLabel = service.unit_label || service.prices?.[0]?.unit || 'item'

  return (
    <motion.article
      data-aos="fade-up"
      data-aos-delay={aosDelay}
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition-shadow duration-300 hover:shadow-card-hover"
    >
      <Link to={`/services/${service.slug}`} className="relative block aspect-4/3 overflow-hidden bg-primary-50">
        <img
          src={resolveServiceImage(service)}
          alt={service.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/55 via-transparent to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {service.is_express_available && (
            <Badge tone="accent" className="shadow-xs">
              <Zap className="h-3 w-3" /> Express
            </Badge>
          )}
        </div>
        {service.turnaround_hours_standard && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-primary shadow-xs">
            <Clock className="h-3.5 w-3.5 text-secondary" />
            {service.turnaround_hours_standard}h standard
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-secondary-600">
          {service.category_name || service.name}
        </p>
        <h3 className="mt-1 font-display text-lg font-bold text-primary transition-colors group-hover:text-secondary-600">
          <Link to={`/services/${service.slug}`}>{service.name}</Link>
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
          {service.short_description}
        </p>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <div>
            {startingPrice !== null ? (
              <>
                <span className="block text-[11px] font-medium text-muted">Starts from</span>
                <span className="font-display text-base font-bold text-primary">
                  {formatINR(startingPrice)}
                  <span className="text-xs font-normal text-muted">/{unitLabel}</span>
                </span>
              </>
            ) : (
              <span className="text-xs font-medium text-muted">Configurable rates</span>
            )}
          </div>
          <Link
            to={`/services/${service.slug}`}
            className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
          >
            Details <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  )
}
