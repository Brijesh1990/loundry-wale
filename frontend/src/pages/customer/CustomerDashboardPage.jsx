import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  CalendarCheck,
  Package,
  Clock,
  CheckCircle2,
  Wallet,
  MapPin,
  ArrowRight,
  Gift,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import { fetchCustomerDashboard } from '../../services/bookingService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function CustomerDashboardPage() {
  useDocumentTitle('Customer Dashboard')
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetchCustomerDashboard()
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load dashboard metrics'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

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
              Track your upcoming pickups, active laundry orders, and pending payments.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" to="/addresses">
              <MapPin className="h-4 w-4" /> Addresses
            </Button>
            <Button variant="secondary" to="/book">
              <CalendarCheck className="h-4 w-4" /> Book New Pickup
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
                <Package className="h-4 w-4 text-primary" /> Total Bookings
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-primary">
                {dashboard?.total_bookings ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted">All-time scheduled pickups</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
                <Clock className="h-4 w-4 text-secondary" /> Active Orders
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-primary">
                {dashboard?.active_orders ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted">In pickup or facility care</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Completed Orders
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-primary">
                {dashboard?.completed_orders ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted">Freshly delivered</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted">
                <Wallet className="h-4 w-4 text-accent-600" /> Pending Payments
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-primary">
                {formatINR(dashboard?.pending_payments_amount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {dashboard?.pending_payments_count ?? 0} pending order(s)
              </p>
            </Card>
          </div>
        )}

        {/* Upcoming Pickup + Referral */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Card className="p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-primary">Upcoming Pickup</h2>
                <Link to="/bookings" className="text-xs font-semibold text-secondary-600 hover:underline">
                  View All Bookings →
                </Link>
              </div>

              {dashboard?.upcoming_pickup ? (
                <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-secondary/30 bg-secondary-50/70 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-primary">
                        {dashboard.upcoming_pickup.booking_number}
                      </span>
                      <StatusBadge status={dashboard.upcoming_pickup.order_status} />
                    </div>
                    <p className="font-semibold text-ink">
                      {dashboard.upcoming_pickup.pickup_date} · {dashboard.upcoming_pickup.pickup_window}
                    </p>
                    <p className="text-xs text-muted">
                      {dashboard.upcoming_pickup.city} – {dashboard.upcoming_pickup.pincode} ·{' '}
                      <strong>{formatINR(dashboard.upcoming_pickup.total_amount)}</strong>
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    to={`/bookings/${dashboard.upcoming_pickup.booking_id}`}
                    className="shrink-0"
                  >
                    View Details <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-surface p-5 text-center">
                  <p className="text-sm text-muted">No upcoming pickup scheduled yet.</p>
                  <Button variant="secondary" size="sm" to="/book" className="mt-3">
                    <CalendarCheck className="h-4 w-4" /> Schedule Your First Pickup
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-4">
            <Card className="flex h-full flex-col justify-between bg-primary p-6 text-white">
              <div>
                <Badge tone="accent">
                  <Gift className="h-3.5 w-3.5" /> Your Referral Code
                </Badge>
                <p className="mt-4 font-mono text-2xl font-extrabold tracking-wider text-accent">
                  {user?.referral_code}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-white/80">
                  Share your code with friends &amp; neighbours when they sign up for Loundry Wale.
                </p>
              </div>
              <Button variant="outline-light" size="sm" to="/price-calculator" className="mt-5 w-full">
                Open Price Calculator
              </Button>
            </Card>
          </div>
        </div>

        {/* Recent Bookings */}
        <Card className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-primary">Recent Bookings</h2>
            <Button variant="outline" size="sm" to="/bookings">
              All Bookings
            </Button>
          </div>

          {!dashboard || dashboard.recent_bookings.length === 0 ? (
            <p className="mt-4 text-sm text-muted">You haven’t placed any laundry bookings yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-muted">
                    <th className="py-2.5 pr-3">Booking #</th>
                    <th className="px-3 py-2.5">Pickup Slot</th>
                    <th className="px-3 py-2.5">Order Status</th>
                    <th className="px-3 py-2.5 text-right">Total (₹)</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.recent_bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-surface/60">
                      <td className="py-3 pr-3 font-mono text-xs font-bold text-primary">
                        {b.booking_number}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink">
                        {b.pickup_date} · {b.pickup_window}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={b.order_status || b.status} />
                      </td>
                      <td className="px-3 py-3 text-right font-display font-bold text-primary">
                        {formatINR(b.total_amount)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Link
                          to={`/bookings/${b.id}`}
                          className="text-xs font-semibold text-secondary-600 hover:underline"
                        >
                          Details →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </PageTransition>
  )
}
