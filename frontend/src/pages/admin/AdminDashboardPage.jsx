import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  IndianRupee,
  Users,
  CalendarCheck,
  Loader,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowRight,
  Activity,
  Truck,
  UserCog,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  fetchDashboardSummary,
  fetchMonthlyRevenue,
  fetchRecentActivity,
  fetchServicePopularity,
  fetchStatusDistribution,
  fetchWeeklyBookings,
} from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

const PIE_COLORS = [
  '#123B56',
  '#19B6A4',
  '#FFCA66',
  '#0EA5E9',
  '#6366F1',
  '#10B981',
  '#F97316',
  '#EF4444',
]

export default function AdminDashboardPage() {
  useDocumentTitle('Admin Analytics Overview')
  const [summary, setSummary] = useState(null)
  const [revenue, setRevenue] = useState([])
  const [weekly, setWeekly] = useState([])
  const [popularity, setPopularity] = useState([])
  const [statusDist, setStatusDist] = useState([])
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    try {
      const [sum, rev, wk, pop, dist, act] = await Promise.all([
        fetchDashboardSummary(),
        fetchMonthlyRevenue(6),
        fetchWeeklyBookings(7),
        fetchServicePopularity(6),
        fetchStatusDistribution(),
        fetchRecentActivity(10),
      ])
      setSummary(sum)
      setRevenue(rev.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
      setWeekly(wk.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
      setPopularity(pop.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
      setStatusDist(dist)
      setActivity(act)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load dashboard analytics'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchDashboardSummary(),
      fetchMonthlyRevenue(6),
      fetchWeeklyBookings(7),
      fetchServicePopularity(6),
      fetchStatusDistribution(),
      fetchRecentActivity(10),
    ])
      .then(([sum, rev, wk, pop, dist, act]) => {
        if (!active) return
        setSummary(sum)
        setRevenue(rev.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
        setWeekly(wk.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
        setPopularity(pop.map((p) => ({ ...p, revenueNum: Number(p.revenue) })))
        setStatusDist(dist)
        setActivity(act)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load dashboard analytics'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const kpis = [
    {
      label: 'Total Revenue',
      value: formatINR(summary?.total_revenue ?? 0),
      icon: IndianRupee,
      tone: 'bg-primary text-white',
    },
    {
      label: 'Total Customers',
      value: summary?.total_customers ?? 0,
      icon: Users,
      tone: 'bg-secondary-50 text-secondary-600',
    },
    {
      label: 'Total Bookings',
      value: summary?.total_bookings ?? 0,
      icon: CalendarCheck,
      tone: 'bg-primary-50 text-primary',
    },
    {
      label: 'Active Orders',
      value: summary?.active_orders ?? 0,
      icon: Loader,
      tone: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Completed Orders',
      value: summary?.completed_orders ?? 0,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Pending Orders',
      value: summary?.pending_orders ?? 0,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-800',
    },
  ]

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="accent">Live Database Analytics</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Operations Overview
            </h1>
            <p className="mt-1 text-sm text-muted">
              Real-time revenue, customer bookings, service demand, and dispatch health in INR.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => loadAll(true)} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button variant="secondary" size="sm" to="/admin/orders">
              Manage Orders <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* 6 Required KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {kpis.map((item) => {
              const Icon = item.icon
              return (
                <Card key={item.label} className="p-4">
                  <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${item.tone}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="mt-3 text-xs font-semibold text-muted">{item.label}</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-primary">
                    {item.value}
                  </p>
                </Card>
              )
            })}
          </div>
        )}

        {/* Quick Operational Strip */}
        {!loading && summary && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted">Scheduled Pickups Today</p>
                  <p className="font-display text-lg font-bold text-primary">
                    {summary.today_pickups} pickups
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" to="/admin/pickups">
                Pickup Desk
              </Button>
            </Card>
            <Card className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <UserCog className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted">Active Delivery &amp; Facility Staff</p>
                  <p className="font-display text-lg font-bold text-primary">
                    {summary.total_staff} active members
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" to="/admin/staff">
                Staff Directory
              </Button>
            </Card>
          </div>
        )}

        {/* Row 1 Charts: Monthly Revenue + Weekly Bookings */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-primary">
              Monthly Revenue (Last 6 Months)
            </h2>
            <p className="text-xs text-muted">Settled INR revenue from paid orders</p>
            <div className="mt-4 h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenue} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#19B6A4" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#19B6A4" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#526576' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#526576' }} />
                  <Tooltip formatter={(val) => [formatINR(val), 'Revenue']} />
                  <Area
                    type="monotone"
                    dataKey="revenueNum"
                    stroke="#123B56"
                    strokeWidth={2.5}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-primary">
              Weekly Bookings (Last 7 Days)
            </h2>
            <p className="text-xs text-muted">Daily customer booking volume</p>
            <div className="mt-4 h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#526576' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#526576' }} />
                  <Tooltip />
                  <Bar dataKey="bookings" name="Bookings" fill="#19B6A4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Row 2 Charts: Service Popularity + Order Status Distribution */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-7">
            <h2 className="font-display text-base font-bold text-primary">Service Popularity</h2>
            <p className="text-xs text-muted">Top services ranked by booked INR revenue</p>
            {popularity.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted">
                Service popularity appears as bookings are placed.
              </p>
            ) : (
              <div className="mt-4 h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={popularity}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#526576' }} />
                    <YAxis
                      type="category"
                      dataKey="service_name"
                      width={130}
                      tick={{ fontSize: 11, fill: '#172B3A' }}
                    />
                    <Tooltip formatter={(val) => [formatINR(val), 'Revenue']} />
                    <Bar dataKey="revenueNum" name="Revenue" fill="#123B56" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-primary">
              Order Status Distribution
            </h2>
            <p className="text-xs text-muted">Live breakdown across all 13 lifecycle stages</p>
            {statusDist.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted">No orders recorded yet.</p>
            ) : (
              <>
                <div className="mt-2 h-52 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDist}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={2}
                      >
                        {statusDist.map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {statusDist.map((entry, idx) => (
                    <span
                      key={entry.status}
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-ink"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {entry.label}: <strong>{entry.count}</strong>
                    </span>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Recent Activities Feed */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-secondary" />
              <h2 className="font-display text-base font-bold text-primary">Recent Activities</h2>
            </div>
            <Button variant="outline" size="sm" to="/admin/reports">
              View Reports &amp; Logs
            </Button>
          </div>
          {activity.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No platform activity recorded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {activity.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-primary">{item.title}</p>
                    <p className="text-xs text-muted">
                      {item.subtitle || 'System event'}
                      {item.actor_name ? ` · by ${item.actor_name}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {new Date(item.created_at).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageTransition>
  )
}
