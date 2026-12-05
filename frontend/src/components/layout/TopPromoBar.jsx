import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, X, ArrowRight } from 'lucide-react'
import { DEFAULT_BUSINESS_INFO } from '../../utils/publicCatalogFallback'

/** Dismissible promotional top bar announcing offers & free pickup threshold. */
export default function TopPromoBar({ text = DEFAULT_BUSINESS_INFO.promoBarText }) {
  const [visible, setVisible] = useState(true)
  if (!visible) return null

  return (
    <div className="bg-primary text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 text-xs sm:px-6 sm:text-sm">
        <div className="flex flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center">
          <Sparkles className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:inline" aria-hidden="true" />
          <span className="font-medium text-white/95">{text}</span>
          <Link
            to="/offers"
            className="inline-flex items-center gap-1 font-semibold text-accent underline-offset-4 hover:underline"
          >
            View Offers <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss announcement"
          className="shrink-0 rounded-lg p-1 text-white/75 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
