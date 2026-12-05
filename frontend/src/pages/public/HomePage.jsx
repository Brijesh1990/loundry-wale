import { useOutletContext } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  CalendarCheck,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Clock,
  Droplets,
  Truck,
  BadgeIndianRupee,
  Zap,
  Star,
  Copy,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import {
  fetchServices,
  fetchOffers,
  fetchTestimonials,
  fetchFaqs,
} from '../../services/publicService'
import {
  BRAND_IMAGES,
  DEFAULT_BUSINESS_INFO,
  FALLBACK_SERVICES,
  FALLBACK_OFFERS,
  FALLBACK_TESTIMONIALS,
  FALLBACK_FAQS,
} from '../../utils/publicCatalogFallback'
import { formatINR } from '../../utils/format'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import SectionHeading from '../../components/ui/SectionHeading'
import Accordion from '../../components/ui/Accordion'
import PageTransition from '../../components/ui/PageTransition'
import { ServiceCardSkeleton } from '../../components/ui/Skeleton'
import ServiceCard from '../../components/common/ServiceCard'
import PincodeChecker from '../../components/common/PincodeChecker'
import NewsletterForm from '../../components/forms/NewsletterForm'

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: CalendarCheck,
    title: 'Schedule Online',
    description: 'Select services, choose your Indian address, and reserve a convenient 2-hour doorstep pickup slot.',
  },
  {
    step: '02',
    icon: Truck,
    title: 'Doorstep Pickup',
    description: 'Our verified rider arrives on time, tags each garment bag individually, and provides a digital receipt.',
  },
  {
    step: '03',
    icon: ClipboardCheck,
    title: 'Hygienic Care & QC',
    description: 'Dedicated machine wash with RO water, precision stain care, vacuum steam pressing, and multi-point QC.',
  },
  {
    step: '04',
    icon: PackageCheck,
    title: 'Fresh Delivery',
    description: 'Delivered crisp and folded or hung to your door with online Razorpay or Cash on Delivery payment.',
  },
]

const WHY_CHOOSE_US = [
  {
    icon: ShieldCheck,
    title: '100% Separate Wash',
    description: 'Your household’s clothes are never mixed with another customer’s garments—ever.',
  },
  {
    icon: Droplets,
    title: 'RO-Purified Soft Water',
    description: 'Mineral-balanced soft water preserves fabric softness, brightness, and skin comfort.',
  },
  {
    icon: Sparkles,
    title: 'Eco-Safe Chemistry',
    description: 'Dermatologically gentle detergents and odorless hydrocarbon dry-cleaning solvents.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Transparent ₹ Pricing',
    description: 'Clear per-kg and per-piece rates with zero hidden fees and instant GST invoices.',
  },
  {
    icon: Clock,
    title: 'On-Time Slot Discipline',
    description: 'Capacity-controlled 2-hour pickup windows and live stage-by-stage order tracking.',
  },
  {
    icon: Truck,
    title: 'Free Pickup Above ₹499',
    description: 'Doorstep collection and delivery across serviceable city zones with vetted staff.',
  },
]

export default function HomePage() {
  useDocumentTitle('')
  const { openSchedulePickup } = useOutletContext()

  const { data: services, loading: loadingServices } = usePublicData(
    () => fetchServices({ featured: true }),
    FALLBACK_SERVICES.filter((s) => s.is_featured),
    'home-featured',
  )
  const { data: offers } = usePublicData(fetchOffers, FALLBACK_OFFERS.slice(0, 3), 'home-offers')
  const { data: testimonials } = usePublicData(fetchTestimonials, FALLBACK_TESTIMONIALS, 'home-reviews')
  const { data: faqs } = usePublicData(fetchFaqs, FALLBACK_FAQS.slice(0, 5), 'home-faqs')

  const popularServices = (Array.isArray(services) ? services : FALLBACK_SERVICES).slice(0, 6)
  const homeOffers = (Array.isArray(offers) ? offers : FALLBACK_OFFERS).slice(0, 3)
  const homeFaqs = (Array.isArray(faqs) ? faqs : FALLBACK_FAQS).slice(0, 5)

  const copyOfferCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code)
      toast.success(`Coupon code ${code} copied!`)
    } catch {
      toast(`Use code ${code} at checkout`)
    }
  }

  return (
    <PageTransition>
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-surface to-secondary-50/60 pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pt-20">
        {/* Soft decorative radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-secondary/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-accent/18 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="lg:col-span-6" data-aos="fade-up">
            <Badge tone="secondary" className="mb-4">
              <Sparkles className="h-3.5 w-3.5" /> Your Laundry, Our Responsibility
            </Badge>
            <h1 className="font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-primary sm:text-5xl lg:text-[3.4rem]">
              Laundry Day?{' '}
              <span className="bg-gradient-to-r from-secondary-600 to-secondary bg-clip-text text-transparent">
                Leave It to Us!
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Doorstep laundry, eco dry cleaning, steam ironing, and sneaker spa built for busy
              Indian homes. Hygienic separate washes, transparent ₹ pricing, and on-time doorstep
              delivery.
            </p>

            {/* Primary CTAs */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button variant="primary" size="lg" onClick={openSchedulePickup} className="w-full sm:w-auto">
                <CalendarCheck className="h-5 w-5" /> Schedule Pickup
              </Button>
              <Button variant="outline" size="lg" to="/services" className="w-full sm:w-auto">
                View Services <ArrowRight className="h-5 w-5" />
              </Button>
            </div>

            {/* Trust highlights */}
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-slate-200/80 pt-6 sm:max-w-lg sm:gap-6">
              <div>
                <p className="font-display text-xl font-bold text-primary sm:text-2xl">24 Hr</p>
                <p className="text-xs text-muted">Express option</p>
              </div>
              <div>
                <p className="font-display text-xl font-bold text-primary sm:text-2xl">100%</p>
                <p className="text-xs text-muted">Separate wash</p>
              </div>
              <div>
                <p className="font-display text-xl font-bold text-primary sm:text-2xl">₹0</p>
                <p className="text-xs text-muted">Pickup above ₹499</p>
              </div>
            </div>
          </div>

          {/* Hero Visual */}
          <div className="lg:col-span-6" data-aos="zoom-in">
            <div className="relative mx-auto max-w-xl lg:max-w-none">
              <div className="overflow-hidden rounded-3xl border-4 border-white bg-primary-50 shadow-2xl shadow-primary/15">
                <img
                  src={BRAND_IMAGES.heroDoorstep}
                  alt="Loundry Wale delivery executive handing over freshly folded laundry at an Indian home doorstep"
                  fetchPriority="high"
                  className="aspect-16/11 w-full object-cover"
                />
              </div>

              {/* Floating glass card - bottom left */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-0">
                <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-card backdrop-blur-md lg:absolute lg:-bottom-6 lg:-left-6 lg:w-60">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-primary">6-Stage Quality Check</p>
                      <p className="text-xs text-muted">Inspect · Wash · Steam · Seal</p>
                    </div>
                  </div>
                </div>

                {/* Floating card - top right */}
                <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-card backdrop-blur-md lg:absolute lg:-right-4 lg:top-6 lg:w-52">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/35 text-primary">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-display text-xs font-bold text-primary">Express Ready</p>
                      <p className="text-[11px] text-muted">Same &amp; next-day slots</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SERVICE AVAILABILITY / PINCODE CHECKER */}
      <section className="relative z-10 -mt-2 px-4 sm:px-6 lg:px-8" aria-labelledby="pincode-heading">
        <div
          data-aos="fade-up"
          className="mx-auto max-w-5xl rounded-3xl border border-slate-200/90 bg-white p-5 shadow-card sm:p-8"
        >
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge tone="primary">Service Coverage</Badge>
              <h2 id="pincode-heading" className="mt-2 font-display text-xl font-bold text-primary sm:text-2xl">
                Check Pickup Availability in Your Area
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Enter your 6-digit Indian pincode to verify doorstep pickup &amp; delivery coverage.
              </p>
            </div>
            <div className="lg:col-span-7">
              <PincodeChecker compact />
            </div>
          </div>
        </div>
      </section>

      {/* 3. POPULAR LAUNDRY SERVICES */}
      <section className="py-16 sm:py-20" aria-labelledby="popular-services-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Our Core Services"
              title="Popular Laundry &amp; Fabric Care"
              subtitle="From weekly wash-and-fold loads to heirloom silk dry cleaning and sneaker detailing."
            />
            <Button variant="outline" to="/services" className="shrink-0">
              Explore All 8 Services <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {loadingServices
              ? Array.from({ length: 6 }).map((_, idx) => <ServiceCardSkeleton key={idx} />)
              : popularServices.map((service, idx) => (
                  <ServiceCard key={service.slug || service.id} service={service} aosDelay={idx * 60} />
                ))}
          </div>
        </div>
      </section>

      {/* 4. HOW OUR SERVICE WORKS */}
      <section className="bg-white py-16 sm:py-20 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Simple 4-Step Process"
            title="How Loundry Wale Works"
            subtitle="Spend zero hours sorting, washing, or ironing. Track every step from doorstep pickup to fresh delivery."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  data-aos="fade-up"
                  data-aos-delay={idx * 80}
                  className="relative rounded-2xl border border-slate-200/80 bg-surface p-6 transition-shadow hover:shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-white shadow-sm">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="font-display text-3xl font-extrabold text-primary/12">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-primary">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                </div>
              )
            })}
          </div>

          <div className="mt-10 text-center">
            <Button variant="outline" to="/how-it-works">
              See Detailed Garment Care Journey <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE LOUNDRY WALE */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="The Loundry Wale Standard"
            title="Why Households Choose Loundry Wale"
            subtitle="Engineered around fabric longevity, strict hygiene, and punctual service across Indian cities."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_CHOOSE_US.map((item, idx) => {
              const Icon = item.icon
              return (
                <Card
                  key={item.title}
                  interactive
                  data-aos="flip-up"
                  data-aos-delay={idx * 60}
                  className="p-6"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary-50 text-secondary-600">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-primary">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* 6. EXPRESS LAUNDRY SECTION */}
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-3xl bg-primary text-white shadow-xl">
          <div className="grid items-center lg:grid-cols-12">
            <div className="p-7 sm:p-10 lg:col-span-6 lg:p-14" data-aos="fade-right">
              <Badge tone="accent">
                <Zap className="h-3.5 w-3.5" /> Priority Express Care
              </Badge>
              <h2 className="mt-4 font-display text-2xl font-bold leading-tight sm:text-3xl lg:text-4xl">
                Need Clean Outfits Fast? Try 24-Hour Express Laundry
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/80 sm:text-base">
                Last-minute client presentation, flight tomorrow morning, or festive event tonight?
                Select Express delivery at booking and our priority wash, steam-press, and rider
                dispatch teams fast-track your order.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-white/90">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-secondary" />
                  24-hour turnaround for Wash &amp; Fold, Wash &amp; Iron &amp; Dry Clean
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-secondary" />
                  12-hour turnaround available for Steam Ironing orders
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-secondary" />
                  Clear upfront express surcharge shown before confirmation
                </li>
              </ul>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button variant="accent" size="lg" onClick={openSchedulePickup}>
                  <Zap className="h-4 w-4" /> Book Express Pickup
                </Button>
                <Button variant="outline-light" size="lg" to="/pricing">
                  Check Express Rates
                </Button>
              </div>
            </div>

            <div className="h-full lg:col-span-6" data-aos="fade-left">
              <img
                src={BRAND_IMAGES.expressDelivery}
                alt="Loundry Wale express scooter delivery rider carrying clean laundry in an insulated aqua delivery box"
                loading="lazy"
                className="h-full min-h-[260px] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. SPECIAL OFFERS */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Savings &amp; Coupons"
              title="Special Launch Offers"
              subtitle="Apply verified promo codes during booking—all discounts are validated transparently on the backend."
            />
            <Button variant="outline" to="/offers" className="shrink-0">
              All Offers <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {homeOffers.map((offer, idx) => (
              <Card
                key={offer.code || offer.id}
                interactive
                data-aos="fade-up"
                data-aos-delay={idx * 80}
                className="flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="accent">{offer.badge || 'Offer'}</Badge>
                    <span className="font-display text-lg font-extrabold text-secondary-600">
                      {offer.discount_label || 'SAVE'}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-primary">{offer.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{offer.description}</p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-dashed border-primary/25 bg-surface px-3.5 py-2.5">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Promo Code
                    </span>
                    <span className="font-mono text-sm font-bold tracking-wider text-primary">
                      {offer.code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyOfferCode(offer.code)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-primary shadow-xs transition-colors hover:bg-primary hover:text-white cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                {offer.min_order_amount && (
                  <p className="mt-2.5 text-xs text-muted">
                    Min. order {formatINR(offer.min_order_amount)}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER TESTIMONIALS */}
      <section className="bg-white py-16 sm:py-20 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Customer Voices"
            title="Loved by Busy Families &amp; Professionals"
            subtitle="Consistent care, punctual pickups, and fabrics returned looking their best."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(Array.isArray(testimonials) ? testimonials : FALLBACK_TESTIMONIALS)
              .slice(0, 4)
              .map((review, idx) => (
                <Card
                  key={review.id ?? idx}
                  data-aos="fade-up"
                  data-aos-delay={idx * 70}
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center gap-1 text-accent-600" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: review.rating || 5 }).map((_, starIdx) => (
                        <Star key={starIdx} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-ink/90">“{review.comment}”</p>
                  </div>
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="font-display text-sm font-bold text-primary">
                      {review.customer_name}
                    </p>
                    <p className="text-xs text-muted">
                      {[review.service, review.city].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </Card>
              ))}
          </div>
        </div>
      </section>

      {/* 9. FREQUENTLY ASKED QUESTIONS */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Got Questions?"
            title="Frequently Asked Questions"
            subtitle="Quick answers on hygiene, turnaround times, pricing in ₹, and doorstep pickup slots."
          />
          <div className="mt-10" data-aos="fade-up">
            <Accordion items={homeFaqs} defaultOpenIndex={0} />
          </div>
          <div className="mt-8 text-center">
            <Button variant="outline" to="/faq">
              View All FAQs <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* 10. NEWSLETTER SECTION */}
      <section className="px-4 pb-16 sm:px-6 lg:px-8">
        <div
          data-aos="zoom-in"
          className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-r from-primary via-primary to-secondary-600 p-7 text-white shadow-xl sm:p-10 lg:p-12"
        >
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Badge tone="dark">Stay Fresh</Badge>
              <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                Get Seasonal Care Tips &amp; Exclusive Coupons
              </h2>
              <p className="mt-2 text-sm text-white/80 sm:text-base">
                Join our newsletter for monsoon shoe-care guides, festive silk-care offers, and new
                pincode launch alerts. No spam.
              </p>
            </div>
            <div className="lg:col-span-6">
              <NewsletterForm dark />
            </div>
          </div>
        </div>
      </section>

      {/* 11. CONTACT INFORMATION STRIP */}
      <section className="border-t border-slate-200/80 bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3.5" data-aos="fade-up">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-primary">Call Customer Care</h3>
                <a
                  href={`tel:${DEFAULT_BUSINESS_INFO.phone.replace(/\s+/g, '')}`}
                  className="mt-1 block text-sm font-semibold text-secondary-600 hover:underline"
                >
                  {DEFAULT_BUSINESS_INFO.phone}
                </a>
                <p className="text-xs text-muted">{DEFAULT_BUSINESS_INFO.hours}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5" data-aos="fade-up" data-aos-delay="60">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-primary">Email Support</h3>
                <a
                  href={`mailto:${DEFAULT_BUSINESS_INFO.email}`}
                  className="mt-1 block text-sm font-semibold text-secondary-600 hover:underline"
                >
                  {DEFAULT_BUSINESS_INFO.email}
                </a>
                <p className="text-xs text-muted">Replies within 2 business hours</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5" data-aos="fade-up" data-aos-delay="120">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/25 text-primary">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-primary">Central Hub</h3>
                <p className="mt-1 text-sm text-muted">{DEFAULT_BUSINESS_INFO.address}</p>
              </div>
            </div>

            <div className="flex items-center lg:justify-end" data-aos="fade-up" data-aos-delay="180">
              <Button variant="primary" to="/contact" className="w-full sm:w-auto">
                Contact Our Team <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
