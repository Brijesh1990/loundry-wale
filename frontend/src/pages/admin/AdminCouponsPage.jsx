import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Power, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminCreateCoupon,
  adminDeleteCoupon,
  adminListCoupons,
  adminUpdateCoupon,
} from '../../services/paymentService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

function toDateInput(iso) {
  return iso ? String(iso).slice(0, 10) : ''
}

export default function AdminCouponsPage() {
  useDocumentTitle('Manage Coupons')
  const [coupons, setCoupons] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, editing: null })

  const form = useForm()

  const reload = useCallback(async () => {
    try {
      setCoupons(await adminListCoupons())
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load coupons'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    adminListCoupons()
      .then((list) => {
        if (active) setCoupons(list)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const openCreate = () => {
    const today = new Date().toISOString().slice(0, 10)
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    form.reset({
      code: '',
      description: '',
      discount_type: 'percent',
      discount_value: '15',
      max_discount: '200',
      min_order_amount: '299',
      valid_from: today,
      valid_until: nextMonth,
      usage_limit: '500',
      per_user_limit: '1',
      is_active: true,
    })
    setModal({ open: true, editing: null })
  }

  const openEdit = (c) => {
    form.reset({
      code: c.code,
      description: c.description || '',
      discount_type: c.discount_type,
      discount_value: c.discount_value,
      max_discount: c.max_discount || '',
      min_order_amount: c.min_order_amount,
      valid_from: toDateInput(c.valid_from),
      valid_until: toDateInput(c.valid_until),
      usage_limit: c.usage_limit || '',
      per_user_limit: c.per_user_limit,
      is_active: c.is_active,
    })
    setModal({ open: true, editing: c })
  }

  const onSubmit = async (values) => {
    const payload = {
      description: values.description?.trim() || null,
      discount_type: values.discount_type,
      discount_value: Number(values.discount_value).toFixed(2),
      max_discount: values.max_discount ? Number(values.max_discount).toFixed(2) : null,
      min_order_amount: Number(values.min_order_amount || 0).toFixed(2),
      valid_from: `${values.valid_from}T00:00:00`,
      valid_until: `${values.valid_until}T23:59:59`,
      usage_limit: values.usage_limit ? Number(values.usage_limit) : null,
      per_user_limit: Number(values.per_user_limit || 1),
      is_active: Boolean(values.is_active),
    }
    try {
      if (modal.editing) {
        await adminUpdateCoupon(modal.editing.id, payload)
        toast.success(`Coupon ${modal.editing.code} updated`)
      } else {
        await adminCreateCoupon({ ...payload, code: values.code.trim().toUpperCase() })
        toast.success(`Coupon ${values.code.trim().toUpperCase()} created`)
      }
      setModal({ open: false, editing: null })
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const toggleCoupon = async (c) => {
    try {
      await adminUpdateCoupon(c.id, { is_active: !c.is_active })
      toast.success(c.is_active ? `Disabled ${c.code}` : `Enabled ${c.code}`)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const removeCoupon = async (c) => {
    try {
      await adminDeleteCoupon(c.id)
      toast.success(`Deleted ${c.code}`)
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
            <Badge tone="accent">Promotions</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Coupon Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Configure percentage or flat ₹ coupons, expiry dates, minimum orders, and usage caps.
            </p>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create Coupon
          </Button>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {coupons.map((c) => (
              <Card key={c.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-base font-extrabold text-primary">{c.code}</span>
                    <div className="flex items-center gap-2">
                      <Badge tone={c.is_active ? 'secondary' : 'neutral'}>
                        {c.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                      <Badge tone="accent">
                        {c.discount_type === 'percent'
                          ? `${Number(c.discount_value)}% OFF`
                          : `${formatINR(c.discount_value)} OFF`}
                      </Badge>
                    </div>
                  </div>
                  {c.description && <p className="mt-2 text-xs text-muted">{c.description}</p>}
                  <p className="mt-3 text-xs text-muted">
                    Min. order: <strong className="text-ink">{formatINR(c.min_order_amount)}</strong>
                    {c.max_discount ? ` · Max cap: ${formatINR(c.max_discount)}` : ''} · Used:{' '}
                    <strong className="text-primary">
                      {c.used_count}
                      {c.usage_limit ? ` / ${c.usage_limit}` : ''}
                    </strong>
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Valid: {toDateInput(c.valid_from)} → {toDateInput(c.valid_until)} (max{' '}
                    {c.per_user_limit}/customer)
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => toggleCoupon(c)}>
                    <Power className="h-3.5 w-3.5" /> {c.is_active ? 'Disable' : 'Enable'}
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.code}`}
                    onClick={() => removeCoupon(c)}
                    className="rounded-xl border border-slate-200 p-2 text-muted hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, editing: null })}
        title={modal.editing ? `Edit ${modal.editing.code}` : 'Create Promotional Coupon'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cpn-code" className="block text-xs font-semibold text-primary">
                Coupon Code
              </label>
              <input
                id="cpn-code"
                type="text"
                disabled={Boolean(modal.editing)}
                placeholder="FESTIVE25"
                {...form.register('code', { required: 'Code is required' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm uppercase disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="cpn-type" className="block text-xs font-semibold text-primary">
                Discount Type
              </label>
              <select
                id="cpn-type"
                {...form.register('discount_type')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="cpn-desc" className="block text-xs font-semibold text-primary">
              Description
            </label>
            <input
              id="cpn-desc"
              type="text"
              placeholder="25% off festive dry cleaning"
              {...form.register('description')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="cpn-val" className="block text-xs font-semibold text-primary">
                Value (% or ₹)
              </label>
              <input
                id="cpn-val"
                type="number"
                step="0.01"
                min="1"
                {...form.register('discount_value', { required: true })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cpn-cap" className="block text-xs font-semibold text-primary">
                Max Discount (₹)
              </label>
              <input
                id="cpn-cap"
                type="number"
                step="0.01"
                min="1"
                {...form.register('max_discount')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cpn-min" className="block text-xs font-semibold text-primary">
                Min. Order (₹)
              </label>
              <input
                id="cpn-min"
                type="number"
                step="0.01"
                min="0"
                {...form.register('min_order_amount')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Valid From</label>
              <input
                type="date"
                {...form.register('valid_from', { required: true })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Valid Until</label>
              <input
                type="date"
                {...form.register('valid_until', { required: true })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Global Usage Limit</label>
              <input
                type="number"
                min="1"
                {...form.register('usage_limit')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Per-Customer Limit</label>
              <input
                type="number"
                min="1"
                {...form.register('per_user_limit')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <input type="checkbox" {...form.register('is_active')} /> Active immediately
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModal({ open: false, editing: null })}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
