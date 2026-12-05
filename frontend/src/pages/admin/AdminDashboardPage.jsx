import { ShieldCheck, KeyRound, Layers, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminDashboardPage() {
  useDocumentTitle('Admin Dashboard')
  const { user, permissions } = useAuth()

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">{user?.role_name || 'Admin'} Portal</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Operations Control Center
          </h1>
          <p className="mt-1 text-sm text-muted">
            Role-based admin access verified via backend RBAC. Manage orders, services, pricing,
            Razorpay payments, refunds, and promotional coupons below.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
              <ShieldCheck className="h-5 w-5 text-secondary" /> Verified Role &amp; Account
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Role code</dt>
                <dd className="font-mono font-semibold text-primary">{user?.role}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Email</dt>
                <dd className="text-ink">{user?.email}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
              <KeyRound className="h-5 w-5 text-secondary" /> Active RBAC Permissions
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {permissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded-lg bg-primary-50 px-2.5 py-1 font-mono text-xs font-medium text-primary"
                >
                  {perm}
                </span>
              ))}
            </div>
          </Card>
        </div>

        <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-sm text-ink">
            <Layers className="h-5 w-5 shrink-0 text-secondary" />
            <span>
              <strong>Admin Operations Modules Ready:</strong> manage orders, garment INR rate
              cards, Razorpay payments &amp; refunds, and promotional coupons.
            </span>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="secondary" size="sm" to="/admin/orders">
              Manage Orders <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="primary" size="sm" to="/admin/services">
              Services <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" to="/admin/payments">
              Payments <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" to="/admin/coupons">
              Coupons <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      </div>
    </PageTransition>
  )
}
