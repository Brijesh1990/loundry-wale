import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Calculator,
  Plus,
  Minus,
  Trash2,
  Zap,
  Tag,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CalendarCheck,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchServices, isEndpointUnavailable } from '../../services/publicService'
import { calculatePrice } from '../../services/catalogService'
import { getErrorMessage } from '../../services/api'
import { FALLBACK_SERVICES } from '../../utils/publicCatalogFallback'
import { formatINR, isValidPincode } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

/**
 * Interactive Dynamic Price Calculator.
 * Sends selected garment items, delivery preference, and optional coupon to
 * POST /api/v1/pricing/calculate so ALL totals come strictly from the backend.
 */
export default function PriceCalculatorPage() {
  useDocumentTitle('Price Calculator')
  const outlet = useOutletContext()
  const openSchedulePickup = outlet?.openSchedulePickup

  const { data: services, isLive } = usePublicData(fetchServices, FALLBACK_SERVICES, 'calc-services')
  const serviceList = Array.isArray(services) ? services : FALLBACK_SERVICES

  const [selectedServiceSlug, setSelectedServiceSlug] = useState('')
  const [basket, setBasket] = useState([]) // [{ servicePriceId, serviceName, itemName, unit, unitPrice, expressAvailable, quantity }]
  const [deliveryType, setDeliveryType] = useState('standard')
  const [couponInput, setCouponInput] = useState('')
  const [appliedCode, setAppliedCode] = useState('')
  const [pincode, setPincode] = useState('')
  const [quote, setQuote] = useState(null)
  const [calculating, setCalculating] = useState(false)
  const [calcError, setCalcError] = useState(null)

  const activeService = useMemo(() => {
    if (selectedServiceSlug) {
      return serviceList.find((s) => s.slug === selectedServiceSlug) || serviceList[0]
    }
    return serviceList[0]
  }, [serviceList, selectedServiceSlug])

  const allExpressEligible = useMemo(
    () => basket.length === 0 || basket.every((item) => item.expressAvailable),
    [basket],
  )

  const addItemToBasket = (service, priceRow) => {
    setBasket((prev) => {
      const idx = prev.findIndex((i) => i.servicePriceId === priceRow.id)
      const step = priceRow.unit === 'kg' ? 1 : 1
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: Number((item.quantity + step).toFixed(2)) } : item,
        )
      }
      return [
        ...prev,
        {
          servicePriceId: priceRow.id,
          serviceName: service.name,
          itemName: priceRow.item_name,
          unit: priceRow.unit,
          unitPrice: priceRow.unit_price,
          expressAvailable: Boolean(service.is_express_available),
          quantity: step,
        },
      ]
    })
    setQuote(null)
    setCalcError(null)
  }

  const updateQuantity = (servicePriceId, nextQty) => {
    const parsed = Number(nextQty)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setBasket((prev) => prev.filter((i) => i.servicePriceId !== servicePriceId))
    } else {
      const clamped = Math.min(500, Math.round(parsed * 100) / 100)
      setBasket((prev) =>
        prev.map((i) => (i.servicePriceId === servicePriceId ? { ...i, quantity: clamped } : i)),
      )
    }
    setQuote(null)
  }

  const removeItem = (servicePriceId) => {
    setBasket((prev) => prev.filter((i) => i.servicePriceId !== servicePriceId))
    setQuote(null)
  }

  const runCalculation = async ({ overrideDelivery, overrideCoupon } = {}) => {
    if (basket.length === 0) {
      toast.error('Add at least one garment or service item first')
      return
    }
    const effectiveDelivery = overrideDelivery ?? deliveryType
    const effectiveCoupon = overrideCoupon !== undefined ? overrideCoupon : appliedCode

    if (effectiveDelivery === 'express' && !allExpressEligible) {
      toast.error('One of your selected services is Standard delivery only')
      return
    }
    const cleanPin = pincode.trim()
    if (cleanPin && !isValidPincode(cleanPin)) {
      setCalcError('Enter a valid 6-digit Indian pincode or leave it blank')
      return
    }

    setCalculating(true)
    setCalcError(null)
    try {
      const result = await calculatePrice({
        items: basket.map((item) => ({
          service_price_id: item.servicePriceId,
          quantity: item.quantity,
        })),
        delivery_type: effectiveDelivery,
        coupon_code: effectiveCoupon || null,
        pincode: cleanPin || null,
      })
      setQuote(result)
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        setCalcError(
          'Backend pricing server is offline right now. Start FastAPI with a connected database to compute authoritative server prices.',
        )
      } else {
        setCalcError(getErrorMessage(err, 'Could not calculate estimate'))
      }
      setQuote(null)
    } finally {
      setCalculating(false)
    }
  }

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) {
      toast.error('Enter a promo code first')
      return
    }
    setAppliedCode(code)
    if (basket.length > 0) {
      runCalculation({ overrideCoupon: code })
    }
  }

  const handleRemoveCoupon = () => {
    setCouponInput('')
    setAppliedCode('')
    if (basket.length > 0 && quote) {
      runCalculation({ overrideCoupon: '' })
    }
  }

  return (
    <PageTransition>
      {/* Header */}
      <section className="bg-primary py-12 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <Badge tone="accent">
                <Calculator className="h-3.5 w-3.5" /> Server-Verified INR Estimator
              </Badge>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                Dynamic Laundry Price Calculator
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/80 sm:text-base">
                Pick services, enter garment counts or kg weight, toggle Express delivery, and apply
                coupons. Every rupee is calculated live on our backend using authoritative rates.
              </p>
            </div>
            <Badge tone={isLive ? 'dark' : 'accent'}>
              {isLive ? 'Connected to Live Catalog API' : 'Catalog Preview Mode'}
            </Badge>
          </div>
        </div>
      </section>

      {/* Main Calculator Grid */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left: Service & Garment Picker */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-primary">
                1. Choose a Laundry Service
              </h2>
              <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Select laundry service">
                {serviceList.map((svc) => {
                  const selected = activeService?.slug === svc.slug
                  return (
                    <button
                      key={svc.slug}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedServiceSlug(svc.slug)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                        selected
                          ? 'bg-primary text-white shadow-xs'
                          : 'border border-slate-200 bg-surface text-ink hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      {svc.name}
                    </button>
                  )
                })}
              </div>

              {activeService && (
                <div className="mt-6 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-primary">
                        2. Add Garments or Weight ({activeService.name})
                      </h3>
                      <p className="text-xs text-muted">
                        Standard: {activeService.turnaround_hours_standard}h
                        {activeService.is_express_available && activeService.turnaround_hours_express
                          ? ` · Express: ${activeService.turnaround_hours_express}h`
                          : ' · Standard delivery only'}
                      </p>
                    </div>
                    <Badge tone="neutral">Min. {formatINR(activeService.min_order_amount)}</Badge>
                  </div>

                  <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-surface/60">
                    {(activeService.prices || []).map((priceRow) => {
                      const inBasket = basket.find((i) => i.servicePriceId === priceRow.id)
                      return (
                        <div
                          key={priceRow.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-ink">{priceRow.item_name}</p>
                            <p className="text-xs text-muted">
                              {formatINR(priceRow.unit_price)} / {priceRow.unit}
                            </p>
                          </div>

                          {inBasket ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={`Decrease ${priceRow.item_name}`}
                                onClick={() =>
                                  updateQuantity(priceRow.id, inBasket.quantity - 1)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-primary hover:bg-primary-50 cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <input
                                type="number"
                                min="0.5"
                                max="500"
                                step={priceRow.unit === 'kg' ? '0.5' : '1'}
                                aria-label={`Quantity for ${priceRow.item_name}`}
                                value={inBasket.quantity}
                                onChange={(e) => updateQuantity(priceRow.id, e.target.value)}
                                className="w-16 rounded-lg border border-slate-200 bg-white py-1 text-center text-sm font-semibold text-primary"
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${priceRow.item_name}`}
                                onClick={() =>
                                  updateQuantity(priceRow.id, inBasket.quantity + 1)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-700 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addItemToBasket(activeService, priceRow)}
                            >
                              <Plus className="h-3.5 w-3.5" /> Add
                            </Button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </Card>

            {/* Delivery Speed, Pincode & Coupon */}
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-primary">
                3. Delivery Speed &amp; Coupon
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryType('standard')
                    setQuote(null)
                  }}
                  className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    deliveryType === 'standard'
                      ? 'border-secondary bg-secondary-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-primary/30'
                  }`}
                >
                  <p className="font-display text-sm font-bold text-primary">Standard Delivery</p>
                  <p className="mt-1 text-xs text-muted">Economical regular turnaround (24–72h)</p>
                </button>

                <button
                  type="button"
                  disabled={!allExpressEligible}
                  onClick={() => {
                    setDeliveryType('express')
                    setQuote(null)
                  }}
                  className={`rounded-2xl border p-4 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                    deliveryType === 'express'
                      ? 'border-accent-600 bg-accent/25 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-primary/30'
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-display text-sm font-bold text-primary">
                    <Zap className="h-4 w-4 text-accent-600" /> Express Delivery
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {allExpressEligible
                      ? 'Priority faster turnaround (+configurable surcharge)'
                      : 'Unavailable for one of your selected services'}
                  </p>
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="calc-coupon" className="block text-xs font-semibold text-primary">
                    Promo / Coupon Code (Optional)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="calc-coupon"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="e.g., WELCOME20"
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm uppercase text-ink focus:border-secondary focus:bg-white focus:outline-none"
                    />
                    {appliedCode ? (
                      <Button variant="outline" size="sm" onClick={handleRemoveCoupon}>
                        Remove
                      </Button>
                    ) : (
                      <Button variant="primary" size="sm" onClick={handleApplyCoupon}>
                        <Tag className="h-3.5 w-3.5" /> Apply
                      </Button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="calc-pincode" className="block text-xs font-semibold text-primary">
                    Pickup Pincode (Optional)
                  </label>
                  <input
                    id="calc-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => {
                      setPincode(e.target.value)
                      setQuote(null)
                    }}
                    placeholder="6-digit pincode (e.g. 560102)"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </Card>
          </div>

          {/* Right: Selected Items + Authoritative Server Breakdown */}
          <div className="lg:col-span-5">
            <Card className="sticky top-24 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-primary">Price Breakdown</h2>
                {basket.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBasket([])
                      setQuote(null)
                      setCalcError(null)
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {basket.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-surface p-5 text-center text-sm text-muted">
                  Add garments or weight packages on the left to calculate an exact server-verified
                  estimate in ₹.
                </p>
              ) : (
                <>
                  <ul className="mt-4 divide-y divide-slate-100 text-sm">
                    {basket.map((item) => (
                      <li key={item.servicePriceId} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{item.itemName}</p>
                          <p className="text-xs text-muted">
                            {item.serviceName} · {item.quantity} {item.unit}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.itemName}`}
                          onClick={() => removeItem(item.servicePriceId)}
                          className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>

                  <Button
                    variant="secondary"
                    size="lg"
                    disabled={calculating}
                    onClick={() => runCalculation()}
                    className="mt-4 w-full"
                  >
                    {calculating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Calculating on Server…
                      </>
                    ) : (
                      <>
                        <Calculator className="h-4 w-4" /> Calculate Exact Price
                      </>
                    )}
                  </Button>
                </>
              )}

              {calcError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{calcError}</span>
                </div>
              )}

              {quote && (
                <div className="mt-5 space-y-4 border-t border-slate-200 pt-5" aria-live="polite">
                  {/* Server line items */}
                  <div className="space-y-2 text-xs">
                    {quote.lines.map((line) => (
                      <div key={line.service_price_id} className="flex justify-between gap-2 text-muted">
                        <span>
                          {line.item_name} ({line.quantity} × {formatINR(line.unit_price)})
                        </span>
                        <span className="font-semibold text-ink">{formatINR(line.line_total)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Summary totals */}
                  <dl className="space-y-2 border-t border-slate-100 pt-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-muted">Subtotal</dt>
                      <dd className="font-semibold text-ink">{formatINR(quote.subtotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">
                        Express Surcharge
                        {Number(quote.express_surcharge_percent) > 0
                          ? ` (${quote.express_surcharge_percent}%)`
                          : ''}
                      </dt>
                      <dd className="font-semibold text-ink">{formatINR(quote.express_surcharge)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Pickup &amp; Delivery</dt>
                      <dd className="font-semibold text-secondary-600">
                        {Number(quote.delivery_charge) === 0 ? 'FREE' : formatINR(quote.delivery_charge)}
                      </dd>
                    </div>
                    {Number(quote.discount) > 0 && (
                      <div className="flex justify-between text-secondary-600">
                        <dt>Discount ({quote.coupon?.code})</dt>
                        <dd className="font-semibold">−{formatINR(quote.discount)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-muted">GST ({quote.tax_rate}%)</dt>
                      <dd className="font-semibold text-ink">{formatINR(quote.tax_amount)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                      <dt className="font-display font-bold text-primary">Estimated Total</dt>
                      <dd className="font-display text-xl font-extrabold text-primary">
                        {formatINR(quote.total)}
                      </dd>
                    </div>
                  </dl>

                  {quote.coupon_message && (
                    <p
                      className={`rounded-xl px-3 py-2 text-xs font-medium ${
                        quote.coupon
                          ? 'bg-secondary-50 text-secondary-600'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {quote.coupon_message}
                    </p>
                  )}

                  {!quote.min_order_ok && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Minimum subtotal for selected service is{' '}
                        <strong>{formatINR(quote.min_order_required)}</strong>. Add a few more items
                        before booking.
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5 text-xs text-primary">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className="h-4 w-4 text-secondary" />
                      Est. Turnaround: {quote.estimated_turnaround_hours} hrs
                    </span>
                    <span className="inline-flex items-center gap-1 text-secondary-600 font-semibold">
                      <CheckCircle2 className="h-4 w-4" /> Server Verified
                    </span>
                  </div>

                  {openSchedulePickup && (
                    <Button variant="primary" size="lg" onClick={openSchedulePickup} className="w-full">
                      <CalendarCheck className="h-4 w-4" /> Proceed to Schedule Pickup
                    </Button>
                  )}
                </div>
              )}

              <div className="mt-5 flex items-start gap-2 border-t border-slate-100 pt-4 text-[11px] text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <span>
                  Prices are calculated exclusively on the backend from database rates—never
                  computed or trusted from browser inputs.
                </span>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
