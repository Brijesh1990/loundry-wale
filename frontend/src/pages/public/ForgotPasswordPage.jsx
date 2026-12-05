import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { ArrowLeft, KeyRound, Loader2, Info } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { EMAIL_REGEX } from '../../utils/validators'
import { requestPasswordReset } from '../../services/authService'
import { isEndpointUnavailable } from '../../services/publicService'
import { getErrorMessage } from '../../services/api'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password')
  const [notice, setNotice] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: '' } })

  const onSubmit = async ({ email }) => {
    setNotice(null)
    try {
      await requestPasswordReset(email.trim().toLowerCase())
      setNotice({
        tone: 'info',
        text: 'If an account matches this email, a single-use password reset link has been sent.',
      })
      toast.success('Reset instructions dispatched')
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        const msg = 'Password reset emails activate with backend authentication in Phase 4.'
        setNotice({ tone: 'info', text: msg })
        toast(msg, { icon: 'ℹ️' })
      } else {
        setNotice({ tone: 'error', text: getErrorMessage(err) })
      }
    }
  }

  return (
    <PageTransition>
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <Card className="p-6 sm:p-8" data-aos="zoom-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-center font-display text-2xl font-bold text-primary">
              Reset Your Password
            </h1>
            <p className="mt-2 text-center text-sm text-muted">
              Enter your registered email address and we’ll send you a secure, single-use reset link.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-primary">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email', {
                    required: 'Email address is required',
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

              {notice && (
                <div
                  role="status"
                  className={`flex items-start gap-2 rounded-xl border p-3.5 text-xs ${
                    notice.tone === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-primary/20 bg-primary-50/75 text-primary'
                  }`}
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice.text}</span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Reset Link'}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-600 hover:text-primary"
              >
                <ArrowLeft className="h-4 w-4" /> Back to Login
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </PageTransition>
  )
}
