import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  LayoutDashboard,
  UserCircle2,
  LogOut,
  Home,
  ShieldCheck,
  Tag,
  Calculator,
  CalendarCheck,
  Package,
  MapPin,
  CreditCard,
  TicketPercent,
  LifeBuoy,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { getRoleDisplayLabel } from '../../context/authContextValue'
import Logo from '../common/Logo'
import NotificationBell from '../common/NotificationBell'
import Badge from '../ui/Badge'

/** Shared authenticated shell for Customer, Admin, Delivery Staff, and Operator portals. */
export default function PortalLayout() {
  const { user, role, dashboardPath, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Signed out cleanly')
    navigate('/login', { replace: true })
  }

  const navItems = [
    { label: 'Overview', to: dashboardPath, icon: LayoutDashboard },
    ...(role === 'admin' || role === 'super_admin'
      ? [
          { label: 'Orders', to: '/admin/orders', icon: Package },
          { label: 'Services', to: '/admin/services', icon: Tag },
          { label: 'Payments', to: '/admin/payments', icon: CreditCard },
          { label: 'Coupons', to: '/admin/coupons', icon: TicketPercent },
        ]
      : []),
    ...(role === 'customer'
      ? [
          { label: 'Book Pickup', to: '/book', icon: CalendarCheck },
          { label: 'My Bookings', to: '/bookings', icon: Package },
          { label: 'Payments', to: '/payments', icon: CreditCard },
          { label: 'Support', to: '/support', icon: LifeBuoy },
          { label: 'Addresses', to: '/addresses', icon: MapPin },
          { label: 'Calculator', to: '/price-calculator', icon: Calculator },
        ]
      : []),
    { label: 'Profile & Security', to: '/profile', icon: UserCircle2 },
    { label: 'Public Site', to: '/', icon: Home },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo hideTaglineAtLg />
            <Badge tone="primary" className="hidden sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" /> {getRoleDisplayLabel(role)}
            </Badge>
          </div>

          <nav aria-label="Portal navigation" className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/' || item.to === dashboardPath}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                      isActive
                        ? 'bg-primary text-white'
                        : 'text-ink/80 hover:bg-primary-50 hover:text-primary'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden md:inline">{item.label}</span>
                </NavLink>
              )
            })}

            <NotificationBell />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-primary transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">
            Signed in as <strong className="text-primary">{user?.full_name}</strong> ({user?.email})
          </p>
        </div>
        <Outlet />
      </main>
    </div>
  )
}
