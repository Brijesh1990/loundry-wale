import Badge from './Badge'

/** Consistent section header with optional eyebrow badge, title, and subtitle. */
export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  light = false,
  className = '',
}) {
  const alignment = align === 'left' ? 'text-left' : 'text-center mx-auto'
  return (
    <div className={`max-w-2xl ${alignment} ${className}`}>
      {eyebrow && (
        <Badge tone={light ? 'dark' : 'secondary'} className="mb-3">
          {eyebrow}
        </Badge>
      )}
      <h2
        className={`font-display text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl ${
          light ? 'text-white' : 'text-primary'
        }`}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={`mt-3 text-sm leading-relaxed sm:text-base ${
            light ? 'text-white/80' : 'text-muted'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  )
}
