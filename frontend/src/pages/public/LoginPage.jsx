import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Eye, EyeOff, LogIn, Loader2, ShieldCheck, Info, CheckCircle2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import { getDashboardPathForRole } from '../../context/authContextValue'
import { EMAIL_REGEX } from '../../utils/validators'
import { getErrorMessage } from '../../services/api'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'
import Logo from '../../components/common/Logo'

export default function LoginPage() {
  useDocumentTitle('Login')
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  const expired = searchParams.get('expired') === '1'
  const registered = searchParams.get('registered') === '1'
  const resetDone = searchParams.get('reset') === '1'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: '', password: '' } })

  const onSubmit = async (values) => {
    setErrorMsg(null)
    try {
      const user = await login({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      })
      toast.success(`Welcome back, ${user.full_name.split(' ')[0]}!`)
      const fromPath = location.state?.from?.pathname
      const target = fromPath || getDashboardPathForRole(user.role)
      navigate(target, { replace: true })
    } catch (err) {
      const msg = getErrorMessage(err, 'Invalid email or password')
      setErrorMsg(msg)
      toast.error(msg)
    }
  }

  return (
    <PageTransition>
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <Card className="p-6 sm:p-8" data-aos="zoom-in">
            <div className="text-center">
              <div className="flex justify-center">
                <Logo />
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold text-primary">Welcome Back</h1>
              <p className="mt-1.5 text-sm text-muted">
                Sign in to your Customer, Admin, Delivery Staff, or Operator account.
              </p>
            </div>

            {expired && (
              <div role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-accent-600/40 bg-accent/25 p-3 text-xs text-primary">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your session expired. Please sign in again to continue.</span>
              </div>
            )}

            {(registered || resetDone) && (
              <div role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-secondary/35 bg-secondary-50 p-3 text-xs text-primary">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" />
                <span>
                  {registered
                    ? 'Account created successfully! Sign in with your email and password.'
                    : 'Your password has been updated. Sign in with your new password.'}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-primary">
                  Email Address
                </label>
                <input
                  id="login-email"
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

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-sm font-semibold text-primary">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-secondary-600 hover:text-primary"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={Boolean(errors.password)}
                    {...register('password', {
                      required: 'Password is required',
                      minLength: { value: 8, message: 'Password must be at least 8 characters' },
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
                {errors.password && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-800"
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" /> Sign In
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 text-secondary" />
              Protected with Argon2 hashing &amp; secure HttpOnly cookies
            </div>

            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-muted">
              New to Loundry Wale?{' '}
              <Link to="/register" className="font-semibold text-secondary-600 hover:text-primary">
                Create an account
              </Link>
            </p>
          </Card>
        </div>
      </section>
    </PageTransition>
  )
}
