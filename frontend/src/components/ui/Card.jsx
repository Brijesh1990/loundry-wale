import { motion } from 'framer-motion'

/**
 * Reusable white card with Loundry Wale elevation and optional Framer Motion lift.
 */
export default function Card({ interactive = false, className = '', children, ...rest }) {
  const base = `rounded-2xl bg-white border border-slate-200/75 shadow-card ${
    interactive ? 'transition-shadow duration-300 hover:shadow-card-hover' : ''
  } ${className}`

  if (!interactive) {
    return (
      <div className={base} {...rest}>
        {children}
      </div>
    )
  }

  return (
    <motion.div
      whileHover={{ y: -5 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className={base}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
