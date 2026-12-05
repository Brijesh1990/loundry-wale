import { forwardRef } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'

const VARIANTS = {
  primary:
    'bg-primary text-white hover:bg-primary-700 shadow-sm shadow-primary/20 focus-visible:ring-secondary',
  secondary:
    'bg-secondary text-white hover:bg-secondary-600 shadow-sm shadow-secondary/25 focus-visible:ring-primary',
  accent:
    'bg-accent text-primary font-semibold hover:bg-accent-600 shadow-sm focus-visible:ring-primary',
  outline:
    'border-2 border-primary/20 bg-white text-primary hover:border-primary hover:bg-primary-50/60',
  'outline-light':
    'border-2 border-white/35 bg-white/10 text-white hover:bg-white/20 backdrop-blur-xs',
  ghost:
    'text-primary hover:bg-primary-50',
}

const SIZES = {
  sm: 'px-3.5 py-2 text-sm rounded-xl gap-1.5',
  md: 'px-5 py-2.5 text-sm sm:text-base rounded-xl gap-2',
  lg: 'px-6 py-3.5 text-base rounded-2xl gap-2.5',
}

const MotionLink = motion.create(Link)

/**
 * Interactive Button with subtle Framer Motion tap/hover micro-interactions.
 * Renders a router <Link> when `to` is passed, or a native <button> otherwise.
 */
const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    to,
    href,
    className = '',
    children,
    disabled = false,
    type = 'button',
    ...rest
  },
  ref,
) {
  const classes = [
    'inline-flex items-center justify-center font-semibold transition-colors duration-200 select-none',
    'disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    className,
  ].join(' ')

  const motionProps = disabled
    ? {}
    : {
        whileHover: { y: -1.5 },
        whileTap: { scale: 0.98 },
        transition: { duration: 0.15 },
      }

  if (to) {
    return (
      <MotionLink ref={ref} to={to} className={classes} {...motionProps} {...rest}>
        {children}
      </MotionLink>
    )
  }

  if (href) {
    return (
      <motion.a ref={ref} href={href} className={classes} {...motionProps} {...rest}>
        {children}
      </motion.a>
    )
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      className={classes}
      {...motionProps}
      {...rest}
    >
      {children}
    </motion.button>
  )
})

export default Button
