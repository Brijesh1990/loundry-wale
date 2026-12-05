import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, UserPlus, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminAssignStaff,
  adminGetOrder,
  adminListStaffOptions,
  adminUpdateOrderStatus,
  ORDER_STATUS_LABELS,
} from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminOrderDetailPage() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [staffOptions, setStaffOptions] = useState([])
  const [loading, setLoading] = useState(true)

  // Assignment form
  const [assignType, setAssignType] = useState('pickup')
  const [staffId, setStaffId] = useState('')
  const [assignNote, setAssignNote] = useState('')
  const [assigning, setAssigning] = useState(false)

  // Status form
  const [nextStatus, setNextStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  useDocumentTitle(order ? `Order ${order.order_number}` : 'Manage Order')

  useEffect(() => {
    let active = true
    Promise.all([adminGetOrder(id), adminListStaffOptions()])
      .then(([ord, staff]) => {
        if (!active) return
        setOrder(ord)
        setStaffOptions(staff)
        setNextStatus(ord.next_statuses[0] || '')
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load order'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const filteredStaff = staffOptions.filter((s) =>
    assignType === 'processing' ? s.role === 'laundry_operator' : s.role === 'delivery_staff',
  )

  const handleAssign = async (e) => {
    e.preventDefault()
    if (!staffId) {
      toast.error('Select a staff member to assign')
      return
    }
    setAssigning(true)
    try {
      const updated = await adminAssignStaff(order.id, {
        staff_id: Number(staffId),
        assignment_type: assignType,
        notes: assignNote.trim() || null,
      })
      setOrder(updated)
      setNextStatus(updated.next_statuses[0] || '')
      setAssignNote('')
      toast.success('Staff assigned to order')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  const handleUpdateStatus = async (e) => {
    e.preventDefault()
    if (!nextStatus) return
    setUpdatingStatus(true)
    try {
      const updated = await adminUpdateOrderStatus(order.id, {
        to_status: nextStatus,
        note: statusNote.trim() || null,
        is_internal: isInternal,
      })
      setOrder(updated)
      setNextStatus(updated.next_statuses[0] || '')
      setStatusNote('')
      toast.success(`Status updated to ${ORDER_STATUS_LABELS[updated.status] || updated.status}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
  }

  if (!order) {
    return (
      <Card className="p-8 text-center">
        <p className="font-display text-lg font-bold text-primary">Order not found</p>
        <Button variant="primary" to="/admin/orders" className="mt-4">
          Back to Orders
        </Button>
      </Card>
    )
  }

  const addr = order.address_snapshot || {}

  return (
    <PageTransition>
      <div className="space-y-6">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-600 hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> All Orders
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-primary">
                {order.order_number}
              </h1>
              <StatusBadge status={order.status} />
              <StatusBadge status={order.payment_status} />
            </div>
            <p className="mt-1 text-xs text-muted">
              Booking: <strong className="font-mono">{order.booking_number}</strong> · Customer:{' '}
              <strong>{order.customer_name}</strong> ({order.customer_phone})
            </p>
          </div>
          <p className="font-display text-2xl font-extrabold text-primary">
            {formatINR(order.total_amount)}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Operations Controls */}
          <div className="space-y-6 lg:col-span-5">
            {/* Assign Staff / Operator */}
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <UserPlus className="h-4 w-4 text-secondary" /> Assign Staff / Operator
              </h2>
              <form onSubmit={handleAssign} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-primary">Assignment Type</label>
                  <select
                    value={assignType}
                    onChange={(e) => {
                      setAssignType(e.target.value)
                      setStaffId('')
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                  >
                    <option value="pickup">Pickup (Delivery Staff)</option>
                    <option value="processing">Processing (Laundry Operator)</option>
                    <option value="delivery">Delivery (Delivery Staff)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-primary">Staff Member</label>
                  <select
                    value={staffId}
                    onChange={(e) => setStaffId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                  >
                    <option value="">Select staff…</option>
                    {filteredStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-primary">Dispatch Note</label>
                  <input
                    type="text"
                    value={assignNote}
                    onChange={(e) => setAssignNote(e.target.value)}
                    placeholder="Optional instruction for rider/operator"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                  />
                </div>

                <Button type="submit" variant="primary" size="sm" disabled={assigning} className="w-full">
                  {assigning && <Loader2 className="h-4 w-4 animate-spin" />}
                  Assign Staff
                </Button>
              </form>

              {order.assignments.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold uppercase text-muted">Assignments</p>
                  <ul className="mt-2 space-y-2 text-xs">
                    {order.assignments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between rounded-xl bg-surface px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-primary">{a.staff_name}</span>{' '}
                          <span className="text-muted">({a.assignment_type})</span>
                        </div>
                        <Badge tone={a.status === 'completed' ? 'secondary' : 'primary'}>
                          {a.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            {/* Valid State Transition */}
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <RefreshCw className="h-4 w-4 text-secondary" /> Update Order Status
              </h2>
              {order.next_statuses.length === 0 ? (
                <p className="mt-3 text-xs text-muted">
                  Order is in terminal state ({ORDER_STATUS_LABELS[order.status]}).
                </p>
              ) : (
                <form onSubmit={handleUpdateStatus} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-primary">Next Valid Stage</label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    >
                      {order.next_statuses.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st] || st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-primary">Status Note</label>
                    <input
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Optional note logged in order history"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                    />
                    Internal note (hidden from customer timeline)
                  </label>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={updatingStatus}
                    className="w-full"
                  >
                    {updatingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                    Advance Status
                  </Button>
                </form>
              )}
            </Card>
          </div>

          {/* Right: Customer Address, Items, Inspection Notes & Full Audit History */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">Pickup &amp; Garment Details</h2>
              <p className="mt-2 text-xs text-muted">
                Slot: <strong className="text-ink">{order.pickup_slot.slot_date} ({order.pickup_slot.label})</strong>
                <br />
                Address: {addr.line1}, {addr.city}, {addr.state} – {addr.pincode}
              </p>
              {order.inspection_notes && (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Operator Inspection Notes:</strong> {order.inspection_notes}
                </p>
              )}
              <ul className="mt-4 divide-y divide-slate-100 text-xs">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between py-2">
                    <span>
                      <strong>{item.item_name}</strong> ({item.service_name}) × {item.quantity}{' '}
                      {item.unit}
                    </span>
                    <span className="font-semibold text-primary">{formatINR(item.line_total)}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <ShieldCheck className="h-4 w-4 text-secondary" /> Full Status Audit History
              </h2>
              <ol className="mt-4 space-y-3 text-xs">
                {order.history.map((h) => (
                  <li key={h.id} className="rounded-xl border border-slate-100 bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={h.to_status} />
                        {h.is_internal && <Badge tone="neutral">Internal</Badge>}
                      </div>
                      <span className="text-muted">
                        {h.changed_by_name} · {new Date(h.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    {h.note && <p className="mt-1.5 text-ink">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
