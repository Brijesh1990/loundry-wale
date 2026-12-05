import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarCheck,
  Truck,
  ClipboardCheck,
  Waves,
  Flame,
  ShieldCheck,
  PackageCheck,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import SectionHeading from '../../components/ui/SectionHeading'
import PageTransition from '../../components/ui/PageTransition'

const LIFECYCLE_STAGES = [
  {
    id: 'book',
    number: '01',
    icon: CalendarCheck,
    title: 'Book & Pick a 2-Hour Slot',
    subtitle: 'Transparent pricing before you confirm',
    details:
      'Choose services, garments or approximate weight, and your saved Indian address. Pick any available 2-hour pickup window between 9 AM and 8 PM. Our backend checks slot capacity and calculates an itemized ₹ summary with applicable coupons and GST.',
  },
  {
    id: 'pickup',
    number: '02',
    icon: Truck,
    title: 'Doorstep Collection & Bag Tagging',
    subtitle: 'Verified executive at your doorstep',
    details:
      'An assigned Loundry Wale delivery partner arrives during your slot, verifies garment count, attaches tamper-evident customer bag tags, and updates your order status live to Picked Up.',
  },
  {
    id: 'inspect',
    number: '03',
    icon: ClipboardCheck,
    title: 'Garment Inspection & Pre-Spotting',
    subtitle: 'Care tailored to every fiber',
    details:
      'At our processing facility, trained operators check pockets, loose buttons, color-bleed risk, and stubborn stains (turmeric, oil, collar grime), logging inspection notes before applying targeted pre-spotting treatments.',
  },
  {
    id: 'wash',
    number: '04',
    icon: Waves,
    title: 'Individual Wash or Eco Dry Clean',
    subtitle: '100% separate drum · RO soft water',
    details:
      'Every customer order is washed separately with RO-filtered soft water and skin-safe detergents. Delicates, suits, and silk sarees undergo gentle closed-loop hydrocarbon dry cleaning.',
  },
  {
    id: 'press',
    number: '05',
    icon: Flame,
    title: 'Gentle Drying & Vacuum Steam Press',
    subtitle: 'Zero-scorch commercial finishing',
    details:
      'Moisture-controlled drying protects elastic and knitwear while industrial vacuum steam tables remove deep wrinkles cleanly without shiny scorch marks.',
  },
  {
    id: 'deliver',
    number: '06',
    icon: PackageCheck,
    title: 'Quality Check & Fresh Doorstep Delivery',
    subtitle: 'Pay online via Razorpay or Cash on Delivery',
    details:
      'After a 6-point final inspection, garments are folded or placed on hangers in breathable protective packs and dispatched for doorstep delivery with live status tracking.',
  },
]

const TRACKING_BADGES = [
  'Booking Confirmed',
  'Pickup Assigned',
  'Picked Up',
  'Received at Facility',
  'Inspection in Progress',
  'Washing / Dry Cleaning',
  'Drying',
  'Ironing',
  'Quality Check',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
]

export default function HowItWorksPage() {
  useDocumentTitle('How It Works')
  const { openSchedulePickup } = useOutletContext()
  const [activeIdx, setActiveIdx] = useState(0)
  const activeStage = LIFECYCLE_STAGES[activeIdx]
  const ActiveIcon = activeStage.icon

  return (
    <PageTransition>
      {/* Hero */}
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl" data-aos="fade-up">
            <Badge tone="accent">End-to-End Transparency</Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
              From Your Doorstep to Freshly Pressed — Tracked at Every Step
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
              No guesswork, no mixed loads, and no unannounced visits. Explore the exact 6-stage
              process every Loundry Wale order goes through.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button variant="secondary" size="lg" onClick={openSchedulePickup}>
                <CalendarCheck className="h-5 w-5" /> Preview Booking Steps
              </Button>
              <Button variant="outline-light" size="lg" to="/services">
                Explore Services <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Stage Explorer (Framer Motion transitions) */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Interactive Walkthrough"
            title="Inspect Each Stage of Garment Care"
            subtitle="Tap any step below to see what happens to your laundry behind the scenes."
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Step selector */}
            <div className="space-y-2.5 lg:col-span-5" role="tablist" aria-label="Laundry process steps">
              {LIFECYCLE_STAGES.map((stage, idx) => {
                const Icon = stage.icon
                const isSelected = idx === activeIdx
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveIdx(idx)}
                    className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-secondary bg-white shadow-card'
                        : 'border-slate-200/80 bg-white/60 hover:border-primary/25 hover:bg-white'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isSelected ? 'bg-primary text-white' : 'bg-primary-50 text-primary'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-secondary-600">
                        Step {stage.number}
                      </span>
                      <p className="truncate font-display text-sm font-bold text-primary sm:text-base">
                        {stage.title}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Animated Detail Panel */}
            <div className="lg:col-span-7">
              <Card className="h-full p-6 sm:p-10">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStage.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-secondary-50 text-secondary-600">
                        <ActiveIcon className="h-7 w-7" />
                      </div>
                      <div>
                        <Badge tone="primary">Stage {activeStage.number} of 06</Badge>
                        <h2 className="mt-1.5 font-display text-xl font-bold text-primary sm:text-2xl">
                          {activeStage.title}
                        </h2>
                      </div>
                    </div>
                    <p className="mt-4 text-sm font-semibold text-secondary-600">
                      {activeStage.subtitle}
                    </p>
                    <p className="mt-3 text-base leading-relaxed text-muted">{activeStage.details}</p>

                    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
                      <button
                        type="button"
                        disabled={activeIdx === 0}
                        onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                        className="rounded-xl px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-50 disabled:opacity-40 cursor-pointer"
                      >
                        ← Previous Step
                      </button>
                      <button
                        type="button"
                        disabled={activeIdx === LIFECYCLE_STAGES.length - 1}
                        onClick={() => setActiveIdx((i) => Math.min(LIFECYCLE_STAGES.length - 1, i + 1))}
                        className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-40 cursor-pointer"
                      >
                        Next Step →
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Live 12-stage Tracking Timeline Preview */}
      <section className="border-y border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Real-Time Visibility"
            title="Every Order Status Logged &amp; Audited"
            subtitle="Follow your order across every milestone right from your customer dashboard."
          />
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5" data-aos="fade-up">
            {TRACKING_BADGES.map((label, idx) => (
              <div
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-surface px-4 py-2 text-xs font-semibold text-primary sm:text-sm"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                {label}
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="p-6" data-aos="fade-right">
              <div className="flex items-center gap-3">
                <Clock className="h-6 w-6 text-secondary" />
                <h3 className="font-display text-lg font-bold text-primary">Flexible Cancellations</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Plans changed? Customers can cancel any booking directly from the dashboard before
                garments are picked up—at zero cancellation charge.
              </p>
            </Card>
            <Card className="p-6" data-aos="fade-left">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-secondary" />
                <h3 className="font-display text-lg font-bold text-primary">Secure Payments</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Pay securely with Razorpay (UPI, cards, net banking) or opt for Cash on Delivery
                when your freshly pressed clothes arrive at your door.
              </p>
            </Card>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
