import { CalendarCheck, Gift, ShieldCheck, UserCircle2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function CustomerDashboardPage() {
  useDocumentTitle('Customer Dashboard')
  const { user } = useAuth()

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Customer Portal</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Welcome, {user?.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Your authenticated Loundry Wale account is active and ready.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" to="/profile">
              <UserCircle2 className="h-4 w-4" /> Profile &amp; Security
            </Button>
            <Button variant="secondary" to="/services">
              <CalendarCheck className="h-4 w-4" /> Browse Services
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
              <ShieldCheck className="h-4 w-4 text-secondary" /> Account Status
            </div>
            <p className="mt-2 font-display text-xl font-bold text-primary">Active</p>
            <p className="mt-1 text-xs text-muted">{user?.phone}</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
              <Gift className="h-4 w-4 text-accent-600" /> Referral Code
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-primary">{user?.referral_code}</p>
            <p className="mt-1 text-xs text-muted">Share with friends during signup</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
              <CalendarCheck className="h-4 w-4 text-primary" /> Bookings &amp; Orders
            </div>
            <p className="mt-2 font-display text-xl font-bold text-primary">Coming in Phase 6</p>
            <p className="mt-1 text-xs text-muted">Live booking &amp; tracking connect next</p>
          </Card>
        </div>
      </div>
    </PageTransition>
  )
}
