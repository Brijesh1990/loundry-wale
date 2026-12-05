import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { LifeBuoy, MessageSquare, Send, Lock } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminGetTicket,
  adminListTickets,
  adminReplyTicket,
  adminUpdateTicket,
} from '../../services/engagementService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminTicketsPage() {
  useDocumentTitle('Support Tickets')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, loading: false, ticket: null })
  const [replyText, setReplyText] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [sending, setSending] = useState(false)

  const reload = useCallback(async () => {
    try {
      setTickets(
        await adminListTickets({
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
        }),
      )
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load support tickets'))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, priorityFilter])

  useEffect(() => {
    let active = true
    adminListTickets({
      status: statusFilter || undefined,
      priority: priorityFilter || undefined,
    })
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
  }, [statusFilter, priorityFilter])

  const openTicket = async (id) => {
    setModal({ open: true, loading: true, ticket: null })
    setReplyText('')
    setIsInternal(false)
    try {
      const detail = await adminGetTicket(id)
      setModal({ open: true, loading: false, ticket: detail })
    } catch (err) {
      toast.error(getErrorMessage(err))
      setModal({ open: false, loading: false, ticket: null })
    }
  }

  const handleStatusChange = async (newStatus) => {
    if (!modal.ticket) return
    try {
      const updated = await adminUpdateTicket(modal.ticket.id, { status: newStatus })
      setModal({ open: true, loading: false, ticket: updated })
      toast.success(`Ticket marked ${newStatus.replace('_', ' ')}`)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleReply = async (e) => {
    e.preventDefault()
    if (!replyText.trim() || !modal.ticket) return
    setSending(true)
    try {
      const updated = await adminReplyTicket(modal.ticket.id, {
        message: replyText.trim(),
        is_internal: isInternal,
      })
      setModal({ open: true, loading: false, ticket: updated })
      setReplyText('')
      toast.success(isInternal ? 'Internal note saved' : 'Reply sent & customer notified')
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Customer Care Desk</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Support Tickets ({tickets.length})
          </h1>
          <p className="mt-1 text-sm text-muted">
            Respond to customer tickets with email notifications, log internal team notes, and
            resolve inquiries.
          </p>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : tickets.length === 0 ? (
          <Card className="p-10 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No support tickets match these filters
            </p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Ticket #</th>
                    <th className="px-4 py-3">Subject &amp; Customer</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-primary">
                        {t.ticket_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{t.subject}</p>
                        <p className="text-xs text-muted">
                          {t.customer_name} · {t.messages_count} messages
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs uppercase">{t.priority}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => openTicket(t.id)}>
                          <MessageSquare className="h-3.5 w-3.5" /> Reply
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, loading: false, ticket: null })}
        title={
          modal.ticket ? `${modal.ticket.ticket_number} – ${modal.ticket.subject}` : 'Support Ticket'
        }
        maxWidth="max-w-2xl"
      >
        {modal.loading || !modal.ticket ? (
          <p className="text-sm text-muted">Loading ticket thread…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <StatusBadge status={modal.ticket.status} />
                <span className="text-muted">Customer: {modal.ticket.customer_name}</span>
              </div>
              <select
                aria-label="Update ticket status"
                value={modal.ticket.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="rounded-xl border border-slate-200 bg-surface px-3 py-1.5 text-xs font-semibold"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-2xl bg-surface p-4">
              {modal.ticket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3 text-xs ${
                    m.is_internal
                      ? 'border border-amber-300 bg-amber-50'
                      : m.sender_role === 'customer'
                        ? 'border border-slate-200 bg-white'
                        : 'border border-secondary/35 bg-secondary-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      {m.is_internal && <Lock className="h-3 w-3 text-amber-700" />}
                      {m.sender_name} {m.is_internal ? '(Internal Note)' : ''}
                    </span>
                    <span className="text-[10px] text-muted">
                      {new Date(m.created_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-ink">{m.message}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleReply} className="space-y-3">
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  isInternal
                    ? 'Add a private note visible only to admins…'
                    : 'Write a reply to the customer (sends notification & email)…'
                }
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                  />
                  Internal staff note (hidden from customer)
                </label>
                <Button type="submit" variant="primary" size="sm" disabled={sending}>
                  <Send className="h-3.5 w-3.5" /> {isInternal ? 'Save Note' : 'Send Reply'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
