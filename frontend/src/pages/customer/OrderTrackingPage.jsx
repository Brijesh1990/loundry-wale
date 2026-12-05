import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  Circle,
  Clock,
  MapPin,
  ReceiptIndianRupee,
  Printer,
  Truck,
  Star,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  fetchOrderInvoice,
  fetchOrderTracking,
  ORDER_MILESTONES,
  ORDER_STATUS_LABELS,
} from '../../services/orderService'
import { submitOrderReview } from '../../services/engagementService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'
import PayOnlineButton from '../../components/common/PayOnlineButton'

const POLL_INTERVAL_MS = 15000

export default function OrderTrackingPage() {
  const { id } = useParams()
  const [tracking, setTracking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [invoiceModal, setInvoiceModal] = useState({ open: false, data: null, loading: false })
  const [rating, setRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewSubmitted, setReviewSubmitted] = useState(false)
  const [submittingReview, setSubmittingReview] = useState(false)

  useDocumentTitle(tracking ? `Track ${tracking.order_number}` : 'Track Order')

  const loadTracking = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true)
      try {
        const res = await fetchOrderTracking(id)
        setTracking(res)
      } catch (err) {
        if (!silent) toast.error(getErrorMessage(err, 'Could not load order tracking'))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id],
  )

  useEffect(() => {
    let active = true
    fetchOrderTracking(id)
      .then((res) => {
        if (active) setTracking(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load order tracking'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  // Auto-poll every 15s while order is active
  useEffect(() => {
    if (!tracking || tracking.status === 'delivered' || tracking.status === 'cancelled') {
      return undefined
    }
    const timer = window.setInterval(() => {
      loadTracking(true)
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [tracking, loadTracking])

  const openInvoice = async () => {
    setInvoiceModal({ open: true, data: null, loading: true })
    try {
      const data = await fetchOrderInvoice(id)
      setInvoiceModal({ open: true, data, loading: false })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load invoice'))
      setInvoiceModal({ open: false, data: null, loading: false })
    }
  }

  const handleReviewSubmit = async (e) => {
    e.preventDefault()
    if (!tracking) return
    setSubmittingReview(true)
    try {
      await submitOrderReview(tracking.order_id, {
        rating,
        comment: reviewComment.trim() || null,
      })
      setReviewSubmitted(true)
      toast.success('Thank you for rating Loundry Wale!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not submit review'))
    } finally {
      setSubmittingReview(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (!tracking) {
    return (
      <Card className="p-8 text-center">
        <p className="font-display text-lg font-bold text-primary">Order not found</p>
        <Button variant="primary" to="/bookings" className="mt-4">
          Back to My Bookings
        </Button>
      </Card>
    )
  }

  const currentIdx = ORDER_MILESTONES.indexOf(tracking.status)
  const isCancelled = tracking.status === 'cancelled'
  const addr = tracking.address_snapshot || {}

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/bookings/${tracking.booking_id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-600 hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Booking {tracking.booking_number}
          </Link>

          <div className="flex flex-wrap gap-2">
            {!isCancelled &&
              (tracking.payment_status === 'pending' || tracking.payment_status === 'failed') && (
                <PayOnlineButton
                  orderId={tracking.order_id}
                  amount={tracking.total_amount}
                  size="sm"
                  onVerified={() => loadTracking(false)}
                />
              )}
            <Button variant="outline" size="sm" onClick={() => loadTracking(false)} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh Status
            </Button>
            <Button variant="primary" size="sm" onClick={openInvoice}>
              <ReceiptIndianRupee className="h-4 w-4" /> View GST Invoice
            </Button>
          </div>
        </div>

        {/* Summary Header */}
        <Card className="p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-primary">
                  {tracking.order_number}
                </h1>
                <StatusBadge status={tracking.status} />
                <StatusBadge status={tracking.payment_status} />
              </div>
              <p className="mt-1.5 text-xs text-muted">
                Booking: <strong className="font-mono text-primary">{tracking.booking_number}</strong> ·
                Delivery: <strong className="uppercase">{tracking.delivery_type}</strong> ·
                Payment: <strong className="uppercase">{tracking.payment_method}</strong>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted">Estimated Delivery</p>
              <p className="font-display text-base font-bold text-primary">
                {new Date(tracking.estimated_delivery_at).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Live 12-Stage Visual Progress & Audit Timeline */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-primary">Live Progress</h2>
                {!isCancelled && tracking.status !== 'delivered' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-600">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-secondary" />
                    Auto-updating every 15s
                  </span>
                )}
              </div>

              {isCancelled ? (
                <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                  This order has been cancelled. Check the activity timeline below for details.
                </div>
              ) : (
                <ol className="mt-5 space-y-3">
                  {ORDER_MILESTONES.map((stage, idx) => {
                    const completed = currentIdx >= idx
                    const isCurrent = currentIdx === idx
                    const matchEvent = [...tracking.timeline]
                      .reverse()
                      .find((ev) => ev.to_status === stage)
                    return (
                      <li key={stage} className="flex items-start gap-3">
                        <div className="mt-0.5 shrink-0">
                          {completed ? (
                            <CheckCircle2
                              className={`h-5 w-5 ${isCurrent ? 'text-primary' : 'text-secondary'}`}
                            />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 border-b border-slate-100 pb-2.5 last:border-b-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-sm font-semibold ${
                                isCurrent
                                  ? 'text-primary'
                                  : completed
                                    ? 'text-ink'
                                    : 'text-slate-400'
                              }`}
                            >
                              {ORDER_STATUS_LABELS[stage]}
                            </p>
                            {matchEvent && (
                              <span className="text-[11px] text-muted">
                                {new Date(matchEvent.created_at).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                          {matchEvent?.note && (
                            <p className="mt-0.5 text-xs text-muted">{matchEvent.note}</p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </Card>

            {/* Post-delivery Customer Review Form */}
            {tracking.status === 'delivered' && (
              <Card className="p-6">
                <h2 className="font-display text-lg font-bold text-primary">
                  Rate Your Laundry Experience
                </h2>
                {reviewSubmitted ? (
                  <p className="mt-2 rounded-xl bg-secondary-50 p-3 text-sm font-medium text-secondary-600">
                    Thank you! Your verified review has been saved.
                  </p>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="mt-3 space-y-3">
                    <div className="flex items-center gap-1.5" role="group" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`Rate ${star} stars`}
                          onClick={() => setRating(star)}
                          className="rounded-lg p-1 cursor-pointer"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              star <= rating
                                ? 'fill-accent text-accent-600'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-semibold text-primary">{rating} / 5</span>
                    </div>
                    <textarea
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share how your garments, ironing, and pickup experience went…"
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    />
                    <Button type="submit" variant="secondary" size="sm" disabled={submittingReview}>
                      Submit Verified Review
                    </Button>
                  </form>
                )}
              </Card>
            )}
          </div>

          {/* Right: Pickup Info, Rider, Items & Totals */}
          <div className="space-y-5 lg:col-span-5">
            {tracking.assigned_rider_name && (
              <Card className="flex items-center gap-3 border-secondary/35 bg-secondary-50/70 p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-secondary-600">
                    Assigned Delivery Partner
                  </p>
                  <p className="font-display text-base font-bold text-primary">
                    {tracking.assigned_rider_name}
                  </p>
                </div>
              </Card>
            )}

            <Card className="p-5 space-y-3 text-sm">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <Clock className="h-4 w-4 text-secondary" /> Pickup Window
              </div>
              <p className="font-semibold text-ink">
                {tracking.pickup_slot.slot_date} · {tracking.pickup_slot.label}
              </p>
              <div className="flex items-start gap-2 border-t border-slate-100 pt-3 text-xs text-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <span>
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} –{' '}
                  <strong>{addr.pincode}</strong>
                </span>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">Order Items</h2>
              <ul className="mt-3 divide-y divide-slate-100 text-xs">
                {tracking.items.map((item) => (
                  <li key={item.id} className="flex justify-between py-2">
                    <span className="text-ink">
                      {item.item_name} ({item.quantity} {item.unit})
                    </span>
                    <span className="font-semibold text-primary">{formatINR(item.line_total)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-sm">
                <span className="font-display font-bold text-primary">Total Payable</span>
                <span className="font-display text-lg font-extrabold text-primary">
                  {formatINR(tracking.total_amount)}
                </span>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* GST Invoice Modal */}
      <Modal
        open={invoiceModal.open}
        onClose={() => setInvoiceModal({ open: false, data: null, loading: false })}
        title={invoiceModal.data ? `Tax Invoice ${invoiceModal.data.invoice_number}` : 'Tax Invoice'}
        maxWidth="max-w-2xl"
      >
        {invoiceModal.loading || !invoiceModal.data ? (
          <p className="text-sm text-muted">Loading GST invoice…</p>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-muted">
              <div>
                <p className="font-display text-base font-bold text-primary">
                  {invoiceModal.data.business_name}
                </p>
                <p>{invoiceModal.data.business_address}</p>
                <p>
                  {invoiceModal.data.business_phone} · {invoiceModal.data.business_email}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono font-bold text-primary">{invoiceModal.data.order_number}</p>
                <p>Billed to: {invoiceModal.data.customer_name}</p>
                <p>{invoiceModal.data.customer_phone}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-muted">
                  <th className="py-2">Service / Item</th>
                  <th className="py-2">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceModal.data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-medium text-ink">
                      {item.service_name} – {item.item_name}
                    </td>
                    <td className="py-2 text-muted">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2 text-right text-muted">{formatINR(item.unit_price)}</td>
                    <td className="py-2 text-right font-semibold text-primary">
                      {formatINR(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="space-y-1 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd>{formatINR(invoiceModal.data.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Express Surcharge</dt>
                <dd>{formatINR(invoiceModal.data.express_surcharge)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery Charge</dt>
                <dd>{formatINR(invoiceModal.data.delivery_charge)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Discount</dt>
                <dd>−{formatINR(invoiceModal.data.discount_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">GST ({invoiceModal.data.tax_rate}%)</dt>
                <dd>{formatINR(invoiceModal.data.tax_amount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-primary">
                <dt>Total Payable</dt>
                <dd>{formatINR(invoiceModal.data.total_amount)}</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
