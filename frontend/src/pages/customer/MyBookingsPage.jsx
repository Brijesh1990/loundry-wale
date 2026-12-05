import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CalendarCheck, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { listMyBookings } from '../../services/bookingService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

const FILTERS = [
  { value: '', label: 'All Bookings' },
  { value: 'confirmed', label: 'Active / Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default function MyBookingsPage() {
  useDocumentTitle('My Bookings')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    listMyBookings({ status: statusFilter || undefined, page, page_size: 10 })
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
  }, [statusFilter, page])

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Order History</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              My Laundry Bookings
            </h1>
            <p className="mt-1 text-sm text-muted">
              Review all scheduled pickups, server-calculated totals, and order statuses.
            </p>
          </div>
          <Button variant="secondary" to="/book">
            <CalendarCheck className="h-4 w-4" /> Book New Pickup
          </Button>
        </div>

        {/* Status filters */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => {
                setLoading(true)
                setStatusFilter(f.value)
                setPage(1)
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-muted hover:text-primary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="font-display text-lg font-bold text-primary">No bookings found</p>
            <p className="mt-1 text-sm text-muted">
              Schedule a doorstep laundry pickup in under two minutes.
            </p>
            <Button variant="primary" to="/book" className="mt-5">
              Schedule Pickup <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {data.items.map((b) => (
              <Card key={b.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">{b.booking_number}</span>
                    <StatusBadge status={b.order_status || b.status} />
                    {b.payment_status && <StatusBadge status={b.payment_status} />}
                  </div>
                  <p className="text-xs text-muted">
                    Pickup: <strong className="text-ink">{b.pickup_date} ({b.pickup_window})</strong> ·{' '}
                    {b.item_count} item line(s) · <span className="uppercase">{b.delivery_type}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] text-muted">Total</span>
                    <span className="font-display text-lg font-extrabold text-primary">
                      {formatINR(b.total_amount)}
                    </span>
                  </div>
                  <Link
                    to={`/bookings/${b.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-white"
                  >
                    Details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))}

            {data.pages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs text-muted">
                <span>
                  Page {data.page} of {data.pages} ({data.total} total)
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
          </div>
        )}
      </div>
    </PageTransition>
  )
}
