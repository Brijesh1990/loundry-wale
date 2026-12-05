const TONES = {
  primary: 'bg-primary-50 text-primary border-primary/15',
  secondary: 'bg-secondary-50 text-secondary-600 border-secondary/25',
  accent: 'bg-accent text-primary border-accent-600/40',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  dark: 'bg-white/15 text-white border-white/25 backdrop-blur-xs',
}

/** Pill badge for labels, offers, and status highlights. */
export default function Badge({ tone = 'secondary', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${TONES[tone] || TONES.secondary} ${className}`}
    >
      {children}
    </span>
  )
}
