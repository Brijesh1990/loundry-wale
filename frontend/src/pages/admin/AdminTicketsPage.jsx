import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { LifeBuoy } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListTickets } from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminTicketsPage() {
  useDocumentTitle('Support Tickets')
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    adminListTickets()
      .then((res) => {
        if (active) setTickets(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load support tickets'))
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
          <Badge tone="accent">Customer Care Desk</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Support Tickets
          </h1>
          <p className="mt-1 text-sm text-muted">
            Track open customer inquiries, delivery escalations, and refund assistance threads.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : tickets.length === 0 ? (
          <Card className="p-10 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No support tickets open
            </p>
            <p className="mt-1 text-xs text-muted">
              Full customer ticket submission &amp; threaded reply workspace roll out in Phase 10.
            </p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Ticket #</th>
                    <th className="px-4 py-3">Subject &amp; Customer</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Messages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-primary">
                        {t.ticket_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{t.subject}</p>
                        <p className="text-xs text-muted">{t.customer_name}</p>
                      </td>
                      <td className="px-4 py-3 text-xs uppercase">{t.priority}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold">
                        {t.messages_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </PageTransition>
  )
}
