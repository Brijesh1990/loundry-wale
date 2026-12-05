import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Search, CheckCircle2, RotateCcw, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminListPayments,
  adminMarkCodPaid,
  adminRefundPayment,
} from '../../services/paymentService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminPaymentsPage() {
  useDocumentTitle('Payments & Refunds')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [data, setData] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [refundModal, setRefundModal] = useState({ open: false, payment: null, amount: '', reason: '' })
  const [refunding, setRefunding] = useState(false)

  const reload = useCallback(async () => {
    try {
      const res = await adminListPayments({
        q: q.trim() || undefined,
        status: statusFilter || undefined,
        method: methodFilter || undefined,
        page_size: 30,
      })
      setData(res)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load payments'))
    } finally {
      setLoading(false)
    }
  }, [q, statusFilter, methodFilter])

  useEffect(() => {
    let active = true
    adminListPayments({
      q: q.trim() || undefined,
      status: statusFilter || undefined,
      method: methodFilter || undefined,
      page_size: 30,
    })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, statusFilter, methodFilter])

  const handleMarkPaid = async (paymentId) => {
    try {
      await adminMarkCodPaid(paymentId)
      toast.success('COD payment marked as Paid')
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleRefundSubmit = async (e) => {
    e.preventDefault()
    setRefunding(true)
    try {
      await adminRefundPayment(refundModal.payment.id, {
        amount: refundModal.amount ? Number(refundModal.amount).toFixed(2) : null,
        reason: refundModal.reason.trim() || 'Admin initiated refund',
      })
      toast.success('Refund initiated')
      setRefundModal({ open: false, payment: null, amount: '', reason: '' })
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setRefunding(false)
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Financial Operations</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Payments &amp; Refunds
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor Razorpay transactions, settle Cash on Delivery orders, and process verified
            refunds.
          </p>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search order #, customer, or Razorpay ID…"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Methods</option>
              <option value="online">Online (Razorpay)</option>
              <option value="cod">Cash on Delivery</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="created">Created / Pending</option>
              <option value="captured">Captured (Paid)</option>
              <option value="failed">Failed</option>
              <option value="refund_pending">Refund Pending</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted">No payment records found.</Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Order / Customer</th>
                    <th className="px-4 py-3">Method &amp; Gateway Ref</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount (₹)</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-primary">{p.order_number}</p>
                        <p className="text-xs text-muted">{p.customer_name}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold uppercase">{p.method}</span>
                        {p.gateway_payment_id && (
                          <span className="block font-mono text-[11px] text-muted">
                            {p.gateway_payment_id}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status === 'captured' ? 'paid' : p.status} />
                        {Number(p.refund_amount) > 0 && (
                          <span className="mt-1 block text-[11px] text-muted">
                            Refund: {formatINR(p.refund_amount)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-primary">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {p.method === 'cod' && p.status !== 'captured' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleMarkPaid(p.id)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                            </Button>
                          )}
                          {p.status === 'captured' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setRefundModal({
                                  open: true,
                                  payment: p,
                                  amount: p.amount,
                                  reason: '',
                                })
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Refund
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Modal
        open={refundModal.open}
        onClose={() => setRefundModal({ open: false, payment: null, amount: '', reason: '' })}
        title={`Refund Order ${refundModal.payment?.order_number || ''}`}
      >
        <form onSubmit={handleRefundSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-primary">Refund Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              max={refundModal.payment?.amount}
              value={refundModal.amount}
              onChange={(e) => setRefundModal((m) => ({ ...m, amount: e.target.value }))}
              required
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-primary">Reason</label>
            <input
              type="text"
              value={refundModal.reason}
              onChange={(e) => setRefundModal((m) => ({ ...m, reason: e.target.value }))}
              placeholder="e.g., Service adjustment or cancellation"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setRefundModal({ open: false, payment: null, amount: '', reason: '' })}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={refunding}>
              {refunding && <Loader2 className="h-4 w-4 animate-spin" />}
              Process Refund
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
