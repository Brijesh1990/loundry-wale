import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Layers,
  Tag,
  Power,
  Loader2,
  ChevronDown,
  ChevronUp,
  Zap,
} from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import {
  adminCreateCategory,
  adminCreateService,
  adminCreateServicePrice,
  adminDeleteCategory,
  adminDeleteService,
  adminDeleteServicePrice,
  adminListCategories,
  adminListServices,
  adminUpdateCategory,
  adminUpdateService,
  adminUpdateServicePrice,
  adminUploadServiceImage,
} from '../../services/catalogService'
import { getErrorMessage } from '../../services/api'
import { resolveServiceImage } from '../../utils/publicCatalogFallback'
import { formatINR } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

export default function AdminServicesPage() {
  useDocumentTitle('Manage Services & Pricing')
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeTab =
    tabParam === 'categories' || tabParam === 'pricing' ? tabParam : 'services'
  const setActiveTab = (nextTab) => setSearchParams({ tab: nextTab })
  const [categories, setCategories] = useState([])
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedServiceId, setExpandedServiceId] = useState(null)

  // Modals
  const [serviceModal, setServiceModal] = useState({ open: false, editing: null })
  const [categoryModal, setCategoryModal] = useState({ open: false, editing: null })
  const [priceModal, setPriceModal] = useState({ open: false, service: null, editing: null })

  const loadAll = useCallback(async () => {
    try {
      const [cats, svcs] = await Promise.all([adminListCategories(), adminListServices()])
      setCategories(cats)
      setServices(svcs)
      setExpandedServiceId((prev) => prev ?? svcs[0]?.id ?? null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load services catalog'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([adminListCategories(), adminListServices()])
      .then(([cats, svcs]) => {
        if (!active) return
        setCategories(cats)
        setServices(svcs)
        setExpandedServiceId((prev) => prev ?? svcs[0]?.id ?? null)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Failed to load services catalog'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // --- Forms ---
  const serviceForm = useForm()
  const categoryForm = useForm()
  const priceForm = useForm()

  const openCreateService = () => {
    serviceForm.reset({
      category_id: categories[0]?.id || '',
      name: '',
      short_description: '',
      description: '',
      pricing_unit: 'per_piece',
      min_order_amount: '199.00',
      turnaround_hours_standard: 48,
      turnaround_hours_express: 24,
      is_express_available: true,
      is_active: true,
      is_featured: false,
      sort_order: services.length + 1,
    })
    setServiceModal({ open: true, editing: null })
  }

  const openEditService = (svc) => {
    serviceForm.reset({
      category_id: svc.category_id,
      name: svc.name,
      short_description: svc.short_description,
      description: svc.description || '',
      pricing_unit: svc.pricing_unit,
      min_order_amount: svc.min_order_amount,
      turnaround_hours_standard: svc.turnaround_hours_standard,
      turnaround_hours_express: svc.turnaround_hours_express || '',
      is_express_available: svc.is_express_available,
      is_active: svc.is_active,
      is_featured: svc.is_featured,
      sort_order: svc.sort_order,
    })
    setServiceModal({ open: true, editing: svc })
  }

  const submitService = async (values) => {
    const payload = {
      category_id: Number(values.category_id),
      name: values.name.trim(),
      short_description: values.short_description.trim(),
      description: values.description?.trim() || null,
      pricing_unit: values.pricing_unit,
      min_order_amount: Number(values.min_order_amount || 0).toFixed(2),
      turnaround_hours_standard: Number(values.turnaround_hours_standard),
      turnaround_hours_express: values.is_express_available
        ? Number(values.turnaround_hours_express)
        : null,
      is_express_available: Boolean(values.is_express_available),
      is_active: Boolean(values.is_active),
      is_featured: Boolean(values.is_featured),
      sort_order: Number(values.sort_order || 0),
    }
    try {
      if (serviceModal.editing) {
        await adminUpdateService(serviceModal.editing.id, payload)
        toast.success('Service updated')
      } else {
        await adminCreateService(payload)
        toast.success('Service created')
      }
      setServiceModal({ open: false, editing: null })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const toggleServiceActive = async (svc) => {
    try {
      await adminUpdateService(svc.id, { is_active: !svc.is_active })
      toast.success(svc.is_active ? 'Service deactivated' : 'Service activated')
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteService = async (svc) => {
    try {
      await adminDeleteService(svc.id)
      toast.success(`Removed ${svc.name}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleImageUpload = async (svc, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Upload a PNG, JPEG, or WEBP image only')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error('Image must be 2 MB or smaller')
      return
    }
    try {
      await adminUploadServiceImage(svc.id, file)
      toast.success(`Updated image for ${svc.name}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  // --- Categories ---
  const openCreateCategory = () => {
    categoryForm.reset({ name: '', description: '', icon: 'Shirt', sort_order: categories.length + 1, is_active: true })
    setCategoryModal({ open: true, editing: null })
  }

  const openEditCategory = (cat) => {
    categoryForm.reset({
      name: cat.name,
      description: cat.description || '',
      icon: cat.icon || 'Shirt',
      sort_order: cat.sort_order,
      is_active: cat.is_active,
    })
    setCategoryModal({ open: true, editing: cat })
  }

  const submitCategory = async (values) => {
    const payload = {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      icon: values.icon?.trim() || null,
      sort_order: Number(values.sort_order || 0),
      is_active: Boolean(values.is_active),
    }
    try {
      if (categoryModal.editing) {
        await adminUpdateCategory(categoryModal.editing.id, payload)
        toast.success('Category updated')
      } else {
        await adminCreateCategory(payload)
        toast.success('Category created')
      }
      setCategoryModal({ open: false, editing: null })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteCategory = async (cat) => {
    try {
      await adminDeleteCategory(cat.id)
      toast.success(`Deleted ${cat.name}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  // --- Garment Pricing ---
  const openCreatePrice = (svc) => {
    priceForm.reset({
      item_name: '',
      unit: svc.pricing_unit === 'per_kg' ? 'kg' : svc.pricing_unit === 'per_pair' ? 'pair' : svc.pricing_unit === 'per_sqft' ? 'sqft' : 'piece',
      unit_price: '',
      is_active: true,
      sort_order: (svc.prices?.length || 0) + 1,
    })
    setPriceModal({ open: true, service: svc, editing: null })
  }

  const openEditPrice = (svc, priceRow) => {
    priceForm.reset({
      item_name: priceRow.item_name,
      unit: priceRow.unit,
      unit_price: priceRow.unit_price,
      is_active: priceRow.is_active,
      sort_order: priceRow.sort_order,
    })
    setPriceModal({ open: true, service: svc, editing: priceRow })
  }

  const submitPrice = async (values) => {
    const payload = {
      item_name: values.item_name.trim(),
      unit: values.unit,
      unit_price: Number(values.unit_price).toFixed(2),
      is_active: Boolean(values.is_active),
      sort_order: Number(values.sort_order || 0),
    }
    try {
      if (priceModal.editing) {
        await adminUpdateServicePrice(priceModal.editing.id, payload)
        toast.success('Item price updated')
      } else {
        await adminCreateServicePrice(priceModal.service.id, payload)
        toast.success('Item price added')
      }
      setPriceModal({ open: false, service: null, editing: null })
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeletePrice = async (priceRow) => {
    try {
      await adminDeleteServicePrice(priceRow.id)
      toast.success(`Removed ${priceRow.item_name}`)
      await loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="accent">Catalog &amp; Dynamic Pricing</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
              Service &amp; Rate Card Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Add or edit services, upload photos, configure minimum orders, and control live ₹
              garment prices used by the Price Calculator.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTab === 'categories' ? (
              <Button variant="primary" onClick={openCreateCategory}>
                <Plus className="h-4 w-4" /> Add Category
              </Button>
            ) : (
              <Button variant="primary" onClick={openCreateService}>
                <Plus className="h-4 w-4" /> Add Service
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'services'}
            onClick={() => setActiveTab('services')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'services'
                ? 'bg-primary text-white'
                : 'bg-white text-muted border border-slate-200 hover:text-primary'
            }`}
          >
            <Tag className="h-4 w-4" /> Services ({services.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'categories'}
            onClick={() => setActiveTab('categories')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-primary text-white'
                : 'bg-white text-muted border border-slate-200 hover:text-primary'
            }`}
          >
            <Layers className="h-4 w-4" /> Categories ({categories.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pricing'}
            onClick={() => setActiveTab('pricing')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'pricing'
                ? 'bg-primary text-white'
                : 'bg-white text-muted border border-slate-200 hover:text-primary'
            }`}
          >
            <Zap className="h-4 w-4" /> All Rate Cards
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
        ) : activeTab === 'services' || activeTab === 'pricing' ? (
          <div className="space-y-4">
            {services.map((svc) => {
              const isOpen = activeTab === 'pricing' || expandedServiceId === svc.id
              return (
                <Card key={svc.id} className="overflow-hidden">
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <img
                        src={resolveServiceImage(svc)}
                        alt={svc.name}
                        className="h-16 w-20 shrink-0 rounded-xl object-cover border border-slate-200"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-lg font-bold text-primary">{svc.name}</h2>
                          <Badge tone={svc.is_active ? 'secondary' : 'neutral'}>
                            {svc.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                          {svc.is_express_available && (
                            <Badge tone="accent">
                              <Zap className="h-3 w-3" /> {svc.turnaround_hours_express}h Express
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {svc.category_name} · Standard {svc.turnaround_hours_standard}h · Min.{' '}
                          {formatINR(svc.min_order_amount)} · {svc.prices?.length || 0} rate items
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-50 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" /> Image
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => handleImageUpload(svc, e)}
                        />
                      </label>
                      <Button variant="outline" size="sm" onClick={() => openEditService(svc)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => toggleServiceActive(svc)}>
                        <Power className="h-3.5 w-3.5" /> {svc.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleDeleteService(svc)}
                        aria-label={`Delete ${svc.name}`}
                        className="rounded-xl border border-slate-200 p-2 text-muted hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedServiceId(isOpen ? null : svc.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white cursor-pointer"
                      >
                        Rates {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-slate-100 bg-surface/70 px-5 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-primary">
                          Garment Rate Card (INR)
                        </h3>
                        <Button variant="secondary" size="sm" onClick={() => openCreatePrice(svc)}>
                          <Plus className="h-3.5 w-3.5" /> Add Item Price
                        </Button>
                      </div>

                      {(svc.prices || []).length === 0 ? (
                        <p className="mt-3 text-xs text-muted">No price rows configured yet.</p>
                      ) : (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full min-w-[360px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 text-xs uppercase text-muted">
                                <th className="py-2 pr-3">Item</th>
                                <th className="px-3 py-2">Unit</th>
                                <th className="px-3 py-2">Price (₹)</th>
                                <th className="px-3 py-2">Status</th>
                                <th className="py-2 pl-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70">
                              {svc.prices.map((row) => (
                                <tr key={row.id}>
                                  <td className="py-2.5 pr-3 font-medium text-ink">{row.item_name}</td>
                                  <td className="px-3 py-2.5 text-xs text-muted">per {row.unit}</td>
                                  <td className="px-3 py-2.5 font-display font-bold text-primary">
                                    {formatINR(row.unit_price)}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <Badge tone={row.is_active ? 'secondary' : 'neutral'}>
                                      {row.is_active ? 'Active' : 'Hidden'}
                                    </Badge>
                                  </td>
                                  <td className="py-2.5 pl-3 text-right">
                                    <div className="inline-flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openEditPrice(svc, row)}
                                        aria-label={`Edit ${row.item_name}`}
                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-primary hover:bg-primary-50 cursor-pointer"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePrice(row)}
                                        aria-label={`Delete ${row.item_name}`}
                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-muted hover:text-rose-600 cursor-pointer"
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
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card key={cat.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-primary">{cat.name}</h2>
                    <Badge tone={cat.is_active ? 'secondary' : 'neutral'}>
                      {cat.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-mono text-muted">/{cat.slug}</p>
                  {cat.description && <p className="mt-2 text-xs text-muted">{cat.description}</p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-semibold text-primary">
                    {cat.service_count} service(s)
                  </span>
                  <div className="flex gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => openEditCategory(cat)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="rounded-xl border border-slate-200 p-2 text-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Service Modal */}
      <Modal
        open={serviceModal.open}
        onClose={() => setServiceModal({ open: false, editing: null })}
        title={serviceModal.editing ? 'Edit Service' : 'Add New Service'}
      >
        <form onSubmit={serviceForm.handleSubmit(submitService)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Category</label>
              <select
                {...serviceForm.register('category_id', { required: 'Select a category' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Service Name</label>
              <input
                type="text"
                {...serviceForm.register('name', { required: 'Service name is required' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary">Short Description</label>
            <input
              type="text"
              {...serviceForm.register('short_description', { required: 'Short description is required', minLength: 5 })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary">Detailed Description</label>
            <textarea
              rows={3}
              {...serviceForm.register('description')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-primary">Pricing Unit</label>
              <select
                {...serviceForm.register('pricing_unit')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="per_piece">Per Piece</option>
                <option value="per_kg">Per Kg</option>
                <option value="per_pair">Per Pair</option>
                <option value="per_sqft">Per Sq Ft</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Min. Order (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                {...serviceForm.register('min_order_amount')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-primary">Standard (hrs)</label>
              <input
                type="number"
                min="4"
                {...serviceForm.register('turnaround_hours_standard', { required: true })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-primary">Express (hrs)</label>
              <input
                type="number"
                min="2"
                {...serviceForm.register('turnaround_hours_express')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-5 text-xs font-semibold text-primary">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" {...serviceForm.register('is_express_available')} /> Express
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" {...serviceForm.register('is_featured')} /> Featured
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" {...serviceForm.register('is_active')} /> Active
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setServiceModal({ open: false, editing: null })}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={serviceForm.formState.isSubmitting}>
              {serviceForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Service
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={categoryModal.open}
        onClose={() => setCategoryModal({ open: false, editing: null })}
        title={categoryModal.editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={categoryForm.handleSubmit(submitCategory)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-primary">Category Name</label>
            <input
              type="text"
              {...categoryForm.register('name', { required: 'Category name is required' })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-primary">Description</label>
            <textarea
              rows={3}
              {...categoryForm.register('description')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <input type="checkbox" {...categoryForm.register('is_active')} /> Active
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCategoryModal({ open: false, editing: null })}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={categoryForm.formState.isSubmitting}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Item Price Modal */}
      <Modal
        open={priceModal.open}
        onClose={() => setPriceModal({ open: false, service: null, editing: null })}
        title={priceModal.editing ? 'Edit Item Rate' : `Add Rate – ${priceModal.service?.name || ''}`}
      >
        <form onSubmit={priceForm.handleSubmit(submitPrice)} className="space-y-4">
          <div>
            <label htmlFor="price-item-name" className="block text-xs font-semibold text-primary">
              Garment / Item Name
            </label>
            <input
              id="price-item-name"
              type="text"
              placeholder="e.g., Cotton Shirt"
              {...priceForm.register('item_name', { required: 'Item name is required' })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="price-unit" className="block text-xs font-semibold text-primary">
                Unit
              </label>
              <select
                id="price-unit"
                {...priceForm.register('unit')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              >
                <option value="piece">piece</option>
                <option value="kg">kg</option>
                <option value="pair">pair</option>
                <option value="sqft">sqft</option>
              </select>
            </div>
            <div>
              <label htmlFor="price-amount" className="block text-xs font-semibold text-primary">
                Unit Price (₹)
              </label>
              <input
                id="price-amount"
                type="number"
                step="0.01"
                min="1"
                placeholder="25.00"
                {...priceForm.register('unit_price', { required: 'Enter a positive price in ₹' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <input type="checkbox" {...priceForm.register('is_active')} /> Active in Price Calculator
          </label>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setPriceModal({ open: false, service: null, editing: null })}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={priceForm.formState.isSubmitting}>
              Save Rate
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
