import { useOutletContext } from 'react-router-dom'
import {
  ShieldCheck,
  Droplets,
  Leaf,
  Users,
  Award,
  Clock,
  CalendarCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { BRAND_IMAGES } from '../../utils/publicCatalogFallback'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import SectionHeading from '../../components/ui/SectionHeading'
import PageTransition from '../../components/ui/PageTransition'

const PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Zero-Mix Hygiene',
    description: 'Every household order runs in its own isolated washer and dryer drum with barcoded bag tags.',
  },
  {
    icon: Droplets,
    title: 'RO-Filtered Water',
    description: 'Hard borewell water fades fabrics and leaves stiffness. Every rinse cycle uses treated soft water.',
  },
  {
    icon: Leaf,
    title: 'Skin & Planet Friendly',
    description: 'Biodegradable, phosphate-free detergents and closed-loop hydrocarbon dry-cleaning solvents.',
  },
  {
    icon: Award,
    title: 'Trained Fabric Specialists',
    description: 'Dedicated operators trained in Indian textiles—Kanjeevaram silks, Banarasi zari, cottons, and linens.',
  },
]

const STANDARDS = [
  'Individual garment tagging & digital intake notes for stains or loose buttons',
  'Dedicated wash cycles separated by customer, color tone, and fabric delicacy',
  'Vacuum-table steam pressing that removes creases without iron shine marks',
  'Final 6-point quality inspection under daylight LEDs before protective packing',
]

export default function AboutPage() {
  useDocumentTitle('About Us')
  const { openSchedulePickup } = useOutletContext()

  return (
    <PageTransition>
      {/* Page Hero */}
      <section className="bg-primary py-14 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6" data-aos="fade-right">
              <Badge tone="accent">About Loundry Wale</Badge>
              <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
                Reimagining Everyday Laundry Care for Modern India
              </h1>
              <p className="mt-4 text-base leading-relaxed text-white/80 sm:text-lg">
                We started Loundry Wale with a straightforward belief: your weekends belong to your
                family and ambitions, not sorting laundry piles or chasing unscheduled dhobis.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button variant="secondary" size="lg" onClick={openSchedulePickup}>
                  <CalendarCheck className="h-5 w-5" /> Schedule Pickup
                </Button>
                <Button variant="outline-light" size="lg" to="/services">
                  Explore Services <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="lg:col-span-6" data-aos="fade-left">
              <div className="overflow-hidden rounded-3xl border-4 border-white/15 shadow-2xl">
                <img
                  src={BRAND_IMAGES.aboutFacility}
                  alt="Spotless modern Loundry Wale garment care facility with commercial washers and trained staff"
                  className="aspect-4/3 w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="border-b border-slate-200/80 bg-white py-10">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 text-center sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            { icon: Users, value: '8+', label: 'Specialized Care Categories' },
            { icon: ShieldCheck, value: '100%', label: 'Separate Wash Guarantee' },
            { icon: Clock, value: '24 Hr', label: 'Express Turnaround Option' },
            { icon: Award, value: '6-Point', label: 'Quality Check Protocol' },
          ].map((stat, idx) => {
            const Icon = stat.icon
            return (
              <div key={stat.label} data-aos="fade-up" data-aos-delay={idx * 60}>
                <Icon className="mx-auto h-6 w-6 text-secondary" />
                <p className="mt-2 font-display text-2xl font-extrabold text-primary sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs font-medium text-muted sm:text-sm">{stat.label}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Core Pillars */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Philosophy"
            title="Built Around Fabric Longevity &amp; Hygiene"
            subtitle="Every operational choice—from water softness to steam pressure—is engineered to make your wardrobe last longer."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((item, idx) => {
              const Icon = item.icon
              return (
                <Card key={item.title} interactive data-aos="flip-up" data-aos-delay={idx * 70} className="p-6">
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

      {/* Facility Craftsmanship */}
      <section className="border-t border-slate-200/70 bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5" data-aos="zoom-in">
            <img
              src={BRAND_IMAGES.heroLaundry}
              alt="Crisply folded white linens and fresh cotton shirts prepared by Loundry Wale"
              loading="lazy"
              className="aspect-4/3 w-full rounded-3xl object-cover shadow-card"
            />
          </div>
          <div className="lg:col-span-7" data-aos="fade-up">
            <Badge tone="primary">Inside Our Care Hubs</Badge>
            <h2 className="mt-3 font-display text-2xl font-bold text-primary sm:text-3xl">
              Technology Meets Thoughtful Garment Craft
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Unlike fragmented local laundries, Loundry Wale tracks every garment order digitally
              from pickup assignment to quality inspection and doorstep handoff. Customers see real
              status updates while our facility operators follow structured fabric care workflows.
            </p>
            <ul className="mt-6 space-y-3">
              {STANDARDS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-ink">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
