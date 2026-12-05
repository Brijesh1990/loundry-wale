import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Truck,
  CheckCircle2,
  Phone,
  MapPin,
  Banknote,
  MessageSquarePlus,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import {
  acceptStaffTask,
  fetchStaffDashboard,
  fetchStaffHistory,
  fetchStaffTasks,
  ORDER_STATUS_LABELS,
  staffAddOrderNote,
  staffCollectCod,
  staffUpdateOrderStatus,
} from '../../services/orderService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function StaffDashboardPage() {
  useDocumentTitle('Delivery Staff Portal')
  const { user } = useAuth()
  const [tab, setTab] = useState('active')
  const [typeFilter, setTypeFilter] = useState('all')
  const [stats, setStats] = useState(null)
  const [tasks, setTasks] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [noteDrafts, setNoteDrafts] = useState({})

  const loadAll = useCallback(async () => {
    try {
      const [s, activeTasks, doneTasks] = await Promise.all([
        fetchStaffDashboard(),
        fetchStaffTasks(),
        fetchStaffHistory(),
      ])
      setStats(s)
      setTasks(activeTasks)
      setHistory(doneTasks)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load assigned tasks'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchStaffDashboard(), fetchStaffTasks(), fetchStaffHistory()])
      .then(([s, activeTasks, doneTasks]) => {
        if (!active) return
        setStats(s)
        setTasks(activeTasks)
        setHistory(doneTasks)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load assigned tasks'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleAccept = async (assignmentId) => {
    try {
      await acceptStaffTask(assignmentId)
      toast.success('Assignment accepted')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAdvance = async (orderId, toStatus) => {
    try {
      await staffUpdateOrderStatus(orderId, { to_status: toStatus })
      toast.success(`Updated to ${ORDER_STATUS_LABELS[toStatus] || toStatus}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCollectCod = async (orderId) => {
    try {
      await staffCollectCod(orderId)
      toast.success('Cash on Delivery recorded as Paid')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddNote = async (orderId) => {
    const text = (noteDrafts[orderId] || '').trim()
    if (text.length < 2) return
    try {
      await staffAddOrderNote(orderId, text)
      setNoteDrafts((prev) => ({ ...prev, [orderId]: '' }))
      toast.success('Internal note saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const rawList = tab === 'active' ? tasks : history
  const visibleList =
    typeFilter === 'all' ? rawList : rawList.filter((t) => t.assignment_type === typeFilter)

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Delivery Staff Portal</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Hello, {user?.full_name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage your assigned doorstep pickups, deliveries, and COD collections.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll}>
            <RefreshCw className="h-4 w-4" /> Refresh Tasks
          </Button>
        </div>

        {/* KPIs */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-muted">Assigned Pickups</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-primary">
                {stats?.assigned_pickups ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-muted">Assigned Deliveries</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-primary">
                {stats?.assigned_deliveries ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-muted">Pending Tasks</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-secondary-600">
                {stats?.pending_tasks ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-muted">Completed</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
                {stats?.completed_tasks ?? 0}
              </p>
            </Card>
          </div>
        )}

        {/* Active vs History tabs + Type Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === 'active'
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-muted hover:text-primary'
              }`}
            >
              Active Tasks ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === 'history'
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-muted hover:text-primary'
              }`}
            >
              Completed History ({history.length})
            </button>
          </div>

          <div className="flex gap-1.5">
            {[
              { key: 'all', label: 'All Types' },
              { key: 'pickup', label: 'Pickups' },
              { key: 'delivery', label: 'Deliveries' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setTypeFilter(f.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  typeFilter === f.key
                    ? 'bg-secondary text-white'
                    : 'border border-slate-200 bg-white text-muted hover:text-primary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleList.length === 0 ? (
          <Card className="p-8 text-center">
            <Truck className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              {tab === 'active' ? 'No active tasks assigned yet' : 'No completed deliveries yet'}
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {visibleList.map((task) => {
              const addr = task.address_snapshot || {}
              return (
                <Card key={task.assignment_id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent" className="uppercase">
                          {task.assignment_type}
                        </Badge>
                        <span className="font-mono text-sm font-bold text-primary">
                          {task.order_number}
                        </span>
                        <StatusBadge status={task.order_status} />
                        <StatusBadge status={task.payment_status} />
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        Slot: <strong className="text-ink">{task.pickup_date} · {task.pickup_window}</strong> ·
                        Total: <strong className="text-primary">{formatINR(task.total_amount)}</strong> (
                        {task.payment_method.toUpperCase()})
                      </p>
                    </div>
                  </div>

                  {/* Customer contact & address */}
                  <div className="grid gap-3 rounded-2xl bg-surface p-4 text-xs sm:grid-cols-2">
                    <div className="flex items-start gap-2">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                      <div>
                        <p className="font-semibold text-primary">{task.customer_name}</p>
                        <a href={`tel:${task.customer_phone}`} className="text-secondary-600 hover:underline">
                          {task.customer_phone}
                        </a>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                      <p className="text-muted">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city} – <strong>{addr.pincode}</strong>
                      </p>
                    </div>
                  </div>

                  {tab === 'active' && (
                    <div className="space-y-3 border-t border-slate-100 pt-3">
                      <div className="flex flex-wrap gap-2">
                        {task.assignment_status === 'assigned' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAccept(task.assignment_id)}
                          >
                            <ClipboardCheck className="h-4 w-4" /> Accept Task
                          </Button>
                        )}
                        {task.next_statuses.map((st) => (
                          <Button
                            key={st}
                            variant="primary"
                            size="sm"
                            onClick={() => handleAdvance(task.order_id, st)}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Mark {ORDER_STATUS_LABELS[st] || st}
                          </Button>
                        ))}
                        {task.can_collect_cod && (
                          <Button
                            variant="accent"
                            size="sm"
                            onClick={() => handleCollectCod(task.order_id)}
                          >
                            <Banknote className="h-4 w-4" /> Collect COD ({formatINR(task.total_amount)})
                          </Button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[task.order_id] || ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [task.order_id]: e.target.value }))
                          }
                          placeholder="Add internal rider note…"
                          className="flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-1.5 text-xs"
                        />
                        <Button variant="outline" size="sm" onClick={() => handleAddNote(task.order_id)}>
                          <MessageSquarePlus className="h-3.5 w-3.5" /> Add Note
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </PageTransition>
  )
}
