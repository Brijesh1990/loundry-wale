import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Search, Eye, Power, MapPin, Users } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminGetCustomer,
  adminListCustomers,
  adminUpdateCustomerStatus,
} from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminCustomersPage() {
  useDocumentTitle('Manage Customers')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [detailModal, setDetailModal] = useState({ open: false, loading: false, customer: null })

  const buildParams = useCallback(
    (pg = page) => ({
      q: q.trim() || undefined,
      is_active: statusFilter === '' ? undefined : statusFilter === 'active',
      page: pg,
      page_size: 20,
    }),
    [q, statusFilter, page],
  )

  const reload = useCallback(async () => {
    try {
      setData(await adminListCustomers(buildParams()))
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load customers'))
    } finally {
      setLoading(false)
    }
  }, [buildParams])

  useEffect(() => {
    let active = true
    adminListCustomers(buildParams())
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load customers'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [buildParams])

  const openDetail = async (id) => {
    setDetailModal({ open: true, loading: true, customer: null })
    try {
      const cust = await adminGetCustomer(id)
      setDetailModal({ open: true, loading: false, customer: cust })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load customer details'))
      setDetailModal({ open: false, loading: false, customer: null })
    }
  }

  const toggleStatus = async (c) => {
    try {
      await adminUpdateCustomerStatus(c.id, !c.is_active)
      toast.success(c.is_active ? `Deactivated ${c.full_name}` : `Activated ${c.full_name}`)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Customer Directory</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Customers ({data.total})
          </h1>
          <p className="mt-1 text-sm text-muted">
            Search registered households, inspect saved addresses &amp; order spend, and manage
            account status.
          </p>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setPage(1)
                  setQ(e.target.value)
                }}
                placeholder="Search customer name, email, or phone…"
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
              <option value="">All Accounts</option>
              <option value="active">Active Only</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">No customers found</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Bookings</th>
                    <th className="px-4 py-3 text-right">Total Spend (₹)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((c) => (
                    <tr key={c.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-primary">{c.full_name}</p>
                        <p className="text-xs text-muted">{c.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">{c.phone}</td>
                      <td className="px-4 py-3 font-semibold text-primary">{c.total_bookings}</td>
                      <td className="px-4 py-3 text-right font-display font-bold text-primary">
                        {formatINR(c.total_spent)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={c.is_active ? 'secondary' : 'neutral'}>
                          {c.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openDetail(c.id)}>
                            <Eye className="h-3.5 w-3.5" /> View
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggleStatus(c)}>
                            <Power className="h-3.5 w-3.5" /> {c.is_active ? 'Disable' : 'Enable'}
                          </Button>
                        </div>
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

      <Modal
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, customer: null })}
        title={detailModal.customer?.full_name || 'Customer Profile'}
        maxWidth="max-w-2xl"
      >
        {detailModal.loading || !detailModal.customer ? (
          <p className="text-sm text-muted">Loading customer profile…</p>
        ) : (
          <div className="space-y-5 text-sm">
            <div className="grid gap-3 rounded-2xl bg-surface p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="text-muted">Contact</p>
                <p className="font-semibold text-primary">{detailModal.customer.email}</p>
                <p className="text-ink">{detailModal.customer.phone}</p>
              </div>
              <div>
                <p className="text-muted">Referral Code</p>
                <p className="font-mono font-bold text-primary">
                  {detailModal.customer.referral_code}
                </p>
              </div>
              <div>
                <p className="text-muted">Lifetime Spend</p>
                <p className="font-display text-base font-extrabold text-primary">
                  {formatINR(detailModal.customer.total_spent)} ({detailModal.customer.total_bookings}{' '}
                  bookings)
                </p>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-primary">
                <MapPin className="h-4 w-4 text-secondary" /> Saved Addresses
              </h3>
              {detailModal.customer.addresses.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No saved addresses yet.</p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {detailModal.customer.addresses.map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                      <p className="font-semibold uppercase text-primary">{a.label}</p>
                      <p className="mt-1 text-muted">
                        {a.line1}
                        {a.line2 ? `, ${a.line2}` : ''}, {a.city} – <strong>{a.pincode}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-display text-sm font-bold text-primary">Recent Bookings</h3>
              {detailModal.customer.recent_bookings.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No bookings yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs">
                  {detailModal.customer.recent_bookings.map((b) => (
                    <li key={b.id} className="flex items-center justify-between py-2">
                      <div>
                        <span className="font-mono font-bold text-primary">{b.booking_number}</span>
                        {b.order_number && (
                          <span className="ml-2 text-muted">({b.order_number})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        <span className="font-bold text-primary">{formatINR(b.total_amount)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
