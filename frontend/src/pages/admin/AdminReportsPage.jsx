import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Download, FileSpreadsheet, ShieldAlert } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminDownloadReportCsv,
  adminFetchOrdersReport,
  adminFetchRevenueReport,
  adminListAuditLogs,
} from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

function daysAgoIso(days) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
}

export default function AdminReportsPage() {
  useDocumentTitle('Reports & Audit Logs')
  const [tab, setTab] = useState('revenue')
  const [dateFrom, setDateFrom] = useState(daysAgoIso(29))
  const [dateTo, setDateTo] = useState(daysAgoIso(0))
  const [revReport, setRevReport] = useState(null)
  const [ordReport, setOrdReport] = useState(null)
  const [auditLogs, setAuditLogs] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      adminFetchRevenueReport({ date_from: dateFrom, date_to: dateTo }),
      adminFetchOrdersReport({ date_from: dateFrom, date_to: dateTo }),
      adminListAuditLogs({ page: 1, page_size: 30 }),
    ])
      .then(([rev, ord, logs]) => {
        if (!active) return
        setRevReport(rev)
        setOrdReport(ord)
        setAuditLogs(logs)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not generate reports'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dateFrom, dateTo])

  const handleCsvDownload = async (kind) => {
    try {
      await adminDownloadReportCsv(kind, { date_from: dateFrom, date_to: dateTo })
      toast.success(`Downloaded ${kind} CSV report`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download CSV report'))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="accent">Business Intelligence</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Reports &amp; Audit Trail
            </h1>
            <p className="mt-1 text-sm text-muted">
              Analyze INR revenue, export CSV statements for accounting, and inspect security audit
              logs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => handleCsvDownload('revenue')}>
              <Download className="h-4 w-4" /> Revenue CSV
            </Button>
            <Button variant="primary" size="sm" onClick={() => handleCsvDownload('orders')}>
              <FileSpreadsheet className="h-4 w-4" /> Orders CSV
            </Button>
          </div>
        </div>

        {/* Date range + Tabs */}
        <Card className="flex flex-col justify-between gap-4 p-4 md:flex-row md:items-center">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'revenue', label: 'Revenue Report' },
              { key: 'orders', label: 'Orders Report' },
              { key: 'audit', label: `Audit Logs (${auditLogs.total})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === t.key
                    ? 'bg-primary text-white'
                    : 'border border-slate-200 bg-surface text-muted hover:text-primary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab !== 'audit' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-semibold text-primary">From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-xl border border-slate-200 bg-surface px-2.5 py-1.5"
              />
              <label className="font-semibold text-primary">To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-xl border border-slate-200 bg-surface px-2.5 py-1.5"
              />
            </div>
          )}
        </Card>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : tab === 'revenue' && revReport ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-muted">Online (Razorpay)</p>
                <p className="mt-1 font-display text-xl font-extrabold text-primary">
                  {formatINR(revReport.total_online)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Cash on Delivery</p>
                <p className="mt-1 font-display text-xl font-extrabold text-primary">
                  {formatINR(revReport.total_cod)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Refunded</p>
                <p className="mt-1 font-display text-xl font-extrabold text-rose-700">
                  {formatINR(revReport.total_refunded)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Net Revenue (INR)</p>
                <p className="mt-1 font-display text-xl font-extrabold text-secondary-600">
                  {formatINR(revReport.total_net_revenue)}
                </p>
              </Card>
            </div>

            <Card className="overflow-hidden">
              {revReport.days.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted">
                  No settled payments in this date range.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Payments</th>
                        <th className="px-4 py-3 text-right">Online</th>
                        <th className="px-4 py-3 text-right">COD</th>
                        <th className="px-4 py-3 text-right">Refunded</th>
                        <th className="px-4 py-3 text-right">Net INR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {revReport.days.map((d) => (
                        <tr key={d.date}>
                          <td className="px-4 py-2.5 font-mono text-xs">{d.date}</td>
                          <td className="px-4 py-2.5 text-xs">{d.orders_count}</td>
                          <td className="px-4 py-2.5 text-right text-xs">{formatINR(d.online_revenue)}</td>
                          <td className="px-4 py-2.5 text-right text-xs">{formatINR(d.cod_revenue)}</td>
                          <td className="px-4 py-2.5 text-right text-xs text-rose-700">
                            {formatINR(d.refunded_amount)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-primary">
                            {formatINR(d.net_revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        ) : tab === 'orders' && ordReport ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-muted">Total Orders</p>
                <p className="mt-1 font-display text-xl font-extrabold text-primary">
                  {ordReport.total_orders}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Delivered</p>
                <p className="mt-1 font-display text-xl font-extrabold text-emerald-700">
                  {ordReport.delivered_orders}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Cancelled</p>
                <p className="mt-1 font-display text-xl font-extrabold text-rose-700">
                  {ordReport.cancelled_orders}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Gross Booked Value</p>
                <p className="mt-1 font-display text-xl font-extrabold text-primary">
                  {formatINR(ordReport.gross_amount)}
                </p>
              </Card>
            </div>

            <Card className="overflow-hidden">
              {ordReport.rows.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted">No orders in this date range.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                        <th className="px-4 py-3">Order #</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Payment</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ordReport.rows.map((r) => (
                        <tr key={r.order_number}>
                          <td className="px-4 py-2.5 font-mono text-xs font-bold text-primary">
                            {r.order_number}
                          </td>
                          <td className="px-4 py-2.5 text-xs">{r.customer_name}</td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={r.status} />
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={r.payment_status} />
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-primary">
                            {formatINR(r.total_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        ) : (
          <Card className="overflow-hidden">
            {auditLogs.items.length === 0 ? (
              <div className="p-10 text-center">
                <ShieldAlert className="mx-auto h-8 w-8 text-secondary" />
                <p className="mt-2 text-sm text-muted">No audit logs recorded yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-surface uppercase text-muted">
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Entity</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.items.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-primary">
                          {log.action}
                        </td>
                        <td className="px-4 py-2.5 text-muted">
                          {log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''}
                        </td>
                        <td className="px-4 py-2.5 text-ink">{log.actor_name || 'System'}</td>
                        <td className="px-4 py-2.5 text-right text-muted">
                          {new Date(log.created_at).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>
    </PageTransition>
  )
}
