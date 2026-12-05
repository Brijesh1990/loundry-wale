import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Shirt,
  MapPin,
  CalendarClock,
  Truck,
  ReceiptIndianRupee,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Badge from '../ui/Badge'

const BOOKING_STEPS = [
  {
    step: 1,
    title: 'Select Services & Garments',
    icon: Shirt,
    description:
      'Pick Wash & Fold, Wash & Iron, Dry Cleaning, or Shoe Care and add garment quantities or weight with care notes.',
  },
  {
    step: 2,
    title: 'Choose Pickup Address',
    icon: MapPin,
    description:
      'Select a saved address or add a new Indian address with instant 6-digit pincode serviceability verification.',
  },
  {
    step: 3,
    title: 'Reserve a 2-Hour Pickup Slot',
    icon: CalendarClock,
    description:
      'Pick a date and live capacity-checked window (9 AM – 8 PM). Slot reservations prevent double booking.',
  },
  {
    step: 4,
    title: 'Standard or 24-Hr Express',
    icon: Truck,
    description:
      'Choose economical standard turnaround or urgent Express delivery with clear delivery time estimates.',
  },
  {
    step: 5,
    title: 'Server-Verified Price Summary',
    icon: ReceiptIndianRupee,
    description:
      'Review itemized INR subtotal, applicable GST, coupon discounts, and delivery fees computed live on our server.',
  },
  {
    step: 6,
    title: 'Instant Confirmation & Live Tracking',
    icon: CheckCircle2,
    description:
      'Receive a unique booking number, pay online via Razorpay or Cash on Delivery, and follow every processing stage.',
  },
]

/**
 * Interactive booking journey preview modal with Framer Motion step transitions.
 * Honest about Phase 2 scope: never simulates or fakes a booking confirmation.
 */
export default function SchedulePickupModal({ open, onClose }) {
  const [index, setIndex] = useState(0)
  const current = BOOKING_STEPS[index]
  const Icon = current.icon

  const handleClose = () => {
    setIndex(0)
    onClose?.()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Schedule a Doorstep Pickup"
      subtitle="Preview our 6-step transparent laundry booking workflow."
      maxWidth="max-w-xl"
    >
      {/* Step progress pills */}
      <div className="flex items-center gap-1.5" aria-label="Booking steps">
        {BOOKING_STEPS.map((item, idx) => (
          <button
            key={item.step}
            type="button"
            onClick={() => setIndex(idx)}
            aria-label={`Step ${item.step}: ${item.title}`}
            className={`h-2 flex-1 rounded-full transition-all cursor-pointer ${
              idx === index
                ? 'bg-secondary'
                : idx < index
                  ? 'bg-primary'
                  : 'bg-slate-200 hover:bg-slate-300'
            }`}
          />
        ))}
      </div>

      {/* Animated step content (Framer Motion booking step transitions) */}
      <div className="mt-5 min-h-[168px] overflow-hidden rounded-2xl border border-slate-200/80 bg-surface p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <Badge tone="secondary">Step {current.step} of {BOOKING_STEPS.length}</Badge>
                <h3 className="mt-1 font-display text-lg font-bold text-primary">{current.title}</h3>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{current.description}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
          disabled={index === 0}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-50 disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Previous
        </button>
        <button
          type="button"
          onClick={() => setIndex((prev) => Math.min(BOOKING_STEPS.length - 1, prev + 1))}
          disabled={index === BOOKING_STEPS.length - 1}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-50 disabled:opacity-40 cursor-pointer"
        >
          Next <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Honest status banner — no fake booking confirmation */}
      <div className="mt-5 rounded-2xl border border-secondary/30 bg-secondary-50/75 p-4 text-xs leading-relaxed text-primary">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" />
          <p>
            <strong>Real MySQL bookings only:</strong> Online pickup booking requires a customer
            account and live slot capacity from our database (connecting in Phases 3–6). Create an
            account or browse our services &amp; transparent pricing right now.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
        <Button variant="outline" to="/pricing" onClick={handleClose}>
          View Pricing
        </Button>
        <Button variant="primary" to="/register" onClick={handleClose}>
          Create Account <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </Modal>
  )
}
