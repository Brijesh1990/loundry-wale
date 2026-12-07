import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CalendarClock, Sparkles, Power, Trash2, ArrowRight, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminDeleteSlot,
  adminGenerateSlots,
  adminListSlots,
  adminUpdateSlot,
} from '../../services/adminService'
import { adminAssignStaff, adminListOrders, adminListStaffOptions } from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

function addDaysIso(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
}

export default function AdminPickupsPage() {
  useDocumentTitle('Pickup Management')
  const [tab, setTab] = useState('dispatch')
  const [orders, setOrders] = useState([])
  const [riders, setRiders] = useState([])
  const [selectedRider, setSelectedRider] = useState({})
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [genModal, setGenModal] = useState(false)
  const [genForm, setGenForm] = useState({
    date_from: addDaysIso(1),
    date_to: addDaysIso(7),
    capacity: 12,
  })
  const [generating, setGenerating] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [confirmed, assigned, staffOpts, slotList] = await Promise.all([
        adminListOrders({ status: 'booking_confirmed', page_size: 40 }),
        adminListOrders({ status: 'pickup_assigned', page_size: 40 }),
        adminListStaffOptions(),
        adminListSlots({ date_from: addDaysIso(0), date_to: addDaysIso(14) }),
      ])
      setOrders([...confirmed.items, ...assigned.items])
      setRiders(staffOpts.filter((s) => (s.role || s.role_code) === 'delivery_staff'))
      setSlots(slotList)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load pickup management data'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      adminListOrders({ status: 'booking_confirmed', page_size: 40 }),
      adminListOrders({ status: 'pickup_assigned', page_size: 40 }),
      adminListStaffOptions(),
      adminListSlots({ date_from: addDaysIso(0), date_to: addDaysIso(14) }),
    ])
      .then(([confirmed, assigned, staffOpts, slotList]) => {
        if (!active) return
        setOrders([...confirmed.items, ...assigned.items])
        setRiders(staffOpts.filter((s) => (s.role || s.role_code) === 'delivery_staff'))
        setSlots(slotList)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load pickup management data'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleAssignPickup = async (orderId) => {
    const staffId = Number(selectedRider[orderId])
    if (!staffId) {
      toast.error('Select a delivery staff member first')
      return
    }
    try {
      await adminAssignStaff(orderId, { staff_id: staffId, assignment_type: 'pickup' })
      toast.success('Pickup rider assigned')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    setGenerating(true)
    try {
      const res = await adminGenerateSlots({
        date_from: genForm.date_from,
        date_to: genForm.date_to,
        capacity: Number(genForm.capacity),
      })
      toast.success(`Created ${res.created_count} slots (${res.skipped_count} already existed)`)
      setGenModal(false)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setGenerating(false)
    }
  }

  const handleToggleSlot = async (slot) => {
    try {
      await adminUpdateSlot(slot.id, { is_active: !slot.is_active })
      toast.success(slot.is_active ? 'Slot disabled' : 'Slot enabled')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteSlot = async (slot) => {
    try {
      await adminDeleteSlot(slot.id)
      toast.success('Slot removed')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="accent">Pickup Desk</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Pickup Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Assign doorstep pickup riders and configure 2-hour pickup window capacities.
            </p>
          </div>
          <Button variant="primary" onClick={() => setGenModal(true)}>
            <Sparkles className="h-4 w-4" /> Bulk Generate Slots
          </Button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('dispatch')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
              tab === 'dispatch'
                ? 'bg-primary text-white'
                : 'border border-slate-200 bg-white text-muted hover:text-primary'
            }`}
          >
            Pickup Dispatch Queue ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('slots')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
              tab === 'slots'
                ? 'bg-primary text-white'
                : 'border border-slate-200 bg-white text-muted hover:text-primary'
            }`}
          >
            Pickup Slots ({slots.length})
          </button>
        </div>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : tab === 'dispatch' ? (
          orders.length === 0 ? (
            <Card className="p-10 text-center">
              <CalendarClock className="mx-auto h-8 w-8 text-secondary" />
              <p className="mt-3 font-display text-base font-bold text-primary">
                No pickups awaiting dispatch
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <Card
                  key={ord.id}
                  className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-primary">
                        {ord.order_number}
                      </span>
                      <StatusBadge status={ord.status} />
                      <Badge tone={ord.delivery_type === 'express' ? 'accent' : 'neutral'}>
                        {ord.delivery_type.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">
                      <strong className="text-ink">{ord.customer_name}</strong> ({ord.customer_phone}) ·{' '}
                      {ord.city} – <strong>{ord.pincode}</strong> · Slot:{' '}
                      <strong className="text-primary">
                        {ord.pickup_date} ({ord.pickup_window})
                      </strong>{' '}
                      · {formatINR(ord.total_amount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedRider[ord.id] || ''}
                      onChange={(e) =>
                        setSelectedRider((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      aria-label={`Select rider for ${ord.order_number}`}
                      className="rounded-xl border border-slate-200 bg-surface px-3 py-1.5 text-xs"
                    >
                      <option value="">Choose Rider…</option>
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.full_name}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleAssignPickup(ord.id)}
                    >
                      Assign Pickup
                    </Button>
                    <Link
                      to={`/admin/orders/${ord.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Details <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">2-Hour Window</th>
                    <th className="px-4 py-3">Booked / Capacity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slots.map((s) => (
                    <tr key={s.id} className="hover:bg-surface/60">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-primary">
                        {s.slot_date}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-ink">{s.label}</td>
                      <td className="px-4 py-2.5 text-xs">
                        <strong className="text-primary">{s.booked_count}</strong> / {s.capacity}{' '}
                        <span className="text-muted">({s.available} free)</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={s.is_active ? 'secondary' : 'neutral'}>
                          {s.is_active ? 'Open' : 'Disabled'}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => handleToggleSlot(s)}>
                            <Power className="h-3.5 w-3.5" /> {s.is_active ? 'Close' : 'Open'}
                          </Button>
                          <button
                            type="button"
                            aria-label={`Delete slot ${s.slot_date} ${s.label}`}
                            onClick={() => handleDeleteSlot(s)}
                            className="rounded-xl border border-slate-200 p-2 text-muted hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      <Modal open={genModal} onClose={() => setGenModal(false)} title="Bulk Generate Pickup Slots">
        <form onSubmit={handleGenerate} className="space-y-4">
          <p className="text-xs text-muted">
            Generates all 5 standard 2-hour pickup windows (9 AM – 8 PM) for each day in the range,
            automatically skipping any existing slots.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">From Date</label>
              <input
                type="date"
                value={genForm.date_from}
                onChange={(e) => setGenForm((f) => ({ ...f, date_from: e.target.value }))}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">To Date</label>
              <input
                type="date"
                value={genForm.date_to}
                onChange={(e) => setGenForm((f) => ({ ...f, date_to: e.target.value }))}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-primary">Capacity per Slot</label>
            <input
              type="number"
              min="1"
              max="500"
              value={genForm.capacity}
              onChange={(e) => setGenForm((f) => ({ ...f, capacity: e.target.value }))}
              required
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setGenModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={generating}>
              {generating && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate Slots
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
