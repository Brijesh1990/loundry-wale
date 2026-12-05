/** Human-readable labels & consistent palette badges for booking, order, and payment statuses. */

const STATUS_META = {
  // Booking statuses
  confirmed: { label: 'Confirmed', cls: 'bg-secondary-50 text-secondary-600 border-secondary/30' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700 border-rose-200' },

  // Order lifecycle statuses
  booking_confirmed: { label: 'Booking Confirmed', cls: 'bg-primary-50 text-primary border-primary/20' },
  pickup_assigned: { label: 'Pickup Assigned', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  picked_up: { label: 'Picked Up', cls: 'bg-sky-50 text-sky-800 border-sky-300' },
  received_at_facility: { label: 'At Facility', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  inspection_in_progress: { label: 'Inspecting', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  washing: { label: 'Washing / Dry Clean', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  drying: { label: 'Drying', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  ironing: { label: 'Steam Ironing', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  quality_check: { label: 'Quality Check', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  ready_for_delivery: { label: 'Ready for Delivery', cls: 'bg-secondary-50 text-secondary-600 border-secondary/30' },
  out_for_delivery: { label: 'Out for Delivery', cls: 'bg-accent text-primary border-accent-600/40' },
  delivered: { label: 'Delivered', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },

  // Payment statuses
  created: { label: 'Payment Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  authorized: { label: 'Authorized', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  pending: { label: 'Payment Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  failed: { label: 'Payment Failed', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  refund_pending: { label: 'Refund Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  refunded: { label: 'Refunded', cls: 'bg-slate-100 text-slate-700 border-slate-200' },

  // Support ticket & contact statuses
  open: { label: 'Open', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  in_progress: { label: 'In Progress', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  resolved: { label: 'Resolved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  closed: { label: 'Closed', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  new: { label: 'New', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  read: { label: 'Read', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  replied: { label: 'Replied', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  archived: { label: 'Archived', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
}

export default function StatusBadge({ status, className = '' }) {
  const meta = STATUS_META[status] || {
    label: String(status || 'Unknown').replace(/_/g, ' '),
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${meta.cls} ${className}`}
    >
      {meta.label}
    </span>
  )
}
