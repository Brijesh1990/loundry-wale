import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Menu, X, CalendarCheck, Phone, LogIn, LayoutDashboard, LogOut } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import Logo from '../common/Logo'
import Button from '../ui/Button'
import { DEFAULT_BUSINESS_INFO } from '../../utils/publicCatalogFallback'

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Services', to: '/services' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Offers', to: '/offers' },
  { label: 'About', to: '/about' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' },
]

/**
 * Sticky responsive navigation bar with a Framer Motion mobile drawer.
 * Drawer renders as a sibling outside <header> so backdrop-filter never traps fixed positioning.
 */
export default function Navbar({ onSchedulePickup }) {
  const [openAtPath, setOpenAtPath] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, dashboardPath, logout } = useAuth()
  const mobileOpen = openAtPath === pathname

  const handleSignOut = async () => {
    await logout()
    closeMobile()
    toast.success('Signed out cleanly')
    navigate('/', { replace: true })
  }

  const closeMobile = () => setOpenAtPath(null)
  const toggleMobile = () => setOpenAtPath((curr) => (curr === pathname ? null : pathname))

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenAtPath(null)
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen])

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-200 ${
          scrolled
            ? 'border-slate-200/90 bg-white/95 shadow-sm backdrop-blur-md'
            : 'border-slate-200/60 bg-white/90 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-[74px] sm:px-6 lg:px-6 xl:px-8">
          <Logo hideTaglineAtLg className="shrink-0" />

          {/* Desktop navigation (compact at 1024px lg, spacious at 1280px+ xl) */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 lg:flex xl:gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-xl px-2 py-2 text-[13px] font-medium transition-colors xl:px-3 xl:text-sm ${
                    isActive
                      ? 'bg-primary-50 font-semibold text-primary'
                      : 'text-ink/80 hover:bg-slate-100 hover:text-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop actions */}
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2.5">
            {isAuthenticated ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  to={dashboardPath}
                  className="whitespace-nowrap px-3 text-[13px] xl:px-3.5 xl:text-sm"
                >
                  <LayoutDashboard className="h-4 w-4" /> Dashboard
                </Button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-semibold text-primary transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer xl:px-3 xl:text-sm"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-semibold text-primary transition-colors hover:bg-primary-50 xl:px-3.5 xl:text-sm"
                >
                  <LogIn className="h-4 w-4" /> Login
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onSchedulePickup}
                  className="whitespace-nowrap px-3 text-[13px] xl:px-3.5 xl:text-sm"
                >
                  <CalendarCheck className="h-4 w-4" /> Schedule Pickup
                </Button>
              </>
            )}
          </div>

          {/* Mobile / tablet quick CTA (shown >= 640px) + menu trigger */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <div className="hidden sm:block">
              <Button
                variant="secondary"
                size="sm"
                onClick={onSchedulePickup}
                className="whitespace-nowrap px-3 py-2 text-xs"
              >
                <CalendarCheck className="h-3.5 w-3.5" /> Schedule Pickup
              </Button>
            </div>
            <button
              type="button"
              onClick={toggleMobile}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-primary transition-colors hover:bg-primary-50 cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Framer Motion mobile slide-over drawer (outside <header> so fixed inset-0 fills full viewport) */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closeMobile}
              className="fixed inset-0 bg-primary/55 backdrop-blur-xs"
            />
            <motion.aside
              id="mobile-nav-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 right-0 flex w-full max-w-[300px] flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                <Logo />
                <button
                  type="button"
                  onClick={closeMobile}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-2 text-muted hover:bg-slate-100 hover:text-primary cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav aria-label="Mobile menu" className="flex-1 overflow-y-auto px-3 py-4">
                <ul className="space-y-1">
                  {NAV_LINKS.map((item, idx) => (
                    <motion.li
                      key={item.to}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.03 * idx, duration: 0.2 }}
                    >
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          `block rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                            isActive
                              ? 'bg-secondary-50 text-primary'
                              : 'text-ink hover:bg-slate-100 hover:text-primary'
                          }`
                        }
                      >
                        {item.label}
                      </NavLink>
                    </motion.li>
                  ))}
                </ul>

                <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-5">
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      closeMobile()
                      onSchedulePickup?.()
                    }}
                  >
                    <CalendarCheck className="h-4 w-4" /> Schedule Pickup
                  </Button>
                  {isAuthenticated ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="primary" size="sm" to={dashboardPath} className="w-full">
                        Dashboard
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleSignOut} className="w-full">
                        Sign Out
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" size="sm" to="/login" className="w-full">
                        Login
                      </Button>
                      <Button variant="primary" size="sm" to="/register" className="w-full">
                        Register
                      </Button>
                    </div>
                  )}
                </div>
              </nav>

              <div className="border-t border-slate-100 bg-surface px-4 py-3.5 text-xs text-muted">
                <a
                  href={`tel:${DEFAULT_BUSINESS_INFO.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 font-semibold text-primary hover:text-secondary-600"
                >
                  <Phone className="h-4 w-4 text-secondary" />
                  {DEFAULT_BUSINESS_INFO.phone}
                </a>
                <p className="mt-1">{DEFAULT_BUSINESS_INFO.hours}</p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
