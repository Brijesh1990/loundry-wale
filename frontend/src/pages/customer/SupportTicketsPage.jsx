import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { LifeBuoy, Plus, MessageSquare, Send, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  createTicket,
  getTicketDetail,
  listMyTickets,
  replyTicket,
} from '../../services/engagementService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function SupportTicketsPage() {
  useDocumentTitle('Customer Support')
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [threadModal, setThreadModal] = useState({ open: false, loading: false, ticket: null })
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)

  const form = useForm({
    defaultValues: { subject: '', category: 'order', priority: 'medium', message: '' },
  })

  const reload = useCallback(async () => {
    try {
      setTickets(await listMyTickets())
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load support tickets'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    listMyTickets()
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

  const onCreateSubmit = async (values) => {
    try {
      const created = await createTicket({
        subject: values.subject.trim(),
        category: values.category,
        priority: values.priority,
        message: values.message.trim(),
      })
      toast.success(`Support ticket ${created.ticket_number} created`)
      form.reset()
      setCreateOpen(false)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const openThread = async (ticketId) => {
    setThreadModal({ open: true, loading: true, ticket: null })
    try {
      const detail = await getTicketDetail(ticketId)
      setThreadModal({ open: true, loading: false, ticket: detail })
    } catch (err) {
      toast.error(getErrorMessage(err))
      setThreadModal({ open: false, loading: false, ticket: null })
    }
  }

  const sendReply = async (e) => {
    e.preventDefault()
    if (!replyText.trim() || !threadModal.ticket) return
    setSendingReply(true)
    try {
      const updated = await replyTicket(threadModal.ticket.id, {
        message: replyText.trim(),
        is_internal: false,
      })
      setThreadModal({ open: true, loading: false, ticket: updated })
      setReplyText('')
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSendingReply(false)
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Help &amp; Care</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              My Support Tickets
            </h1>
            <p className="mt-1 text-sm text-muted">
              Raise an issue about a pickup, garment care, or payment and track live replies from
              our team.
            </p>
          </div>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Support Ticket
          </Button>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : tickets.length === 0 ? (
          <Card className="p-10 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-lg font-bold text-primary">No support tickets yet</p>
            <p className="mt-1 text-sm text-muted">
              Need help with an order or fabric care request? Open a ticket anytime.
            </p>
            <Button variant="secondary" className="mt-4" onClick={() => setCreateOpen(true)}>
              Open a Ticket
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <Card
                key={t.id}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      {t.ticket_number}
                    </span>
                    <StatusBadge status={t.status} />
                    <Badge tone="neutral" className="uppercase">
                      {t.category} · {t.priority}
                    </Badge>
                  </div>
                  <p className="font-display text-base font-bold text-ink">{t.subject}</p>
                  <p className="text-xs text-muted">
                    {t.messages_count} messages · Updated{' '}
                    {new Date(t.updated_at).toLocaleString('en-IN')}
                  </p>
                </div>

                <Button variant="outline" size="sm" onClick={() => openThread(t.id)}>
                  <MessageSquare className="h-4 w-4" /> View Conversation
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Ticket Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Open a Support Ticket">
        <form onSubmit={form.handleSubmit(onCreateSubmit)} className="space-y-4">
          <div>
            <label htmlFor="tkt-subject" className="block text-xs font-semibold text-primary">
              Subject
            </label>
            <input
              id="tkt-subject"
              type="text"
              placeholder="e.g., Request delicate cycle for linen shirt"
              {...form.register('subject', { required: 'Subject is required', minLength: 4 })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tkt-cat" className="block text-xs font-semibold text-primary">
                Category
              </label>
              <select
                id="tkt-cat"
                {...form.register('category')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="order">Order &amp; Pickup</option>
                <option value="payment">Payment &amp; Refund</option>
                <option value="damage">Garment Care / Quality</option>
                <option value="general">General Inquiry</option>
              </select>
            </div>
            <div>
              <label htmlFor="tkt-pri" className="block text-xs font-semibold text-primary">
                Priority
              </label>
              <select
                id="tkt-pri"
                {...form.register('priority')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="tkt-msg" className="block text-xs font-semibold text-primary">
              Details
            </label>
            <textarea
              id="tkt-msg"
              rows={4}
              placeholder="Describe how our team can help…"
              {...form.register('message', { required: 'Please enter a message', minLength: 5 })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Ticket
            </Button>
          </div>
        </form>
      </Modal>

      {/* Ticket Conversation Modal */}
      <Modal
        open={threadModal.open}
        onClose={() => setThreadModal({ open: false, loading: false, ticket: null })}
        title={
          threadModal.ticket
            ? `${threadModal.ticket.ticket_number} – ${threadModal.ticket.subject}`
            : 'Support Conversation'
        }
        maxWidth="max-w-2xl"
      >
        {threadModal.loading || !threadModal.ticket ? (
          <p className="text-sm text-muted">Loading conversation…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={threadModal.ticket.status} />
              <Badge tone="neutral" className="uppercase">
                {threadModal.ticket.category} · {threadModal.ticket.priority}
              </Badge>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-2xl bg-surface p-4">
              {threadModal.ticket.messages.map((m) => {
                const isSupport = m.sender_role === 'admin' || m.sender_role === 'super_admin'
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs ${
                      isSupport
                        ? 'border border-secondary/30 bg-secondary-50/70'
                        : 'border border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-primary">
                        {m.sender_name} {isSupport ? '(Loundry Wale Care)' : '(You)'}
                      </span>
                      <span className="text-[10px] text-muted">
                        {new Date(m.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-ink">{m.message}</p>
                  </div>
                )
              })}
            </div>

            <form onSubmit={sendReply} className="flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a follow-up message…"
                className="flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
              <Button type="submit" variant="primary" size="sm" disabled={sendingReply}>
                <Send className="h-4 w-4" /> Send
              </Button>
            </form>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
