import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  LayoutDashboard,
  Users,
  Shirt,
  FolderKanban,
  IndianRupee,
  CalendarCheck,
  Package,
  UserCog,
  CalendarClock,
  Truck,
  CreditCard,
  TicketPercent,
  Star,
  LifeBuoy,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Home,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { getRoleDisplayLabel } from '../../context/authContextValue'
import Logo from '../common/Logo'
import NotificationBell from '../common/NotificationBell'
import Badge from '../ui/Badge'

const SIDEBAR_GROUPS = [
  {
    title: 'Analytics',
    items: [{ label: 'Overview', to: '/admin', icon: LayoutDashboard, exact: true }],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Bookings', to: '/admin/bookings', icon: CalendarCheck },
      { label: 'Orders', to: '/admin/orders', icon: Package },
      { label: 'Pickup Management', to: '/admin/pickups', icon: CalendarClock },
      { label: 'Delivery Management', to: '/admin/deliveries', icon: Truck },
    ],
  },
  {
    title: 'Catalog & Pricing',
    items: [
      { label: 'Services', to: '/admin/services?tab=services', icon: Shirt },
      { label: 'Categories', to: '/admin/services?tab=categories', icon: FolderKanban },
      { label: 'Pricing', to: '/admin/services?tab=pricing', icon: IndianRupee },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Customers', to: '/admin/customers', icon: Users },
      { label: 'Staff', to: '/admin/staff', icon: UserCog },
    ],
  },
  {
    title: 'Finance & Growth',
    items: [
      { label: 'Payments', to: '/admin/payments', icon: CreditCard },
      { label: 'Coupons', to: '/admin/coupons', icon: TicketPercent },
      { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Engagement & System',
    items: [
      { label: 'Reviews', to: '/admin/reviews', icon: Star },
      { label: 'Support Tickets', to: '/admin/tickets', icon: LifeBuoy },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
    ],
  },
]

function isNavItemActive(item, pathname, search) {
  const [itemPath, itemQuery] = item.to.split('?')
  if (item.exact) {
    return pathname === itemPath
  }
  if (itemQuery) {
    if (pathname !== itemPath) return false
    const currentTab = new URLSearchParams(search).get('tab') || 'services'
    const targetTab = new URLSearchParams(itemQuery).get('tab')
    return currentTab === targetTab
  }
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`)
}

function SidebarContent({ pathname, search, onNavigate, onLogout }) {
  return (
    <div className="flex h-full flex-col bg-primary text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Logo variant="light" hideTaglineAtLg />
      </div>

      <nav aria-label="Admin sidebar navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-white/50">
              {group.title}
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isNavItemActive(item, pathname, search)
                return (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-secondary text-white shadow-xs'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  )
}

/** Premium responsive Admin Sidebar Shell with 17 navigation links & mobile drawer. */
export default function AdminLayout() {
  const { user, role, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [openAtPath, setOpenAtPath] = useState(null)

  const currentKey = `${location.pathname}${location.search}`
  const drawerOpen = openAtPath === currentKey

  const handleLogout = async () => {
    await logout()
    toast.success('Signed out cleanly')
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-surface text-ink">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0">
        <SidebarContent
          pathname={location.pathname}
          search={location.search}
          onLogout={handleLogout}
        />
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open admin navigation"
              onClick={() => setOpenAtPath(currentKey)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-primary hover:bg-primary-50 cursor-pointer lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Badge tone="primary">
              <ShieldCheck className="h-3.5 w-3.5" /> {getRoleDisplayLabel(role)}
            </Badge>
            <span className="hidden text-xs text-muted sm:inline">
              Signed in as <strong className="text-primary">{user?.full_name}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-50"
            >
              <UserCircle2 className="h-4 w-4" />
              <span className="hidden sm:inline">Profile</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-50"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">Public Site</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Drawer (sibling outside header so backdrop-filter never traps fixed) */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpenAtPath(null)}
              className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 h-full w-68 max-w-[82vw] shadow-2xl"
            >
              <button
                type="button"
                aria-label="Close admin navigation"
                onClick={() => setOpenAtPath(null)}
                className="absolute right-3 top-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <SidebarContent
                pathname={location.pathname}
                search={location.search}
                onNavigate={() => setOpenAtPath(null)}
                onLogout={handleLogout}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
