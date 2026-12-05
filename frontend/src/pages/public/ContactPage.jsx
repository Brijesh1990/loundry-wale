import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  Loader2,
  CheckCircle2,
  Info,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { DEFAULT_BUSINESS_INFO } from '../../utils/publicCatalogFallback'
import { EMAIL_REGEX, validateIndianPhone } from '../../utils/validators'
import { submitContactMessage, isEndpointUnavailable } from '../../services/publicService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'
import PincodeChecker from '../../components/common/PincodeChecker'

export default function ContactPage() {
  useDocumentTitle('Contact Us')
  const [statusBanner, setStatusBanner] = useState(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { name: '', email: '', phone: '', subject: '', message: '' },
  })

  const onSubmit = async (values) => {
    setStatusBanner(null)
    try {
      await submitContactMessage({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        subject: values.subject.trim(),
        message: values.message.trim(),
      })
      toast.success('Your message has been received!')
      setStatusBanner({
        tone: 'success',
        title: 'Message sent successfully',
        detail: 'Our support team will reach out within 2 business hours.',
      })
      reset()
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        const msg =
          'Your form passed validation, but the Contact API connects to MySQL in Phase 10. For immediate help, email care@loundrywale.in or call us directly.'
        setStatusBanner({
          tone: 'info',
          title: 'Contact API not yet active (Phase 2 frontend build)',
          detail: msg,
        })
        toast('Contact API activates with MySQL in Phase 10', { icon: 'ℹ️' })
      } else {
        const msg = getErrorMessage(err)
        setStatusBanner({ tone: 'error', title: 'Could not send message', detail: msg })
        toast.error(msg)
      }
    }
  }

  return (
    <PageTransition>
      {/* Hero */}
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl" data-aos="fade-up">
            <Badge tone="accent">Customer Support</Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
              Contact Loundry Wale
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
              Questions about delicate fabrics, bulk corporate laundry, or pincode coverage? Reach
              our support team any day of the week.
            </p>
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Contact details */}
          <div className="space-y-5 lg:col-span-5" data-aos="fade-right">
            <Card className="p-6">
              <h2 className="font-display text-xl font-bold text-primary">Direct Support Channels</h2>
              <ul className="mt-5 space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-primary">Helpline</p>
                    <a
                      href={`tel:${DEFAULT_BUSINESS_INFO.phone.replace(/\s+/g, '')}`}
                      className="text-secondary-600 hover:underline"
                    >
                      {DEFAULT_BUSINESS_INFO.phone}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-primary">Email</p>
                    <a
                      href={`mailto:${DEFAULT_BUSINESS_INFO.email}`}
                      className="text-secondary-600 hover:underline"
                    >
                      {DEFAULT_BUSINESS_INFO.email}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/25 text-primary">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-primary">Operating Hours</p>
                    <p className="text-muted">{DEFAULT_BUSINESS_INFO.hours}</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-primary">Operations Hub</p>
                    <p className="text-muted">{DEFAULT_BUSINESS_INFO.address}</p>
                  </div>
                </li>
              </ul>
            </Card>

            <Card className="p-6">
              <h2 className="font-display text-lg font-bold text-primary">Check Serviceability</h2>
              <p className="mt-1 text-xs text-muted">
                Verify whether doorstep pickup covers your pincode.
              </p>
              <PincodeChecker compact className="mt-4" />
            </Card>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7" data-aos="fade-left">
            <Card className="p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                Send Us a Message
              </h2>
              <p className="mt-1 text-sm text-muted">
                Fill in the form below and our team will respond promptly.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="block text-sm font-semibold text-primary">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      placeholder="e.g., Aarav Sharma"
                      aria-invalid={Boolean(errors.name)}
                      {...register('name', {
                        required: 'Full name is required',
                        minLength: { value: 2, message: 'Enter at least 2 characters' },
                      })}
                      className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                        errors.name ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.name && (
                      <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                        {errors.name.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-phone" className="block text-sm font-semibold text-primary">
                      Indian Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      placeholder="+91 9876543210"
                      aria-invalid={Boolean(errors.phone)}
                      {...register('phone', { validate: validateIndianPhone })}
                      className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                        errors.phone ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.phone && (
                      <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                        {errors.phone.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-semibold text-primary">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      placeholder="you@example.com"
                      aria-invalid={Boolean(errors.email)}
                      {...register('email', {
                        required: 'Email is required',
                        pattern: { value: EMAIL_REGEX, message: 'Enter a valid email address' },
                      })}
                      className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                        errors.email ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.email && (
                      <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-subject" className="block text-sm font-semibold text-primary">
                      Subject <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      placeholder="e.g., Silk saree dry cleaning inquiry"
                      aria-invalid={Boolean(errors.subject)}
                      {...register('subject', {
                        required: 'Subject is required',
                        minLength: { value: 4, message: 'Subject must be at least 4 characters' },
                      })}
                      className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                        errors.subject ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.subject && (
                      <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                        {errors.subject.message}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-sm font-semibold text-primary">
                    Message <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    placeholder="Tell us how we can help with your laundry or fabric care…"
                    aria-invalid={Boolean(errors.message)}
                    {...register('message', {
                      required: 'Please write a short message',
                      minLength: { value: 15, message: 'Please provide at least 15 characters' },
                    })}
                    className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                      errors.message ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {errors.message && (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.message.message}
                    </p>
                  )}
                </div>

                {statusBanner && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
                      statusBanner.tone === 'success'
                        ? 'border-secondary/35 bg-secondary-50 text-primary'
                        : statusBanner.tone === 'info'
                          ? 'border-primary/20 bg-primary-50/75 text-primary'
                          : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {statusBanner.tone === 'success' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    )}
                    <div>
                      <p className="font-semibold">{statusBanner.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed opacity-85">
                        {statusBanner.detail}
                      </p>
                    </div>
                  </div>
                )}

                <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Send Message
                    </>
                  )}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
