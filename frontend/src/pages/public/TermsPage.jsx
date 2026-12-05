import { Link } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

const CLAUSES = [
  {
    title: '1. Scope of Services',
    body: 'Loundry Wale provides doorstep pickup, laundry washing, dry cleaning, steam ironing, shoe spa, carpet, curtain, and specialty fabric care across serviceable Indian pincodes.',
  },
  {
    title: '2. Bookings, Slots & Cancellations',
    body: 'Pickup slots are confirmed subject to live slot capacity. Customers may cancel an order without penalty while it is in Booking Confirmed or Pickup Assigned status. Once garments are picked up, cancellation requires contacting customer support.',
  },
  {
    title: '3. Pricing, Taxes & Coupons (INR)',
    body: 'All rates are quoted in Indian Rupees (₹) and remain configurable by Loundry Wale administrators. Final totals—including weight/quantity verification, applicable GST, express surcharges, delivery fees, and coupon discounts—are computed authoritatively by our backend server.',
  },
  {
    title: '4. Garment Inspection & Fabric Care',
    body: 'Customers are requested to empty pockets and disclose delicate trims, color-bleeding tendencies, or pre-existing wear prior to pickup. Our facility operators inspect garments on arrival and log care remarks; while we use industry-standard gentle processes, complete removal of set or chemically altered stains cannot be guaranteed.',
  },
  {
    title: '5. Turnaround & Express Delivery',
    body: 'Estimated turnaround windows (e.g., 24h Express, 48h–72h Standard) begin upon pickup confirmation. Rare delays caused by heavy stain rework, extreme weather, or customer unavailability will be communicated promptly.',
  },
  {
    title: '6. Payments & Refunds',
    body: 'Orders may be settled via online payment (Razorpay) or Cash on Delivery. Approved refunds for verified billing discrepancies or service issues are processed back to the original payment source within standard banking timelines.',
  },
  {
    title: '7. Claims & Support',
    body: 'Any discrepancy in garment count or quality must be reported within 24 hours of delivery via the Support Tickets portal or Customer Care so our team can investigate and resolve it fairly.',
  },
]

export default function TermsPage() {
  useDocumentTitle('Terms and Conditions')

  return (
    <PageTransition>
      <section className="bg-primary py-12 text-white sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Badge tone="accent">
            <FileText className="h-3.5 w-3.5" /> Service Agreement
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
            Terms &amp; Conditions
          </h1>
          <p className="mt-2 text-sm text-white/75">
            Effective Date: December 2026 · Loundry Wale India Operations
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Card className="space-y-8 p-6 sm:p-10">
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              By accessing the Loundry Wale platform or placing a laundry booking, you agree to the
              following service terms. Please also review our{' '}
              <Link to="/privacy-policy" className="font-semibold text-secondary-600 hover:underline">
                Privacy Policy
              </Link>
              .
            </p>

            {CLAUSES.map((item) => (
              <article key={item.title}>
                <h2 className="font-display text-lg font-bold text-primary sm:text-xl">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{item.body}</p>
              </article>
            ))}
          </Card>
        </div>
      </section>
    </PageTransition>
  )
}
