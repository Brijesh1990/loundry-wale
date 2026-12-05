import { Link } from 'react-router-dom'

/**
 * Loundry Wale brand logo: washing-drum mark + wordmark.
 * @param {{ variant?: 'dark'|'light', compact?: boolean, className?: string }} props
 */
export default function Logo({ variant = 'dark', compact = false, className = '' }) {
  const text = variant === 'light' ? 'text-white' : 'text-primary'
  return (
    <Link to="/" className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Loundry Wale home">
      <img src="/favicon.svg" alt="" width="40" height="40" className="h-10 w-10 shrink-0" />
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-xl font-bold tracking-tight ${text}`}>
            Loundry<span className="text-secondary"> Wale</span>
          </span>
          <span className={`mt-1 block text-[10px] font-medium uppercase tracking-[0.18em] ${variant === 'light' ? 'text-white/70' : 'text-muted'}`}>
            Your Laundry, Our Responsibility
          </span>
        </span>
      )}
    </Link>
  )
}
