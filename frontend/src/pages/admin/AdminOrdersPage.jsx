import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Search, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListOrders, ORDER_STATUS_LABELS } from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminOrdersPage() {
  useDocumentTitle('Manage Orders')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    adminListOrders({
      q: q.trim() || undefined,
      status: statusFilter || undefined,
      payment_status: paymentFilter || undefined,
      page,
      page_size: 20,
    })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load orders'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, statusFilter, paymentFilter, page])

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Order Operations</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Manage Orders &amp; Dispatch
          </h1>
          <p className="mt-1 text-sm text-muted">
            Search customer orders, assign pickup/delivery riders or operators, and track stage
            progress.
          </p>
        </div>

        {/* Search & Filters */}
        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setLoading(true)
                  setQ(e.target.value)
                  setPage(1)
                }}
                placeholder="Search order #, booking #, customer, phone…"
                aria-label="Search orders"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm focus:border-secondary focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              aria-label="Filter by order status"
              onChange={(e) => {
                setLoading(true)
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Order Statuses</option>
              {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              aria-label="Filter by payment status"
              onChange={(e) => {
                setLoading(true)
                setPaymentFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Payment Statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted">
            No orders match the current filters.
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Order / Booking</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Pickup</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Total (₹)</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((o) => (
                    <tr key={o.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-primary">{o.order_number}</p>
                        <p className="font-mono text-[11px] text-muted">{o.booking_number}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{o.customer_name}</p>
                        <p className="text-xs text-muted">
                          {o.customer_phone} · {o.pincode}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">
                        <p>{o.pickup_date}</p>
                        <p className="text-muted">{o.pickup_window}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={o.payment_status} />
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-primary">
                        {formatINR(o.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/orders/${o.id}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white"
                        >
                          Manage <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-muted">
                <span>
                  Page {data.page} of {data.pages} ({data.total} orders)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setLoading(true)
                      setPage((p) => p - 1)
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pages}
                    onClick={() => {
                      setLoading(true)
                      setPage((p) => p + 1)
                    }}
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
