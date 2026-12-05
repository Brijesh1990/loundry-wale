import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Trash2, Save, Power, Mail } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminCreateBanner,
  adminCreateFaq,
  adminCreateServiceArea,
  adminDeleteBanner,
  adminDeleteFaq,
  adminDeleteServiceArea,
  adminListBanners,
  adminListContactMessages,
  adminListFaqs,
  adminListNewsletterSubscribers,
  adminListServiceAreas,
  adminListSettings,
  adminUpdateBanner,
  adminUpdateContactStatus,
  adminUpdateFaq,
  adminUpdateServiceArea,
  adminUpsertSetting,
} from '../../services/engagementService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

const TABS = [
  { key: 'settings', label: 'Business Settings' },
  { key: 'pincodes', label: 'Serviceable Pincodes' },
  { key: 'banners', label: 'Promotional Banners' },
  { key: 'faqs', label: 'FAQs' },
  { key: 'contacts', label: 'Contact & Newsletter' },
]

export default function AdminSettingsPage() {
  useDocumentTitle('Settings & CMS')
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS.some((t) => t.key === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'settings'

  const [settings, setSettings] = useState([])
  const [draftValues, setDraftValues] = useState({})
  const [areas, setAreas] = useState([])
  const [banners, setBanners] = useState([])
  const [faqs, setFaqs] = useState([])
  const [contacts, setContacts] = useState([])
  const [subscribers, setSubscribers] = useState([])
  const [loading, setLoading] = useState(true)

  // Quick-add forms
  const [newArea, setNewArea] = useState({ pincode: '', area_name: '', city: '', state: 'Karnataka' })
  const [newBanner, setNewBanner] = useState({ title: '', subtitle: '', cta_text: 'Book Now', cta_link: '/book' })
  const [newFaq, setNewFaq] = useState({ question: '', answer: '', category: 'General' })

  const loadAll = useCallback(async () => {
    try {
      const [st, ar, bn, fq, ct, sb] = await Promise.all([
        adminListSettings(),
        adminListServiceAreas(),
        adminListBanners(),
        adminListFaqs(),
        adminListContactMessages(),
        adminListNewsletterSubscribers(),
      ])
      setSettings(st)
      setAreas(ar)
      setBanners(bn)
      setFaqs(fq)
      setContacts(ct)
      setSubscribers(sb)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load settings & CMS'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      adminListSettings(),
      adminListServiceAreas(),
      adminListBanners(),
      adminListFaqs(),
      adminListContactMessages(),
      adminListNewsletterSubscribers(),
    ])
      .then(([st, ar, bn, fq, ct, sb]) => {
        if (!active) return
        setSettings(st)
        setAreas(ar)
        setBanners(bn)
        setFaqs(fq)
        setContacts(ct)
        setSubscribers(sb)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load settings & CMS'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const saveSetting = async (row) => {
    const raw = draftValues[row.key]
    if (raw === undefined) return
    let parsed = raw
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = raw
    }
    try {
      await adminUpsertSetting(row.key, { value: parsed, is_public: row.is_public })
      toast.success(`Saved ${row.key}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddArea = async (e) => {
    e.preventDefault()
    try {
      await adminCreateServiceArea(newArea)
      toast.success(`Added serviceable pincode ${newArea.pincode}`)
      setNewArea({ pincode: '', area_name: '', city: '', state: 'Karnataka' })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddBanner = async (e) => {
    e.preventDefault()
    try {
      await adminCreateBanner({ ...newBanner, is_active: true })
      toast.success('Promotional banner added')
      setNewBanner({ title: '', subtitle: '', cta_text: 'Book Now', cta_link: '/book' })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddFaq = async (e) => {
    e.preventDefault()
    try {
      await adminCreateFaq({ ...newFaq, sort_order: faqs.length + 1, is_active: true })
      toast.success('FAQ published')
      setNewFaq({ question: '', answer: '', category: 'General' })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Business Settings &amp; CMS</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Platform Configuration
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage live pricing thresholds, serviceable Indian pincodes, promotional banners, FAQs,
            and website inquiries.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSearchParams({ tab: t.key }, { replace: true })}
              className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer sm:text-sm ${
                activeTab === t.key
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
        ) : activeTab === 'settings' ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Key</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {settings.map((row) => {
                    const serialized =
                      typeof row.value === 'object' ? JSON.stringify(row.value) : String(row.value)
                    const currentVal = draftValues[row.key] ?? serialized
                    return (
                      <tr key={row.key}>
                        <td className="px-4 py-2.5 font-mono text-xs font-bold text-primary">
                          {row.key}
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="text"
                            aria-label={`Value for ${row.key}`}
                            value={currentVal}
                            onChange={(e) =>
                              setDraftValues((prev) => ({ ...prev, [row.key]: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-1.5 font-mono text-xs"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge tone={row.is_public ? 'secondary' : 'neutral'}>
                            {row.is_public ? 'Public' : 'Admin'}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button variant="outline" size="sm" onClick={() => saveSetting(row)}>
                            <Save className="h-3.5 w-3.5" /> Save
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : activeTab === 'pincodes' ? (
          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">
                Add Serviceable Pincode
              </h2>
              <form onSubmit={handleAddArea} className="mt-3 grid gap-3 sm:grid-cols-5">
                <input
                  type="text"
                  maxLength={6}
                  required
                  placeholder="6-digit Pincode"
                  value={newArea.pincode}
                  onChange={(e) => setNewArea((a) => ({ ...a, pincode: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Area / Locality"
                  value={newArea.area_name}
                  onChange={(e) => setNewArea((a) => ({ ...a, area_name: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={newArea.city}
                  onChange={(e) => setNewArea((a) => ({ ...a, city: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={newArea.state}
                  onChange={(e) => setNewArea((a) => ({ ...a, state: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <Button type="submit" variant="primary" size="sm">
                  <Plus className="h-4 w-4" /> Add Pincode
                </Button>
              </form>
            </Card>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                      <th className="px-4 py-3">Pincode</th>
                      <th className="px-4 py-3">Locality &amp; City</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {areas.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-2.5 font-mono font-bold text-primary">{a.pincode}</td>
                        <td className="px-4 py-2.5 text-xs">
                          {a.area_name}, {a.city}, {a.state}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge tone={a.is_active ? 'secondary' : 'neutral'}>
                            {a.is_active ? 'Active' : 'Paused'}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                await adminUpdateServiceArea(a.id, { is_active: !a.is_active })
                                await loadAll()
                              }}
                            >
                              <Power className="h-3.5 w-3.5" />
                            </Button>
                            <button
                              type="button"
                              aria-label={`Delete ${a.pincode}`}
                              onClick={async () => {
                                await adminDeleteServiceArea(a.id)
                                toast.success(`Removed ${a.pincode}`)
                                await loadAll()
                              }}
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
          </div>
        ) : activeTab === 'banners' ? (
          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">
                Add Promotional Banner
              </h2>
              <form onSubmit={handleAddBanner} className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Banner Headline"
                  value={newBanner.title}
                  onChange={(e) => setNewBanner((b) => ({ ...b, title: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Subtitle / Offer text"
                  value={newBanner.subtitle}
                  onChange={(e) => setNewBanner((b) => ({ ...b, subtitle: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="CTA Label (e.g., Book Now)"
                  value={newBanner.cta_text}
                  onChange={(e) => setNewBanner((b) => ({ ...b, cta_text: e.target.value }))}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="CTA Link (e.g., /offers)"
                    value={newBanner.cta_link}
                    onChange={(e) => setNewBanner((b) => ({ ...b, cta_link: e.target.value }))}
                    className="flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                  />
                  <Button type="submit" variant="primary" size="sm">
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
              </form>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              {banners.map((b) => (
                <Card key={b.id} className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <Badge tone={b.is_active ? 'secondary' : 'neutral'}>
                      {b.is_active ? 'Active' : 'Hidden'}
                    </Badge>
                    <p className="mt-2 font-display text-base font-bold text-primary">{b.title}</p>
                    {b.subtitle && <p className="mt-1 text-xs text-muted">{b.subtitle}</p>}
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await adminUpdateBanner(b.id, { is_active: !b.is_active })
                        await loadAll()
                      }}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <button
                      type="button"
                      aria-label={`Delete banner ${b.title}`}
                      onClick={async () => {
                        await adminDeleteBanner(b.id)
                        await loadAll()
                      }}
                      className="rounded-xl border border-slate-200 p-2 text-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : activeTab === 'faqs' ? (
          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">Add New FAQ</h2>
              <form onSubmit={handleAddFaq} className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Question"
                    value={newFaq.question}
                    onChange={(e) => setNewFaq((f) => ({ ...f, question: e.target.value }))}
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Category"
                    value={newFaq.category}
                    onChange={(e) => setNewFaq((f) => ({ ...f, category: e.target.value }))}
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Answer"
                  value={newFaq.answer}
                  onChange={(e) => setNewFaq((f) => ({ ...f, answer: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
                <Button type="submit" variant="primary" size="sm">
                  <Plus className="h-4 w-4" /> Publish FAQ
                </Button>
              </form>
            </Card>

            <div className="space-y-3">
              {faqs.map((f) => (
                <Card key={f.id} className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <Badge tone="primary">{f.category}</Badge>
                    <p className="mt-1.5 font-semibold text-primary">{f.question}</p>
                    <p className="mt-1 text-xs text-muted">{f.answer}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await adminUpdateFaq(f.id, { is_active: !f.is_active })
                        await loadAll()
                      }}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <button
                      type="button"
                      aria-label={`Delete FAQ ${f.id}`}
                      onClick={async () => {
                        await adminDeleteFaq(f.id)
                        await loadAll()
                      }}
                      className="rounded-xl border border-slate-200 p-2 text-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-primary">
                Contact Form Inquiries ({contacts.length})
              </h2>
              {contacts.length === 0 ? (
                <p className="mt-3 text-xs text-muted">No contact inquiries received yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-primary">{c.subject}</span>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="text-xs text-muted">
                          {c.name} ({c.email} · {c.phone})
                        </p>
                        <p className="mt-1 text-xs text-ink">{c.message}</p>
                      </div>
                      <select
                        aria-label={`Status for inquiry ${c.id}`}
                        value={c.status}
                        onChange={async (e) => {
                          await adminUpdateContactStatus(c.id, e.target.value)
                          toast.success('Inquiry status updated')
                          await loadAll()
                        }}
                        className="rounded-xl border border-slate-200 bg-surface px-3 py-1.5 text-xs"
                      >
                        <option value="new">New</option>
                        <option value="read">Read</option>
                        <option value="replied">Replied</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <Mail className="h-4 w-4 text-secondary" /> Newsletter Subscribers ({subscribers.length})
              </div>
              {subscribers.length === 0 ? (
                <p className="mt-3 text-xs text-muted">No subscribers yet.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {subscribers.map((s) => (
                    <Badge key={s.id} tone="primary">
                      {s.email}
                    </Badge>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
