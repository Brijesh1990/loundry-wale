import { useOutletContext } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Copy, Tag, Gift, Sparkles, CalendarCheck, Info } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchOffers } from '../../services/publicService'
import { FALLBACK_OFFERS } from '../../utils/publicCatalogFallback'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function OffersPage() {
  useDocumentTitle('Special Offers & Coupons')
  const { openSchedulePickup } = useOutletContext()
  const { data: offers, isLive } = usePublicData(fetchOffers, FALLBACK_OFFERS, 'offers-page')
  const offerList = Array.isArray(offers) ? offers : FALLBACK_OFFERS

  const handleCopy = async (code) => {
    try {
      await navigator.clipboard?.writeText(code)
      toast.success(`Copied promo code ${code}`)
    } catch {
      toast(`Use promo code ${code} at checkout`)
    }
  }

  return (
    <PageTransition>
      {/* Hero */}
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl" data-aos="fade-up">
            <Badge tone="accent">
              <Tag className="h-3.5 w-3.5" /> Verified Offers &amp; Coupons
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
              Exclusive Laundry Savings
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
              Copy a coupon code and apply it in the Price Summary step during booking. Every coupon
              rule, expiry, and minimum-order threshold is verified server-side.
            </p>
          </div>
        </div>
      </section>

      {/* Offer Cards */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              Showing <strong className="text-primary">{offerList.length}</strong> active promotions
            </p>
            <Badge tone={isLive ? 'secondary' : 'primary'}>
              {isLive ? 'Live MySQL Coupons' : 'Admin-Configurable Offers'}
            </Badge>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {offerList.map((offer, idx) => (
              <Card
                key={offer.code || offer.id}
                interactive
                data-aos="fade-up"
                data-aos-delay={(idx % 2) * 80}
                className="flex flex-col justify-between p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="accent">{offer.badge || 'Promo'}</Badge>
                    <span className="rounded-xl bg-secondary-50 px-3 py-1 font-display text-base font-extrabold text-secondary-600">
                      {offer.discount_label || 'DISCOUNT'}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold text-primary">{offer.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{offer.description}</p>
                  {offer.terms && <p className="mt-3 text-xs text-muted">{offer.terms}</p>}
                </div>

                <div className="mt-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/30 bg-surface px-4 py-3">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Coupon Code
                      </span>
                      <span className="font-mono text-base font-bold tracking-wider text-primary">
                        {offer.code}
                      </span>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => handleCopy(offer.code)}>
                      <Copy className="h-3.5 w-3.5" /> Copy Code
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      Min. order:{' '}
                      <strong className="text-ink">
                        {offer.min_order_amount ? formatINR(offer.min_order_amount) : 'None'}
                      </strong>
                    </span>
                    {offer.max_discount && (
                      <span>
                        Max discount: <strong className="text-ink">{formatINR(offer.max_discount)}</strong>
                      </span>
                    )}
                    <span>{offer.valid_until}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Referral Highlight */}
          <div
            data-aos="zoom-in"
            className="mt-12 rounded-3xl bg-gradient-to-r from-primary to-secondary-600 p-7 text-white shadow-xl sm:p-10"
          >
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-accent">
                  <Gift className="h-3.5 w-3.5" /> Refer &amp; Share
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                  Invite Neighbours &amp; Friends with Your Personal Referral Code
                </h2>
                <p className="mt-2 text-sm text-white/80 sm:text-base">
                  Every registered Loundry Wale account gets a unique referral code to share with
                  friends and colleagues during signup.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button variant="accent" size="lg" to="/register">
                  <Sparkles className="h-4 w-4" /> Create Account
                </Button>
                <Button variant="outline-light" size="lg" onClick={openSchedulePickup}>
                  <CalendarCheck className="h-4 w-4" /> Schedule Pickup
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
            <span>
              Coupons cannot be stacked unless explicitly stated. Final eligibility is validated by
              the backend coupon service (Phase 8).
            </span>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
