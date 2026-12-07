import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Truck, ArrowRight, RefreshCw } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminAssignStaff, adminListOrders, adminListStaffOptions } from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminDeliveriesPage() {
  useDocumentTitle('Delivery Management')
  const [tab, setTab] = useState('ready')
  const [readyOrders, setReadyOrders] = useState([])
  const [outOrders, setOutOrders] = useState([])
  const [deliveredOrders, setDeliveredOrders] = useState([])
  const [riders, setRiders] = useState([])
  const [selectedRider, setSelectedRider] = useState({})
  const [loading, setLoading] = useState(true)

  const loadAll = useCallback(async () => {
    try {
      const [ready, out, done, staffOpts] = await Promise.all([
        adminListOrders({ status: 'ready_for_delivery', page_size: 40 }),
        adminListOrders({ status: 'out_for_delivery', page_size: 40 }),
        adminListOrders({ status: 'delivered', page_size: 25 }),
        adminListStaffOptions(),
      ])
      setReadyOrders(ready.items)
      setOutOrders(out.items)
      setDeliveredOrders(done.items)
      setRiders(staffOpts.filter((s) => (s.role || s.role_code) === 'delivery_staff'))
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load delivery queue'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      adminListOrders({ status: 'ready_for_delivery', page_size: 40 }),
      adminListOrders({ status: 'out_for_delivery', page_size: 40 }),
      adminListOrders({ status: 'delivered', page_size: 25 }),
      adminListStaffOptions(),
    ])
      .then(([ready, out, done, staffOpts]) => {
        if (!active) return
        setReadyOrders(ready.items)
        setOutOrders(out.items)
        setDeliveredOrders(done.items)
        setRiders(staffOpts.filter((s) => (s.role || s.role_code) === 'delivery_staff'))
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load delivery queue'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleAssignDelivery = async (orderId) => {
    const staffId = Number(selectedRider[orderId])
    if (!staffId) {
      toast.error('Choose a delivery partner first')
      return
    }
    try {
      await adminAssignStaff(orderId, { staff_id: staffId, assignment_type: 'delivery' })
      toast.success('Delivery partner assigned')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const list = tab === 'ready' ? readyOrders : tab === 'out' ? outOrders : deliveredOrders

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="accent">Last-Mile Dispatch</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Delivery Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Dispatch finished laundry orders to delivery partners, monitor out-for-delivery runs,
              and confirm doorstep drops.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll}>
            <RefreshCw className="h-4 w-4" /> Refresh Queue
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ready', label: `Ready for Delivery (${readyOrders.length})` },
            { key: 'out', label: `Out for Delivery (${outOrders.length})` },
            { key: 'done', label: `Recently Delivered (${deliveredOrders.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === t.key
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-muted hover:text-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : list.length === 0 ? (
          <Card className="p-10 text-center">
            <Truck className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No orders in this delivery stage
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {list.map((ord) => (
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
                    <StatusBadge status={ord.payment_status} />
                    <Badge tone="neutral" className="uppercase">
                      {ord.payment_method}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    <strong className="text-ink">{ord.customer_name}</strong> ({ord.customer_phone}) ·{' '}
                    {ord.city} – <strong>{ord.pincode}</strong> · Total:{' '}
                    <strong className="text-primary">{formatINR(ord.total_amount)}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {tab !== 'done' && (
                    <>
                      <select
                        value={selectedRider[ord.id] || ''}
                        onChange={(e) =>
                          setSelectedRider((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        aria-label={`Assign delivery rider for ${ord.order_number}`}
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
                        onClick={() => handleAssignDelivery(ord.id)}
                      >
                        Assign Delivery
                      </Button>
                    </>
                  )}
                  <Link
                    to={`/admin/orders/${ord.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Manage <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  )
}
