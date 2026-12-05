import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CreditCard, ShieldCheck } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { listMyPayments } from '../../services/paymentService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function PaymentsPage() {
  useDocumentTitle('Payment History')
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    listMyPayments({ page: 1, page_size: 25 })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load payment history'))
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
        <div>
          <Badge tone="secondary">Transactions</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            My Payment History
          </h1>
          <p className="mt-1 text-sm text-muted">
            All online Razorpay receipts, Cash on Delivery records, and refund statuses in INR.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-52 rounded-2xl" />
        ) : data.items.length === 0 ? (
          <Card className="p-10 text-center">
            <CreditCard className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-lg font-bold text-primary">No payments yet</p>
            <p className="mt-1 text-sm text-muted">
              Payments for your laundry bookings will appear here automatically.
            </p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Method / Reference</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount (₹)</th>
                    <th className="px-4 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <Link
                          to={`/orders/${p.order_id}/track`}
                          className="font-mono text-xs font-bold text-primary hover:underline"
                        >
                          {p.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold uppercase text-ink">{p.method}</span>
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
                            Refunded: {formatINR(p.refund_amount)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-primary">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted">
                        {new Date(p.paid_at || p.created_at).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-secondary" />
          Loundry Wale never stores debit/credit card numbers or UPI PINs.
        </div>
      </div>
    </PageTransition>
  )
}
