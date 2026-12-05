import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, CalendarClock, MapPin, XCircle, Loader2, Radar } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { cancelBooking, getBookingDetail } from '../../services/bookingService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'
import PayOnlineButton from '../../components/common/PayOnlineButton'

export default function BookingDetailPage() {
  const { id } = useParams()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)

  useDocumentTitle(booking ? `Booking ${booking.booking_number}` : 'Booking Details')

  useEffect(() => {
    let active = true
    getBookingDetail(id)
      .then((res) => {
        if (active) setBooking(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load booking'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const handleConfirmCancel = async () => {
    setCancelling(true)
    try {
      const updated = await cancelBooking(booking.id, cancelReason.trim())
      setBooking(updated)
      setCancelModalOpen(false)
      toast.success('Booking cancelled and pickup slot released')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-60 rounded-2xl" />
      </div>
    )
  }

  if (!booking) {
    return (
      <Card className="p-8 text-center">
        <p className="font-display text-lg font-bold text-primary">Booking not found</p>
        <Button variant="primary" to="/bookings" className="mt-4">
          Back to My Bookings
        </Button>
      </Card>
    )
  }

  const addr = booking.address_snapshot || {}

  return (
    <PageTransition>
      <div className="space-y-6">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-600 hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Bookings
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-primary">
                {booking.booking_number}
              </h1>
              <StatusBadge status={booking.order?.status || booking.status} />
              {booking.order?.payment_status && <StatusBadge status={booking.order.payment_status} />}
            </div>
            {booking.order && (
              <p className="mt-1 text-xs text-muted">
                Order #: <strong className="font-mono text-primary">{booking.order.order_number}</strong> ·{' '}
                Payment: <strong className="uppercase">{booking.payment_method}</strong> · Delivery:{' '}
                <strong className="uppercase">{booking.delivery_type}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {booking.order &&
              booking.order.status !== 'cancelled' &&
              (booking.order.payment_status === 'pending' ||
                booking.order.payment_status === 'failed') && (
                <PayOnlineButton
                  orderId={booking.order.id}
                  amount={booking.total_amount}
                  onVerified={async () => {
                    try {
                      setBooking(await getBookingDetail(booking.id))
                    } catch {
                      setBooking((prev) =>
                        prev?.order
                          ? { ...prev, order: { ...prev.order, payment_status: 'paid' } }
                          : prev,
                      )
                    }
                  }}
                />
              )}
            {booking.order && (
              <Button variant="secondary" to={`/orders/${booking.order.id}/track`}>
                <Radar className="h-4 w-4" /> Track Live Order
              </Button>
            )}
            {booking.can_cancel && (
              <Button variant="outline" onClick={() => setCancelModalOpen(true)}>
                <XCircle className="h-4 w-4 text-rose-600" /> Cancel Booking
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Items & Breakdown */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-6">
              <h2 className="font-display text-lg font-bold text-primary">Garment Items</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[320px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-muted">
                      <th className="py-2 pr-3">Service / Item</th>
                      <th className="px-3 py-2">Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="py-2 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {booking.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-ink">{item.item_name}</p>
                          <p className="text-xs text-muted">{item.service_name}</p>
                        </td>
                        <td className="px-3 py-3 text-xs text-muted">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-3 py-3 text-right text-xs text-muted">
                          {formatINR(item.unit_price)}
                        </td>
                        <td className="py-3 pl-3 text-right font-semibold text-primary">
                          {formatINR(item.line_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <dl className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-semibold">{formatINR(booking.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Express Surcharge</dt>
                  <dd className="font-semibold">{formatINR(booking.express_surcharge)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Delivery Charge</dt>
                  <dd className="font-semibold">{formatINR(booking.delivery_charge)}</dd>
                </div>
                {Number(booking.discount_amount) > 0 && (
                  <div className="flex justify-between text-secondary-600">
                    <dt>Coupon Discount</dt>
                    <dd className="font-semibold">−{formatINR(booking.discount_amount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted">GST ({booking.tax_rate}%)</dt>
                  <dd className="font-semibold">{formatINR(booking.tax_amount)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                  <dt className="font-display font-bold text-primary">Total Amount</dt>
                  <dd className="font-display text-xl font-extrabold text-primary">
                    {formatINR(booking.total_amount)}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>

          {/* Pickup & Address */}
          <div className="space-y-5 lg:col-span-5">
            <Card className="p-6">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <CalendarClock className="h-5 w-5 text-secondary" /> Pickup Schedule
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">
                {booking.pickup_slot.slot_date} · {booking.pickup_slot.label}
              </p>
              {booking.special_instructions && (
                <p className="mt-2 rounded-xl bg-surface p-3 text-xs text-muted">
                  <strong>Care note:</strong> {booking.special_instructions}
                </p>
              )}
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <MapPin className="h-5 w-5 text-secondary" /> Pickup Address
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">{addr.contact_name}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}
                {addr.landmark ? ` (${addr.landmark})` : ''}
                <br />
                {addr.city}, {addr.state} – <strong>{addr.pincode}</strong>
              </p>
              <p className="mt-1 text-xs text-muted">{addr.contact_phone}</p>
            </Card>

            {booking.cancellation_reason && (
              <Card className="border-rose-200 bg-rose-50/70 p-5 text-xs text-rose-900">
                <p className="font-semibold">Cancelled</p>
                <p className="mt-1">Reason: {booking.cancellation_reason}</p>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel This Booking?"
        subtitle="Your pickup slot and any applied coupon will be released automatically."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="cancel-reason" className="block text-xs font-semibold text-primary">
              Reason (Optional)
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Need to reschedule to another day"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelModalOpen(false)}>
              Keep Booking
            </Button>
            <Button variant="primary" disabled={cancelling} onClick={handleConfirmCancel}>
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </PageTransition>
  )
}
