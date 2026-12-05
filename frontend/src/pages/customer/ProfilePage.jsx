import { useNavigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Save, KeyRound, LogOut, Loader2, ShieldCheck } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import { getRoleDisplayLabel } from '../../context/authContextValue'
import { getPasswordStrength, validateIndianPhone, validateStrongPassword } from '../../utils/validators'
import { changePassword, updateProfile } from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import PageTransition from '../../components/ui/PageTransition'

export default function ProfilePage() {
  useDocumentTitle('Profile & Security')
  const { user, setUser, logoutAll } = useAuth()
  const navigate = useNavigate()

  const profileForm = useForm({
    values: {
      full_name: user?.full_name || '',
      phone: user?.phone || '',
    },
  })

  const passwordForm = useForm({
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  })

  const newPwd = useWatch({ control: passwordForm.control, name: 'new_password' }) || ''
  const strength = getPasswordStrength(newPwd)

  const onSaveProfile = async (values) => {
    try {
      const updated = await updateProfile({
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
      })
      setUser(updated)
      toast.success('Profile updated')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const onChangePassword = async (values) => {
    try {
      await changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
      })
      passwordForm.reset()
      toast.success('Password changed successfully')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleLogoutAll = async () => {
    try {
      await logoutAll()
      toast.success('Signed out of all devices')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="secondary">Account Settings</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Profile &amp; Security
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage your contact information, password, and active login sessions.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Update Profile */}
          <Card className="p-6">
            <h2 className="font-display text-lg font-bold text-primary">Personal Information</h2>
            <p className="mt-1 text-xs text-muted">
              Role: <strong>{getRoleDisplayLabel(user?.role)}</strong> · Referral code:{' '}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-primary">
                {user?.referral_code}
              </code>
            </p>

            <form onSubmit={profileForm.handleSubmit(onSaveProfile)} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="prof-email" className="block text-sm font-semibold text-primary">
                  Email Address
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-muted"
                />
              </div>

              <div>
                <label htmlFor="prof-name" className="block text-sm font-semibold text-primary">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  {...profileForm.register('full_name', {
                    required: 'Full name is required',
                    minLength: { value: 2, message: 'Enter at least 2 characters' },
                  })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                />
                {profileForm.formState.errors.full_name && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {profileForm.formState.errors.full_name.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-sm font-semibold text-primary">
                  Indian Mobile Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  {...profileForm.register('phone', { validate: validateIndianPhone })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                />
                {profileForm.formState.errors.phone && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {profileForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <Button type="submit" variant="primary" disabled={profileForm.formState.isSubmitting}>
                {profileForm.formState.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Changes
              </Button>
            </form>
          </Card>

          {/* Change Password */}
          <Card className="p-6">
            <h2 className="font-display text-lg font-bold text-primary">Change Password</h2>
            <p className="mt-1 text-xs text-muted">
              Changing your password revokes refresh sessions on other devices.
            </p>

            <form
              onSubmit={passwordForm.handleSubmit(onChangePassword)}
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <label htmlFor="cp-current" className="block text-sm font-semibold text-primary">
                  Current Password
                </label>
                <input
                  id="cp-current"
                  type="password"
                  autoComplete="current-password"
                  {...passwordForm.register('current_password', {
                    required: 'Current password is required',
                  })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                />
                {passwordForm.formState.errors.current_password && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {passwordForm.formState.errors.current_password.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="cp-new" className="block text-sm font-semibold text-primary">
                  New Password
                </label>
                <input
                  id="cp-new"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('new_password', {
                    validate: (val) => validateStrongPassword(val, user?.email),
                  })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                />
                {newPwd && (
                  <p className="mt-1 text-[11px] text-muted">
                    Strength: <strong className="text-primary">{strength.label}</strong>
                  </p>
                )}
                {passwordForm.formState.errors.new_password && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {passwordForm.formState.errors.new_password.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="cp-confirm" className="block text-sm font-semibold text-primary">
                  Confirm New Password
                </label>
                <input
                  id="cp-confirm"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('confirm_password', {
                    required: 'Please confirm your new password',
                    validate: (val) => val === newPwd || 'Passwords do not match',
                  })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-secondary focus:bg-white focus:outline-none"
                />
                {passwordForm.formState.errors.confirm_password && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {passwordForm.formState.errors.confirm_password.message}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" variant="secondary" disabled={passwordForm.formState.isSubmitting}>
                  {passwordForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  Update Password
                </Button>
                <Button type="button" variant="outline" onClick={handleLogoutAll}>
                  <LogOut className="h-4 w-4" /> Sign Out All Devices
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ShieldCheck className="h-4 w-4 text-secondary" />
            Session Security
          </div>
          <p className="mt-1 text-xs text-muted">
            Your access token is held strictly in browser memory and rotated automatically via an
            HttpOnly refresh cookie.
          </p>
        </Card>
      </div>
    </PageTransition>
  )
}
