import { Link } from 'react-router-dom'

/**
 * Loundry Wale brand logo: washing-drum mark + wordmark.
 * @param {{ variant?: 'dark'|'light', compact?: boolean, className?: string }} props
 */
export default function Logo({ variant = 'dark', compact = false, hideTaglineAtLg = false, className = '' }) {
  const text = variant === 'light' ? 'text-white' : 'text-primary'
  const taglineVisibility = hideTaglineAtLg
    ? 'hidden min-[360px]:block lg:hidden xl:block'
    : 'hidden min-[360px]:block'
  return (
    <Link to="/" className={`inline-flex items-center gap-2 sm:gap-2.5 ${className}`} aria-label="Loundry Wale home">
      <img src="/favicon.svg" alt="" width="40" height="40" className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
      {!compact && (
        <span className="leading-none">
          <span className={`block whitespace-nowrap font-display text-lg font-bold tracking-tight sm:text-xl ${text}`}>
            Loundry<span className="text-secondary"> Wale</span>
          </span>
          <span className={`mt-0.5 text-[9px] font-medium uppercase tracking-[0.09em] sm:mt-1 sm:text-[10px] sm:tracking-[0.14em] ${taglineVisibility} ${variant === 'light' ? 'text-white/70' : 'text-muted'}`}>
            Your Laundry, Our Responsibility
          </span>
        </span>
      )}
    </Link>
  )
}
