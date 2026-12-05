import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Sparkles, CheckCircle2, ClipboardPenLine, RefreshCw } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import {
  fetchOperatorDashboard,
  fetchOperatorOrders,
  operatorUpdateInspection,
  operatorUpdateOrderStatus,
  ORDER_STATUS_LABELS,
} from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

const STAGE_FILTERS = [
  { key: '', label: 'All Facility' },
  { key: 'received_at_facility', label: 'Incoming' },
  { key: 'inspection_in_progress', label: 'Inspection' },
  { key: 'washing', label: 'Washing / Dry Clean' },
  { key: 'drying', label: 'Drying' },
  { key: 'ironing', label: 'Ironing' },
  { key: 'quality_check', label: 'Quality Check' },
  { key: 'ready_for_delivery', label: 'Ready' },
]

export default function OperatorDashboardPage() {
  useDocumentTitle('Laundry Operator Hub')
  const { user } = useAuth()
  const [stage, setStage] = useState('')
  const [counts, setCounts] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [notesMap, setNotesMap] = useState({})

  const reload = useCallback(
    async (selectedStage = stage) => {
      try {
        const [dash, queue] = await Promise.all([
          fetchOperatorDashboard(),
          fetchOperatorOrders(selectedStage || undefined),
        ])
        setCounts(dash)
        setOrders(queue)
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load facility queue'))
      } finally {
        setLoading(false)
      }
    },
    [stage],
  )

  useEffect(() => {
    let active = true
    Promise.all([fetchOperatorDashboard(), fetchOperatorOrders(stage || undefined)])
      .then(([dash, queue]) => {
        if (!active) return
        setCounts(dash)
        setOrders(queue)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load facility queue'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [stage])

  const handleStageAdvance = async (orderId, toStatus) => {
    try {
      await operatorUpdateOrderStatus(orderId, { to_status: toStatus })
      toast.success(`Moved order to ${ORDER_STATUS_LABELS[toStatus] || toStatus}`)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSaveInspection = async (orderId) => {
    const text = (notesMap[orderId] || '').trim()
    if (text.length < 2) {
      toast.error('Enter inspection notes first')
      return
    }
    try {
      await operatorUpdateInspection(orderId, text)
      toast.success('Garment inspection notes saved')
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Laundry Operator Hub</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Facility Processing Queue — {user?.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Inspect incoming garments, progress wash/dry/iron cycles, and approve orders ready for
              dispatch.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => reload()}>
            <RefreshCw className="h-4 w-4" /> Refresh Queue
          </Button>
        </div>

        {/* 6 Facility KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'New Orders', value: counts?.received_at_facility ?? 0, tone: 'text-primary' },
            {
              label: 'Processing',
              value:
                (counts?.inspection_in_progress ?? 0) +
                (counts?.washing ?? 0) +
                (counts?.drying ?? 0) +
                (counts?.ironing ?? 0),
              tone: 'text-sky-700',
            },
            { label: 'Washing Queue', value: counts?.washing ?? 0, tone: 'text-cyan-700' },
            { label: 'Ironing Queue', value: counts?.ironing ?? 0, tone: 'text-amber-700' },
            { label: 'Quality Check', value: counts?.quality_check ?? 0, tone: 'text-violet-700' },
            { label: 'Ready Orders', value: counts?.ready_for_delivery ?? 0, tone: 'text-emerald-700' },
          ].map((kpi) => (
            <Card key={kpi.label} className="p-3.5">
              <p className="text-[11px] font-semibold uppercase text-muted">{kpi.label}</p>
              <p className={`mt-1 font-display text-2xl font-extrabold ${kpi.tone}`}>
                {kpi.value}
              </p>
            </Card>
          ))}
        </div>

        {/* Stage Filter Pills with Live Counts */}
        <div className="flex flex-wrap gap-2">
          {STAGE_FILTERS.map((f) => {
            const count = f.key ? counts?.[f.key] ?? 0 : counts?.total_in_facility ?? 0
            return (
              <button
                key={f.key || 'all'}
                type="button"
                onClick={() => {
                  setLoading(true)
                  setStage(f.key)
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  stage === f.key
                    ? 'bg-primary text-white'
                    : 'border border-slate-200 bg-white text-muted hover:text-primary'
                }`}
              >
                {f.label} ({count})
              </button>
            )
          })}
        </div>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : orders.length === 0 ? (
          <Card className="p-8 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No orders waiting in this stage
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <Card key={order.order_id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">
                      {order.order_number}
                    </span>
                    <StatusBadge status={order.status} />
                    <Badge tone={order.delivery_type === 'express' ? 'accent' : 'neutral'}>
                      {order.delivery_type.toUpperCase()}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted">
                    ETA: {new Date(order.estimated_delivery_at).toLocaleString('en-IN')}
                  </span>
                </div>

                {/* Garments */}
                <ul className="divide-y divide-slate-100 rounded-2xl bg-surface px-4 py-2 text-xs">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex justify-between py-1.5">
                      <span className="font-semibold text-ink">
                        {item.service_name} — {item.item_name}
                      </span>
                      <span className="font-bold text-primary">
                        {item.quantity} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.special_instructions && (
                  <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Customer Care Note:</strong> {order.special_instructions}
                  </p>
                )}

                {order.inspection_notes && (
                  <p className="rounded-xl bg-primary-50/70 p-3 text-xs text-primary">
                    <strong>Saved Inspection Notes:</strong> {order.inspection_notes}
                  </p>
                )}

                {/* Inspection input + valid stage buttons */}
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={notesMap[order.order_id] ?? order.inspection_notes ?? ''}
                      onChange={(e) =>
                        setNotesMap((prev) => ({ ...prev, [order.order_id]: e.target.value }))
                      }
                      placeholder="Log stain, button, or fabric inspection notes…"
                      className="flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSaveInspection(order.order_id)}
                    >
                      <ClipboardPenLine className="h-3.5 w-3.5" /> Save Inspection
                    </Button>
                  </div>

                  {order.next_statuses.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {order.next_statuses.map((nextSt) => (
                        <Button
                          key={nextSt}
                          variant={nextSt === 'washing' && order.status === 'quality_check' ? 'outline' : 'secondary'}
                          size="sm"
                          onClick={() => handleStageAdvance(order.order_id, nextSt)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {nextSt === 'washing' && order.status === 'quality_check'
                            ? 'Send Back for Rework (Washing)'
                            : `Move to ${ORDER_STATUS_LABELS[nextSt] || nextSt}`}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  )
}
