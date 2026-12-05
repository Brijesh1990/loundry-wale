import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, Pencil, Power, Loader2, UserCog, Search } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import {
  adminCreateStaff,
  adminListStaff,
  adminUpdateStaff,
  adminUpdateStaffStatus,
} from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import { validateIndianPhone, validateStrongPassword } from '../../utils/validators'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminStaffPage() {
  useDocumentTitle('Manage Staff')
  const { role: myRole } = useAuth()
  const [roleFilter, setRoleFilter] = useState('')
  const [q, setQ] = useState('')
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [createModal, setCreateModal] = useState(false)
  const [editModal, setEditModal] = useState({ open: false, member: null })

  const createForm = useForm()
  const editForm = useForm()

  const reload = useCallback(async () => {
    try {
      setStaff(
        await adminListStaff({
          role: roleFilter || undefined,
          q: q.trim() || undefined,
        }),
      )
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load staff directory'))
    } finally {
      setLoading(false)
    }
  }, [roleFilter, q])

  useEffect(() => {
    let active = true
    adminListStaff({ role: roleFilter || undefined, q: q.trim() || undefined })
      .then((res) => {
        if (active) setStaff(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load staff directory'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [roleFilter, q])

  const openCreate = () => {
    createForm.reset({
      full_name: '',
      email: '',
      phone: '',
      password: '',
      role_code: 'delivery_staff',
      vehicle_number: '',
      service_pincodes: '',
    })
    setCreateModal(true)
  }

  const openEdit = (member) => {
    editForm.reset({
      full_name: member.full_name,
      phone: member.phone,
      vehicle_number: member.vehicle_number || '',
      service_pincodes: (member.service_pincodes || []).join(', '),
      is_available: member.is_available,
    })
    setEditModal({ open: true, member })
  }

  const submitCreate = async (values) => {
    const pincodes = (values.service_pincodes || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      await adminCreateStaff({
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
        role_code: values.role_code,
        vehicle_number: values.vehicle_number?.trim() || null,
        service_pincodes: pincodes,
      })
      toast.success('Staff member account created')
      setCreateModal(false)
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const submitEdit = async (values) => {
    const pincodes = (values.service_pincodes || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      await adminUpdateStaff(editModal.member.id, {
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        vehicle_number: values.vehicle_number?.trim() || '',
        service_pincodes: pincodes,
        is_available: Boolean(values.is_available),
      })
      toast.success('Staff profile updated')
      setEditModal({ open: false, member: null })
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const toggleStatus = async (member) => {
    try {
      await adminUpdateStaffStatus(member.id, !member.is_active)
      toast.success(member.is_active ? `Deactivated ${member.full_name}` : `Activated ${member.full_name}`)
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
            <Badge tone="accent">Team &amp; Fleet</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Staff Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Onboard delivery partners &amp; laundry operators, manage vehicle info, coverage
              pincodes, and shift availability.
            </p>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Staff Member
          </Button>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, email, or mobile…"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            >
              <option value="">All Staff Roles</option>
              <option value="delivery_staff">Delivery Staff</option>
              <option value="laundry_operator">Laundry Operator</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : staff.length === 0 ? (
          <Card className="p-10 text-center">
            <UserCog className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No staff accounts found
            </p>
            <p className="mt-1 text-xs text-muted">
              Add delivery partners or laundry facility operators to start assigning orders.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {staff.map((m) => (
              <Card key={m.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-primary">{m.full_name}</p>
                      <p className="text-xs text-muted">
                        {m.email} · {m.phone}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="primary">{m.role_name}</Badge>
                      <Badge tone={m.is_active ? 'secondary' : 'neutral'}>
                        {m.is_active ? (m.is_available ? 'Available' : 'Off-duty') : 'Disabled'}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-surface p-3 text-xs">
                    <div>
                      <span className="text-muted">Emp Code: </span>
                      <strong className="font-mono text-primary">{m.employee_code || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-muted">Vehicle: </span>
                      <strong className="text-ink">{m.vehicle_number || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-muted">Active Tasks: </span>
                      <strong className="text-secondary-600">{m.active_assignments}</strong>
                    </div>
                    <div>
                      <span className="text-muted">Completed: </span>
                      <strong className="text-emerald-700">{m.completed_assignments}</strong>
                    </div>
                  </div>

                  {m.service_pincodes?.length > 0 && (
                    <p className="mt-2 text-[11px] text-muted">
                      Coverage pincodes: <strong>{m.service_pincodes.join(', ')}</strong>
                    </p>
                  )}
                </div>

                <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(m)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => toggleStatus(m)}>
                    <Power className="h-3.5 w-3.5" /> {m.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Staff Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Add Staff Member">
        <form onSubmit={createForm.handleSubmit(submitCreate)} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="stf-name" className="block text-xs font-semibold text-primary">
                Full Name
              </label>
              <input
                id="stf-name"
                type="text"
                {...createForm.register('full_name', { required: 'Name is required', minLength: 2 })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="stf-role" className="block text-xs font-semibold text-primary">
                Role
              </label>
              <select
                id="stf-role"
                {...createForm.register('role_code')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="delivery_staff">Delivery Staff</option>
                <option value="laundry_operator">Laundry Operator</option>
                {myRole === 'super_admin' && <option value="admin">Admin</option>}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="stf-email" className="block text-xs font-semibold text-primary">
                Email Address
              </label>
              <input
                id="stf-email"
                type="email"
                {...createForm.register('email', { required: 'Email is required' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="stf-phone" className="block text-xs font-semibold text-primary">
                Indian Mobile
              </label>
              <input
                id="stf-phone"
                type="tel"
                placeholder="9845012345"
                {...createForm.register('phone', { validate: validateIndianPhone })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
              {createForm.formState.errors.phone && (
                <p className="mt-1 text-xs text-rose-600">
                  {createForm.formState.errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="stf-pass" className="block text-xs font-semibold text-primary">
              Temporary Strong Password
            </label>
            <input
              id="stf-pass"
              type="password"
              {...createForm.register('password', { validate: validateStrongPassword })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
            {createForm.formState.errors.password && (
              <p className="mt-1 text-xs text-rose-600">
                {createForm.formState.errors.password.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="stf-veh" className="block text-xs font-semibold text-primary">
                Vehicle Number (Optional)
              </label>
              <input
                id="stf-veh"
                type="text"
                placeholder="KA01AB1234"
                {...createForm.register('vehicle_number')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label htmlFor="stf-pins" className="block text-xs font-semibold text-primary">
                Service Pincodes (Comma-separated)
              </label>
              <input
                id="stf-pins"
                type="text"
                placeholder="560102, 560034"
                {...createForm.register('service_pincodes')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createForm.formState.isSubmitting}>
              {createForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={editModal.open}
        onClose={() => setEditModal({ open: false, member: null })}
        title={`Edit ${editModal.member?.full_name || 'Staff'}`}
      >
        <form onSubmit={editForm.handleSubmit(submitEdit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Full Name</label>
              <input
                type="text"
                {...editForm.register('full_name', { required: true })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Mobile</label>
              <input
                type="tel"
                {...editForm.register('phone', { validate: validateIndianPhone })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Vehicle Number</label>
              <input
                type="text"
                {...editForm.register('vehicle_number')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Service Pincodes</label>
              <input
                type="text"
                {...editForm.register('service_pincodes')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <input type="checkbox" {...editForm.register('is_available')} /> Available for dispatch
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditModal({ open: false, member: null })}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={editForm.formState.isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
