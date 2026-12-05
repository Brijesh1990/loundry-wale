import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Mail, Loader2, CheckCircle2, Info } from 'lucide-react'
import { EMAIL_REGEX } from '../../utils/validators'
import { subscribeNewsletter, isEndpointUnavailable } from '../../services/publicService'
import { getErrorMessage } from '../../services/api'
import Button from '../ui/Button'

/**
 * Validated newsletter signup connected to POST /api/v1/public/newsletter.
 * Handles Phase 2 unmounted-endpoint responses transparently (no fake success).
 */
export default function NewsletterForm({ dark = true }) {
  const [notice, setNotice] = useState(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: '' } })

  const onSubmit = async ({ email }) => {
    setNotice(null)
    try {
      await subscribeNewsletter(email.trim().toLowerCase())
      toast.success('Subscribed to Loundry Wale updates!')
      setNotice({ tone: 'success', text: 'You’re on the list for seasonal offers and fabric care tips.' })
      reset()
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        const msg = 'Newsletter subscription connects to our MySQL API in Phase 10. Thanks for your interest!'
        setNotice({ tone: 'info', text: msg })
        toast(msg, { icon: 'ℹ️' })
      } else {
        const msg = getErrorMessage(err)
        setNotice({ tone: 'error', text: msg })
        toast.error(msg)
      }
    }
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-2.5 sm:flex-row sm:items-start"
      >
        <div className="relative flex-1">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400"
          />
          <input
            type="email"
            autoComplete="email"
            placeholder="Enter your email address"
            aria-label="Email address for newsletter"
            aria-invalid={Boolean(errors.email)}
            {...register('email', {
              required: 'Email address is required',
              pattern: { value: EMAIL_REGEX, message: 'Enter a valid email address' },
            })}
            className={`w-full rounded-xl border bg-white py-3 pl-11 pr-4 text-sm text-ink placeholder:text-slate-400 focus:border-secondary focus:outline-none ${
              errors.email ? 'border-rose-400' : 'border-white/20'
            }`}
          />
          {errors.email && (
            <p
              role="alert"
              className={`mt-1.5 text-xs font-medium ${dark ? 'text-accent' : 'text-rose-600'}`}
            >
              {errors.email.message}
            </p>
          )}
        </div>
        <Button type="submit" variant="accent" disabled={isSubmitting} className="shrink-0 py-3 sm:px-6">
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Subscribing…
            </>
          ) : (
            'Subscribe'
          )}
        </Button>
      </form>

      {notice && (
        <p
          role="status"
          className={`mt-3 flex items-start gap-2 text-xs leading-relaxed ${
            notice.tone === 'success'
              ? dark
                ? 'text-secondary-50'
                : 'text-secondary-600'
              : notice.tone === 'info'
                ? dark
                  ? 'text-white/85'
                  : 'text-primary'
                : dark
                  ? 'text-accent'
                  : 'text-rose-600'
          }`}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          )}
          <span>{notice.text}</span>
        </p>
      )}
    </div>
  )
}
