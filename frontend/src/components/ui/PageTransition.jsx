import { motion } from 'framer-motion'

/** Subtle page-entry / exit transition wrapped in <MotionConfig reducedMotion="user">. */
export default function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
