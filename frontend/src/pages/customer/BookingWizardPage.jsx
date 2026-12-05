import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Shirt,
  MapPin,
  CalendarClock,
  Truck,
  ReceiptIndianRupee,
  CheckCircle2,
  Plus,
  Minus,
  Zap,
  Tag,
  ArrowLeft,
  ArrowRight,
  Loader2,
  AlertTriangle,
  Banknote,
  CreditCard,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { fetchServices } from '../../services/publicService'
import { calculatePrice } from '../../services/catalogService'
import {
  createAddress,
  createBooking,
  listAddresses,
  listPickupSlots,
} from '../../services/bookingService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import { INDIAN_STATES, validateIndianPhone, validatePincode } from '../../utils/validators'
import Badge from '../../components/ui/Badge'
import PayOnlineButton from '../../components/common/PayOnlineButton'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import PageTransition from '../../components/ui/PageTransition'

const STEPS = [
  { num: 1, label: 'Services', icon: Shirt },
  { num: 2, label: 'Address', icon: MapPin },
  { num: 3, label: 'Pickup Slot', icon: CalendarClock },
  { num: 4, label: 'Delivery', icon: Truck },
  { num: 5, label: 'Summary', icon: ReceiptIndianRupee },
  { num: 6, label: 'Confirmed', icon: CheckCircle2 },
]

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `lw-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/** Generate YYYY-MM-DD strings for the next N days starting today. */
function upcomingDates(days = 7) {
  const list = []
  const now = new Date()
  for (let i = 0; i < days; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    list.push({ iso, label: i === 0 ? `Today (${label})` : i === 1 ? `Tomorrow (${label})` : label })
  }
  return list
}

export default function BookingWizardPage() {
  useDocumentTitle('Schedule Laundry Pickup')
  const [step, setStep] = useState(1)

  // Step 1: Services & basket
  const [services, setServices] = useState([])
  const [activeServiceSlug, setActiveServiceSlug] = useState('')
  const [basket, setBasket] = useState([])
  const [specialInstructions, setSpecialInstructions] = useState('')

  // Step 2: Addresses
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState(null)
  const [showAddAddress, setShowAddAddress] = useState(false)

  // Step 3: Pickup slots
  const dateChoices = useMemo(() => upcomingDates(7), [])
  const [selectedDate, setSelectedDate] = useState(() => upcomingDates(2)[1].iso)
  const [slots, setSlots] = useState([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [selectedSlotId, setSelectedSlotId] = useState(null)

  // Step 4 & 5: Delivery, coupon, payment, server quote
  const [deliveryType, setDeliveryType] = useState('standard')
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [quote, setQuote] = useState(null)
  const [loadingQuote, setLoadingQuote] = useState(false)
  const [quoteError, setQuoteError] = useState(null)

  // Step 6: Confirmed booking + idempotency key per draft
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey)
  const [submitting, setSubmitting] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState(null)

  const addressForm = useForm({
    defaultValues: {
      label: 'home',
      contact_name: '',
      contact_phone: '',
      line1: '',
      line2: '',
      landmark: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '',
      is_default: true,
    },
  })

  // Initial load: live services & saved customer addresses
  useEffect(() => {
    let active = true
    Promise.all([fetchServices(), listAddresses()])
      .then(([svcs, addrs]) => {
        if (!active) return
        setServices(svcs)
        if (svcs[0]) setActiveServiceSlug(svcs[0].slug)
        setAddresses(addrs)
        const def = addrs.find((a) => a.is_default && a.is_serviceable) || addrs.find((a) => a.is_serviceable)
        if (def) setSelectedAddressId(def.id)
        if (addrs.length === 0) setShowAddAddress(true)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load booking data'))
      })
    return () => {
      active = false
    }
  }, [])

  // Load pickup slots whenever selectedDate changes
  useEffect(() => {
    let active = true
    listPickupSlots({ date: selectedDate })
      .then((list) => {
        if (!active) return
        setSlots(list)
        setSelectedSlotId((prev) =>
          list.some((s) => s.id === prev && !s.is_full) ? prev : list.find((s) => !s.is_full)?.id ?? null,
        )
      })
      .catch(() => {
        if (active) setSlots([])
      })
      .finally(() => {
        if (active) setLoadingSlots(false)
      })
    return () => {
      active = false
    }
  }, [selectedDate])

  const activeService = useMemo(
    () => services.find((s) => s.slug === activeServiceSlug) || services[0] || null,
    [services, activeServiceSlug],
  )

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || null,
    [addresses, selectedAddressId],
  )

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) || null,
    [slots, selectedSlotId],
  )

  const allExpressEligible = useMemo(
    () => basket.length > 0 && basket.every((i) => i.expressAvailable),
    [basket],
  )

  const addItem = (service, priceRow) => {
    setBasket((prev) => {
      const idx = prev.findIndex((i) => i.servicePriceId === priceRow.id)
      if (idx >= 0) {
        return prev.map((item, k) =>
          k === idx ? { ...item, quantity: Number((item.quantity + 1).toFixed(2)) } : item,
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
          quantity: 1,
        },
      ]
    })
    setIdempotencyKey(makeIdempotencyKey())
  }

  const updateQty = (priceId, next) => {
    const val = Number(next)
    if (!Number.isFinite(val) || val <= 0) {
      setBasket((prev) => prev.filter((i) => i.servicePriceId !== priceId))
    } else {
      setBasket((prev) =>
        prev.map((i) => (i.servicePriceId === priceId ? { ...i, quantity: Math.min(500, val) } : i)),
      )
    }
    setIdempotencyKey(makeIdempotencyKey())
  }

  const fetchServerQuote = async (overrideCoupon) => {
    const code = overrideCoupon !== undefined ? overrideCoupon : appliedCoupon
    setLoadingQuote(true)
    setQuoteError(null)
    try {
      const res = await calculatePrice({
        items: basket.map((i) => ({ service_price_id: i.servicePriceId, quantity: i.quantity })),
        delivery_type: deliveryType,
        coupon_code: code || null,
        pincode: selectedAddress?.pincode || null,
      })
      setQuote(res)
    } catch (err) {
      setQuote(null)
      setQuoteError(getErrorMessage(err, 'Unable to calculate server price'))
    } finally {
      setLoadingQuote(false)
    }
  }

  const onCreateAddress = async (values) => {
    try {
      const created = await createAddress(values)
      setAddresses((prev) => [created, ...prev.map((a) => (created.is_default ? { ...a, is_default: false } : a))])
      setSelectedAddressId(created.id)
      setShowAddAddress(false)
      addressForm.reset()
      if (!created.is_serviceable) {
        toast.error(`Saved, but pincode ${created.pincode} is not yet serviceable`)
      } else {
        toast.success('Pickup address saved')
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const goNext = async () => {
    if (step === 1 && basket.length === 0) {
      toast.error('Please add at least one service item')
      return
    }
    if (step === 2) {
      if (!selectedAddress) {
        toast.error('Please select or add a pickup address')
        return
      }
      if (!selectedAddress.is_serviceable) {
        toast.error(`Pincode ${selectedAddress.pincode} is not currently serviceable`)
        return
      }
    }
    if (step === 3 && !selectedSlot) {
      toast.error('Please choose an available pickup time slot')
      return
    }
    if (step === 4) {
      if (deliveryType === 'express' && !allExpressEligible) {
        toast.error('Express delivery is unavailable for one of your selected services')
        return
      }
      setStep(5)
      await fetchServerQuote()
      return
    }
    setStep((s) => Math.min(5, s + 1))
  }

  const handleConfirmBooking = async () => {
    if (!quote?.min_order_ok) {
      toast.error('Minimum order subtotal not met')
      return
    }
    setSubmitting(true)
    try {
      const created = await createBooking(
        {
          items: basket.map((i) => ({ service_price_id: i.servicePriceId, quantity: i.quantity })),
          address_id: selectedAddress.id,
          pickup_slot_id: selectedSlot.id,
          delivery_type: deliveryType,
          special_instructions: specialInstructions.trim() || null,
          coupon_code: quote.coupon ? quote.coupon.code : null,
          payment_method: paymentMethod,
        },
        idempotencyKey,
      )
      setConfirmedBooking(created)
      setStep(6)
      toast.success(`Booking ${created.booking_number} confirmed!`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not complete booking'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="secondary">6-Step Doorstep Booking</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Schedule Your Laundry Pickup
          </h1>
        </div>

        {/* Stepper Header */}
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Booking progress">
          {STEPS.map((s) => {
            const Icon = s.icon
            const isCurrent = s.num === step
            const isDone = s.num < step
            return (
              <li
                key={s.num}
                className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? 'border-secondary bg-secondary-50 text-primary shadow-xs'
                    : isDone
                      ? 'border-primary/20 bg-primary text-white'
                      : 'border-slate-200 bg-white text-muted'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {s.num}. {s.label}
                </span>
              </li>
            )
          })}
        </ol>

        {/* Animated Step Body */}
        <Card className="p-5 sm:p-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
            >
              {/* STEP 1: SELECT SERVICES */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary">
                      Step 1: Select Services &amp; Garments
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Choose one or more services and enter approximate garment counts or weight.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {services.map((svc) => (
                      <button
                        key={svc.slug}
                        type="button"
                        onClick={() => setActiveServiceSlug(svc.slug)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                          activeService?.slug === svc.slug
                            ? 'bg-primary text-white'
                            : 'border border-slate-200 bg-surface text-ink hover:border-primary/40'
                        }`}
                      >
                        {svc.name}
                      </button>
                    ))}
                  </div>

                  {activeService && (
                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-surface/60">
                      {(activeService.prices || []).map((row) => {
                        const existing = basket.find((b) => b.servicePriceId === row.id)
                        return (
                          <div
                            key={row.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-ink">{row.item_name}</p>
                              <p className="text-xs text-muted">
                                {formatINR(row.unit_price)} / {row.unit}
                              </p>
                            </div>
                            {existing ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${row.item_name}`}
                                  onClick={() => updateQty(row.id, existing.quantity - 1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-primary cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-10 text-center text-sm font-bold text-primary">
                                  {existing.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${row.item_name}`}
                                  onClick={() => updateQty(row.id, existing.quantity + 1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => addItem(activeService, row)}
                              >
                                <Plus className="h-3.5 w-3.5" /> Add
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {basket.length > 0 && (
                    <div className="rounded-2xl bg-secondary-50/70 p-4 text-xs text-primary">
                      <strong>Selected ({basket.length} item types):</strong>{' '}
                      {basket.map((i) => `${i.itemName} × ${i.quantity}`).join(' · ')}
                    </div>
                  )}

                  <div>
                    <label htmlFor="book-notes" className="block text-xs font-semibold text-primary">
                      Special Care Instructions (Optional)
                    </label>
                    <textarea
                      id="book-notes"
                      rows={2}
                      maxLength={500}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="e.g., Cold wash linen shirts, handle zari border gently…"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-sm focus:border-secondary focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: PICKUP ADDRESS */}
              {step === 2 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-primary">
                        Step 2: Choose Pickup Address
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        Select a saved serviceable address or add a new doorstep address.
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setShowAddAddress((v) => !v)}>
                      <Plus className="h-4 w-4" /> {showAddAddress ? 'Hide Form' : 'Add New Address'}
                    </Button>
                  </div>

                  {addresses.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {addresses.map((addr) => {
                        const chosen = selectedAddressId === addr.id
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setSelectedAddressId(addr.id)}
                            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                              chosen
                                ? 'border-secondary bg-secondary-50/70 shadow-xs'
                                : 'border-slate-200 bg-white hover:border-primary/35'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone="primary" className="uppercase">
                                {addr.label}
                              </Badge>
                              <Badge tone={addr.is_serviceable ? 'secondary' : 'neutral'}>
                                {addr.is_serviceable ? 'Serviceable' : 'Outside Coverage'}
                              </Badge>
                            </div>
                            <p className="mt-2 font-semibold text-primary">{addr.contact_name}</p>
                            <p className="mt-1 text-xs text-muted">
                              {addr.line1}
                              {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} –{' '}
                              <strong>{addr.pincode}</strong>
                            </p>
                            <p className="mt-1 text-xs text-muted">{addr.contact_phone}</p>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {showAddAddress && (
                    <form
                      onSubmit={addressForm.handleSubmit(onCreateAddress)}
                      noValidate
                      className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-5"
                    >
                      <h3 className="font-display text-base font-bold text-primary">
                        New Doorstep Address
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-semibold text-primary">Label</label>
                          <select
                            {...addressForm.register('label')}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          >
                            <option value="home">Home</option>
                            <option value="work">Work</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-primary">Contact Name</label>
                          <input
                            type="text"
                            {...addressForm.register('contact_name', { required: 'Required' })}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-primary">Indian Mobile</label>
                          <input
                            type="tel"
                            placeholder="9845012345"
                            {...addressForm.register('contact_phone', { validate: validateIndianPhone })}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                          {addressForm.formState.errors.contact_phone && (
                            <p className="mt-1 text-xs text-rose-600">
                              {addressForm.formState.errors.contact_phone.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-primary">Flat / House / Building</label>
                          <input
                            type="text"
                            {...addressForm.register('line1', { required: 'Address line 1 is required', minLength: 4 })}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-primary">Area / Street</label>
                          <input
                            type="text"
                            {...addressForm.register('line2')}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-semibold text-primary">City</label>
                          <input
                            type="text"
                            {...addressForm.register('city', { required: 'City is required' })}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-primary">State</label>
                          <select
                            {...addressForm.register('state')}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          >
                            {INDIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-primary">6-Digit Pincode</label>
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="560102"
                            {...addressForm.register('pincode', { validate: validatePincode })}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          />
                          {addressForm.formState.errors.pincode && (
                            <p className="mt-1 text-xs text-rose-600">
                              {addressForm.formState.errors.pincode.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <Button type="submit" variant="primary" size="sm" disabled={addressForm.formState.isSubmitting}>
                        Save Address
                      </Button>
                    </form>
                  )}
                </div>
              )}

              {/* STEP 3: PICKUP SCHEDULING */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary">
                      Step 3: Choose Pickup Date &amp; Time Slot
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Live capacity-checked 2-hour windows prevent double booking.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {dateChoices.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => {
                          setLoadingSlots(true)
                          setSelectedDate(d.iso)
                        }}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                          selectedDate === d.iso
                            ? 'bg-primary text-white'
                            : 'border border-slate-200 bg-surface text-ink hover:border-primary/40'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  {loadingSlots ? (
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading pickup slots…
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="rounded-xl bg-surface p-4 text-sm text-muted">
                      No pickup slots open for this date. Try another day.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {slots.map((slot) => {
                        const chosen = selectedSlotId === slot.id
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={slot.is_full}
                            onClick={() => setSelectedSlotId(slot.id)}
                            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                              chosen
                                ? 'border-secondary bg-secondary-50 shadow-xs'
                                : 'border-slate-200 bg-white hover:border-primary/35'
                            }`}
                          >
                            <p className="font-display text-sm font-bold text-primary">{slot.label}</p>
                            <p className="mt-1 text-xs text-muted">
                              {slot.is_full ? 'Slot Full' : `${slot.available} of ${slot.capacity} spots left`}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 4: DELIVERY PREFERENCES */}
              {step === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary">
                      Step 4: Delivery Preferences
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Select standard turnaround or fast-tracked Express delivery.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('standard')}
                      className={`rounded-2xl border p-5 text-left transition-all cursor-pointer ${
                        deliveryType === 'standard'
                          ? 'border-secondary bg-secondary-50/80 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-primary/30'
                      }`}
                    >
                      <Badge tone="primary">Economical</Badge>
                      <h3 className="mt-3 font-display text-lg font-bold text-primary">
                        Standard Delivery
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        48–72 hours standard care with zero express surcharge. Free pickup &amp;
                        delivery above ₹499.
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!allExpressEligible}
                      onClick={() => setDeliveryType('express')}
                      className={`rounded-2xl border p-5 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                        deliveryType === 'express'
                          ? 'border-accent-600 bg-accent/25 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-primary/30'
                      }`}
                    >
                      <Badge tone="accent">
                        <Zap className="h-3 w-3" /> Priority
                      </Badge>
                      <h3 className="mt-3 font-display text-lg font-bold text-primary">
                        Express Delivery (12–24h)
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        {allExpressEligible
                          ? 'Fast-tracked washing, pressing, and dispatch with a clear server-calculated express surcharge.'
                          : 'Not available because one of your selected services requires standard turnaround.'}
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5: SERVER PRICE SUMMARY & PAYMENT METHOD */}
              {step === 5 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary">
                      Step 5: Review Server-Verified Summary
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Verify your pickup details, apply any promo coupon, and choose payment method.
                    </p>
                  </div>

                  {/* Coupon + Payment Method */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-surface p-4">
                      <label htmlFor="wiz-coupon" className="block text-xs font-semibold text-primary">
                        Apply Promo Coupon
                      </label>
                      <div className="mt-2 flex gap-2">
                        <input
                          id="wiz-coupon"
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="e.g., WELCOME20"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase"
                        />
                        {appliedCoupon ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setCouponInput('')
                              setAppliedCoupon('')
                              fetchServerQuote('')
                            }}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              const c = couponInput.trim().toUpperCase()
                              setAppliedCoupon(c)
                              fetchServerQuote(c)
                            }}
                          >
                            <Tag className="h-3.5 w-3.5" /> Apply
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-surface p-4">
                      <p className="text-xs font-semibold text-primary">Payment Preference</p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('cod')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                            paymentMethod === 'cod'
                              ? 'border-secondary bg-secondary-50 text-primary'
                              : 'border-slate-200 bg-white text-muted'
                          }`}
                        >
                          <Banknote className="h-4 w-4" /> Cash on Delivery
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('online')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                            paymentMethod === 'online'
                              ? 'border-secondary bg-secondary-50 text-primary'
                              : 'border-slate-200 bg-white text-muted'
                          }`}
                        >
                          <CreditCard className="h-4 w-4" /> Online (Razorpay)
                        </button>
                      </div>
                    </div>
                  </div>

                  {loadingQuote ? (
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 className="h-4 w-4 animate-spin" /> Calculating authoritative total…
                    </p>
                  ) : quoteError ? (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                      {quoteError}
                    </div>
                  ) : quote ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="space-y-1.5 text-xs text-muted">
                        {quote.lines.map((line) => (
                          <div key={line.service_price_id} className="flex justify-between">
                            <span>
                              {line.item_name} ({line.quantity} × {formatINR(line.unit_price)})
                            </span>
                            <span className="font-semibold text-ink">{formatINR(line.line_total)}</span>
                          </div>
                        ))}
                      </div>
                      <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                        <div className="flex justify-between">
                          <dt className="text-muted">Subtotal</dt>
                          <dd className="font-semibold">{formatINR(quote.subtotal)}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">Express Surcharge</dt>
                          <dd className="font-semibold">{formatINR(quote.express_surcharge)}</dd>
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
                          <dd className="font-semibold">{formatINR(quote.tax_amount)}</dd>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                          <dt className="font-display font-bold text-primary">Final Total (INR)</dt>
                          <dd className="font-display text-xl font-extrabold text-primary">
                            {formatINR(quote.total)}
                          </dd>
                        </div>
                      </dl>
                      {quote.coupon_message && (
                        <p className="mt-3 text-xs font-medium text-secondary-600">{quote.coupon_message}</p>
                      )}
                      {!quote.min_order_ok && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            Minimum subtotal of {formatINR(quote.min_order_required)} is required.
                            Go back to Step 1 to add items.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              {/* STEP 6: CONFIRMATION */}
              {step === 6 && confirmedBooking && (
                <div className="py-4 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-secondary-50 text-secondary-600">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <h2 className="mt-4 font-display text-2xl font-extrabold text-primary">
                    Booking Confirmed!
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Your doorstep pickup has been scheduled and saved to your account.
                  </p>

                  <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-surface p-5 text-left text-sm space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted">Booking Number</span>
                      <span className="font-mono font-bold text-primary">
                        {confirmedBooking.booking_number}
                      </span>
                    </div>
                    {confirmedBooking.order && (
                      <div className="flex justify-between">
                        <span className="text-muted">Order Number</span>
                        <span className="font-mono font-semibold text-primary">
                          {confirmedBooking.order.order_number}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted">Pickup Slot</span>
                      <span className="font-semibold text-ink">
                        {confirmedBooking.pickup_slot.slot_date} · {confirmedBooking.pickup_slot.label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Total Payable</span>
                      <span className="font-display font-bold text-primary">
                        {formatINR(confirmedBooking.total_amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-muted">Status</span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={confirmedBooking.order?.status || confirmedBooking.status} />
                        {confirmedBooking.order?.payment_status && (
                          <StatusBadge status={confirmedBooking.order.payment_status} />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                    {confirmedBooking.order &&
                      confirmedBooking.payment_method === 'online' &&
                      confirmedBooking.order.payment_status !== 'paid' && (
                        <PayOnlineButton
                          orderId={confirmedBooking.order.id}
                          amount={confirmedBooking.total_amount}
                          onVerified={() =>
                            setConfirmedBooking((prev) =>
                              prev?.order
                                ? {
                                    ...prev,
                                    order: { ...prev.order, payment_status: 'paid' },
                                  }
                                : prev,
                            )
                          }
                        />
                      )}
                    <Button variant="primary" to={`/bookings/${confirmedBooking.id}`}>
                      View Booking Details
                    </Button>
                    <Button variant="outline" to="/dashboard">
                      Go to Dashboard
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Wizard Navigation Footer */}
          {step < 6 && (
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <Button
                variant="outline"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>

              {step < 5 ? (
                <Button variant="primary" onClick={goNext}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={submitting || !quote || !quote.min_order_ok}
                  onClick={handleConfirmBooking}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Confirming…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Confirm Booking
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </Card>
      </div>
    </PageTransition>
  )
}
