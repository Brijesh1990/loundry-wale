import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { DEFAULT_BUSINESS_INFO } from '../../utils/publicCatalogFallback'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'When you register or schedule a pickup with Loundry Wale, we collect your name, email address, Indian mobile number, doorstep pickup/delivery addresses (including 6-digit pincode), service preferences, garment care instructions, and order history.',
  },
  {
    title: '2. How We Use Your Data',
    body: 'We use your personal information exclusively to verify pincode availability, schedule and fulfill doorstep laundry pickups and deliveries, calculate invoices in INR, send order-status updates, resolve support tickets, and improve service quality.',
  },
  {
    title: '3. Payment Security (Zero Card Storage)',
    body: 'Online payments are processed through PCI-DSS compliant payment gateway partners (Razorpay). Loundry Wale never stores debit/credit card numbers, CVVs, or UPI PINs on its servers—only gateway transaction references and verification statuses.',
  },
  {
    title: '4. Role-Based Access & Staff Visibility',
    body: 'Delivery staff can view your contact number and doorstep address strictly for orders actively assigned to them. Laundry facility operators inspect garment processing details without access to unrelated account history.',
  },
  {
    title: '5. Cookies & Authentication Security',
    body: 'We use secure, HttpOnly authentication cookies solely to maintain login sessions safely across refreshes. Passwords are protected with modern Argon2id hashing and are never stored or transmitted in plain text.',
  },
  {
    title: '6. Data Retention & Your Rights',
    body: 'Consistent with India’s Digital Personal Data Protection principles, you may review, update, or request deactivation of your account information by emailing our privacy contact below. Statutory tax and invoice records are retained as required by Indian law.',
  },
]

export default function PrivacyPolicyPage() {
  useDocumentTitle('Privacy Policy')

  return (
    <PageTransition>
      <section className="bg-primary py-12 text-white sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Badge tone="accent">
            <ShieldCheck className="h-3.5 w-3.5" /> Legal &amp; Privacy
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">Privacy Policy</h1>
          <p className="mt-2 text-sm text-white/75">
            Effective Date: December 2026 · Applicable to all Loundry Wale services in India
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Card className="space-y-8 p-6 sm:p-10">
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Loundry Wale (“we”, “our”, “us”) respects your privacy and is committed to protecting
              the personal information you share when using our website, doorstep pickup service,
              and customer portal.
            </p>

            {SECTIONS.map((sec) => (
              <article key={sec.title}>
                <h2 className="font-display text-lg font-bold text-primary sm:text-xl">
                  {sec.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{sec.body}</p>
              </article>
            ))}

            <div className="rounded-2xl border border-slate-200 bg-surface p-5 text-sm text-muted">
              <p className="font-semibold text-primary">Privacy Inquiries</p>
              <p className="mt-1">
                Email{' '}
                <a
                  href={`mailto:${DEFAULT_BUSINESS_INFO.email}`}
                  className="font-semibold text-secondary-600 hover:underline"
                >
                  {DEFAULT_BUSINESS_INFO.email}
                </a>{' '}
                or visit our{' '}
                <Link to="/contact" className="font-semibold text-secondary-600 hover:underline">
                  Contact page
                </Link>
                .
              </p>
            </div>
          </Card>
        </div>
      </section>
    </PageTransition>
  )
}
