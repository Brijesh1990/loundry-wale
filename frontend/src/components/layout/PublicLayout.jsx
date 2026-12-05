import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import TopPromoBar from './TopPromoBar'
import Navbar from './Navbar'
import Footer from './Footer'
import SchedulePickupModal from '../common/SchedulePickupModal'

/** Shared layout shell for all 13 public website pages. */
export default function PublicLayout() {
  const [pickupModalOpen, setPickupModalOpen] = useState(false)
  const { isAuthenticated, role } = useAuth()
  const navigate = useNavigate()

  const openSchedulePickup = () => {
    if (isAuthenticated && role === 'customer') {
      navigate('/book')
      return
    }
    setPickupModalOpen(true)
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <TopPromoBar />
      <Navbar onSchedulePickup={openSchedulePickup} />
      <main id="main-content" className="flex-1">
        <Outlet context={{ openSchedulePickup }} />
      </main>
      <Footer />
      <SchedulePickupModal open={pickupModalOpen} onClose={() => setPickupModalOpen(false)} />
    </div>
  )
}
