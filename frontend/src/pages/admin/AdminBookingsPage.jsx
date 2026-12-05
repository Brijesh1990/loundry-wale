import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Search, CalendarCheck, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListBookings } from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminBookingsPage() {
  useDocumentTitle('All Bookings')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [deliveryType, setDeliveryType] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    adminListBookings({
      q: q.trim() || undefined,
      status: statusFilter || undefined,
      delivery_type: deliveryType || undefined,
      page,
      page_size: 20,
    })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load bookings'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, statusFilter, deliveryType, page])

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Bookings Register</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Customer Bookings ({data.total})
          </h1>
          <p className="mt-1 text-sm text-muted">
            Inspect every scheduled pickup booking, slot window, delivery speed, and linked order.
          </p>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setPage(1)
                  setQ(e.target.value)
                }}
                placeholder="Search booking #, order #, customer, phone…"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1)
                setStatusFilter(e.target.value)
              }}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Booking Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              value={deliveryType}
              onChange={(e) => {
                setPage(1)
                setDeliveryType(e.target.value)
              }}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Speeds</option>
              <option value="standard">Standard</option>
              <option value="express">Express</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center">
            <CalendarCheck className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">No bookings found</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Booking / Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Pickup Window</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total (₹)</th>
                    <th className="px-4 py-3 text-right">Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((b) => (
                    <tr key={b.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-primary">
                          {b.booking_number}
                        </p>
                        {b.order_number && (
                          <p className="font-mono text-[11px] text-muted">{b.order_number}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-ink">{b.customer_name}</p>
                        <p className="text-muted">
                          {b.customer_phone} · {b.pincode}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        <p className="font-medium text-ink">{b.pickup_date}</p>
                        <p>{b.pickup_window}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge status={b.order_status || b.booking_status} />
                          {b.payment_status && <StatusBadge status={b.payment_status} />}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-primary">
                        {formatINR(b.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {b.order_id && (
                          <Link
                            to={`/admin/orders/${b.order_id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-600 hover:text-primary"
                          >
                            Manage <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-muted">
                <span>
                  Page {data.page} of {data.pages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </PageTransition>
  )
}
