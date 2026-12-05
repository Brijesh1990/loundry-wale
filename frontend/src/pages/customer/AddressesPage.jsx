import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { MapPin, Plus, Trash2, Star, Loader2 } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
} from '../../services/bookingService'
import { getErrorMessage } from '../../services/api'
import { INDIAN_STATES, validateIndianPhone, validatePincode } from '../../utils/validators'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import PageTransition from '../../components/ui/PageTransition'

export default function AddressesPage() {
  useDocumentTitle('Saved Addresses')
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)

  const form = useForm({
    defaultValues: {
      label: 'home',
      contact_name: '',
      contact_phone: '',
      line1: '',
      line2: '',
      landmark: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '',
      is_default: false,
    },
  })

  const refresh = async () => {
    const rows = await listAddresses()
    setAddresses(rows)
  }

  useEffect(() => {
    let active = true
    listAddresses()
      .then((rows) => {
        if (active) setAddresses(rows)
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

  const onSubmit = async (values) => {
    try {
      await createAddress(values)
      toast.success('Address added')
      setModalOpen(false)
      form.reset()
      await refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDefault = async (id) => {
    try {
      await setDefaultAddress(id)
      toast.success('Default pickup address updated')
      await refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteAddress(id)
      toast.success('Address removed')
      await refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="secondary">Doorstep Pickup</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              My Saved Addresses
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage your home and work Indian addresses for faster laundry pickups.
            </p>
          </div>
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add New Address
          </Button>
        </div>

        {loading ? (
          <p className="text-sm text-muted">Loading addresses…</p>
        ) : addresses.length === 0 ? (
          <Card className="p-10 text-center">
            <MapPin className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-lg font-bold text-primary">No saved addresses yet</p>
            <Button variant="primary" className="mt-4" onClick={() => setModalOpen(true)}>
              Add Your First Address
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <Card key={addr.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="primary" className="uppercase">
                      {addr.label}
                    </Badge>
                    {addr.is_default && <Badge tone="accent">Default</Badge>}
                    <Badge tone={addr.is_serviceable ? 'secondary' : 'neutral'}>
                      {addr.is_serviceable ? 'Serviceable' : 'Outside Coverage'}
                    </Badge>
                  </div>
                  <p className="mt-3 font-semibold text-primary">{addr.contact_name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} –{' '}
                    <strong>{addr.pincode}</strong>
                  </p>
                  <p className="mt-1 text-xs text-muted">{addr.contact_phone}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  {!addr.is_default ? (
                    <button
                      type="button"
                      onClick={() => handleDefault(addr.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-600 hover:text-primary cursor-pointer"
                    >
                      <Star className="h-3.5 w-3.5" /> Make Default
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-muted">Primary pickup location</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    aria-label={`Delete ${addr.label} address`}
                    className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Pickup Address">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Label</label>
              <select
                {...form.register('label')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="home">Home</option>
                <option value="work">Work</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Contact Name</label>
              <input
                type="text"
                {...form.register('contact_name', { required: 'Contact name is required' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary">Indian Mobile Number</label>
            <input
              type="tel"
              placeholder="+91 9845012345"
              {...form.register('contact_phone', { validate: validateIndianPhone })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
            {form.formState.errors.contact_phone && (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.contact_phone.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary">Flat / House / Building</label>
            <input
              type="text"
              {...form.register('line1', { required: 'Address line 1 is required', minLength: 4 })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary">Area / Street</label>
            <input
              type="text"
              {...form.register('line2')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-primary">City</label>
              <input
                type="text"
                {...form.register('city', { required: 'Required' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">State</label>
              <select
                {...form.register('state')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Pincode</label>
              <input
                type="text"
                maxLength={6}
                placeholder="560102"
                {...form.register('pincode', { validate: validatePincode })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
              {form.formState.errors.pincode && (
                <p className="mt-1 text-xs text-rose-600">{form.formState.errors.pincode.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Address
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
