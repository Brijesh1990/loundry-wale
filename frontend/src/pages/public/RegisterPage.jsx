import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Eye, EyeOff, UserPlus, Loader2, Info } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  EMAIL_REGEX,
  validateIndianPhone,
  validateStrongPassword,
  getPasswordStrength,
} from '../../utils/validators'
import { registerUser } from '../../services/authService'
import { isEndpointUnavailable } from '../../services/publicService'
import { getErrorMessage } from '../../services/api'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'
import Logo from '../../components/common/Logo'

export default function RegisterPage() {
  useDocumentTitle('Create Account')
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirm_password: '',
      referral_code: '',
      accept_terms: false,
    },
  })

  const [passwordValue = '', emailValue = ''] = useWatch({
    control,
    name: ['password', 'email'],
  })
  const strength = getPasswordStrength(passwordValue)

  const onSubmit = async (values) => {
    setNotice(null)
    try {
      await registerUser({
        full_name: values.full_name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        password: values.password,
        referral_code: values.referral_code.trim().toUpperCase() || undefined,
      })
      toast.success('Account created! Please sign in.')
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        const msg =
          'Your registration details passed all validations, but account creation connects to MySQL in Phase 4.'
        setNotice({ tone: 'info', text: msg })
        toast('Registration API activates in Phase 4', { icon: 'ℹ️' })
      } else {
        const msg = getErrorMessage(err)
        setNotice({ tone: 'error', text: msg })
        toast.error(msg)
      }
    }
  }

  return (
    <PageTransition>
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-lg px-4 sm:px-6">
          <Card className="p-6 sm:p-8" data-aos="zoom-in">
            <div className="text-center">
              <div className="flex justify-center">
                <Logo />
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold text-primary">
                Create Your Customer Account
              </h1>
              <p className="mt-1.5 text-sm text-muted">
                Save pickup addresses, calculate live ₹ estimates, and track every garment stage.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-semibold text-primary">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g., Meera Iyer"
                  aria-invalid={Boolean(errors.full_name)}
                  {...register('full_name', {
                    required: 'Full name is required',
                    minLength: { value: 2, message: 'Enter at least 2 characters' },
                  })}
                  className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                    errors.full_name ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                {errors.full_name && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-email" className="block text-sm font-semibold text-primary">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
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
                  <label htmlFor="reg-phone" className="block text-sm font-semibold text-primary">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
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

              <div>
                <label htmlFor="reg-password" className="block text-sm font-semibold text-primary">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Min. 8 chars with A-Z, a-z, 0-9 & symbol"
                    aria-invalid={Boolean(errors.password)}
                    {...register('password', {
                      validate: (val) => validateStrongPassword(val, emailValue),
                    })}
                    className={`w-full rounded-xl border bg-surface py-2.5 pl-3.5 pr-11 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                      errors.password ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 rounded-lg p-1 text-muted hover:text-primary cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {passwordValue && (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((bar) => (
                        <span
                          key={bar}
                          className={`h-1.5 flex-1 rounded-full ${
                            bar <= strength.score ? strength.color : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-muted">
                      Strength: <span className="text-primary">{strength.label}</span>
                    </p>
                  </div>
                )}

                {errors.password && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-confirm" className="block text-sm font-semibold text-primary">
                    Confirm Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    aria-invalid={Boolean(errors.confirm_password)}
                    {...register('confirm_password', {
                      required: 'Please confirm your password',
                      validate: (val) => val === passwordValue || 'Passwords do not match',
                    })}
                    className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                      errors.confirm_password ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {errors.confirm_password && (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.confirm_password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-referral" className="block text-sm font-semibold text-primary">
                    Referral Code <span className="text-xs font-normal text-muted">(Optional)</span>
                  </label>
                  <input
                    id="reg-referral"
                    type="text"
                    maxLength={12}
                    placeholder="e.g., LWFRIEND26"
                    {...register('referral_code')}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm uppercase text-ink focus:border-secondary focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-start gap-2.5 text-xs text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('accept_terms', {
                      required: 'Please accept our Terms & Conditions and Privacy Policy',
                    })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" className="font-semibold text-primary hover:underline">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy-policy" className="font-semibold text-primary hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.accept_terms && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {errors.accept_terms.message}
                  </p>
                )}
              </div>

              {notice && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
                    notice.tone === 'info'
                      ? 'border-primary/20 bg-primary-50/75 text-primary'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice.text}</span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating account…
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> Create Account
                  </>
                )}
              </Button>
            </form>

            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-muted">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-secondary-600 hover:text-primary">
                Sign in
              </Link>
            </p>
          </Card>
        </div>
      </section>
    </PageTransition>
  )
}
