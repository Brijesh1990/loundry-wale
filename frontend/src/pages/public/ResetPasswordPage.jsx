import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, AlertTriangle } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { getPasswordStrength, validateStrongPassword } from '../../utils/validators'
import { resetPassword } from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function ResetPasswordPage() {
  useDocumentTitle('Set New Password')
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { new_password: '', confirm_password: '' } })

  const newPassword = useWatch({ control, name: 'new_password' }) || ''
  const strength = getPasswordStrength(newPassword)

  const onSubmit = async (values) => {
    setErrorMsg(null)
    try {
      await resetPassword({ token, new_password: values.new_password })
      toast.success('Password updated! Please sign in.')
      navigate('/login?reset=1', { replace: true })
    } catch (err) {
      const msg = getErrorMessage(err, 'Reset link is invalid or expired')
      setErrorMsg(msg)
      toast.error(msg)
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
              Choose a New Password
            </h1>

            {!token ? (
              <div className="mt-6 space-y-4 text-center">
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-left text-sm text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>This reset link is missing a security token. Request a fresh link below.</span>
                </div>
                <Button variant="primary" to="/forgot-password" className="w-full">
                  Request New Reset Link
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="rst-password" className="block text-sm font-semibold text-primary">
                    New Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="rst-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Min. 8 chars with A-Z, a-z, 0-9 & symbol"
                      aria-invalid={Boolean(errors.new_password)}
                      {...register('new_password', {
                        validate: (val) => validateStrongPassword(val),
                      })}
                      className={`w-full rounded-xl border bg-surface py-2.5 pl-3.5 pr-11 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none ${
                        errors.new_password ? 'border-rose-400' : 'border-slate-200'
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

                  {newPassword && (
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

                  {errors.new_password && (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.new_password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="rst-confirm" className="block text-sm font-semibold text-primary">
                    Confirm New Password
                  </label>
                  <input
                    id="rst-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    aria-invalid={Boolean(errors.confirm_password)}
                    {...register('confirm_password', {
                      required: 'Please confirm your password',
                      validate: (val) => val === newPassword || 'Passwords do not match',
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

                {errorMsg && (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                    {errorMsg}
                  </div>
                )}

                <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update Password'}
                </Button>
              </form>
            )}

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
