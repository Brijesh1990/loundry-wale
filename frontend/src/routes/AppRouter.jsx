import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import PublicLayout from '../components/layout/PublicLayout'
import PortalLayout from '../components/layout/PortalLayout'
import AdminLayout from '../components/layout/AdminLayout'
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute'
import { Skeleton } from '../components/ui/Skeleton'

// Route-based code splitting for fast initial paint & clean bundle chunks.
const HomePage = lazy(() => import('../pages/public/HomePage'))
const AboutPage = lazy(() => import('../pages/public/AboutPage'))
const ServicesPage = lazy(() => import('../pages/public/ServicesPage'))
const ServiceDetailsPage = lazy(() => import('../pages/public/ServiceDetailsPage'))
const PricingPage = lazy(() => import('../pages/public/PricingPage'))
const HowItWorksPage = lazy(() => import('../pages/public/HowItWorksPage'))
const OffersPage = lazy(() => import('../pages/public/OffersPage'))
const ContactPage = lazy(() => import('../pages/public/ContactPage'))
const FaqPage = lazy(() => import('../pages/public/FaqPage'))
const LoginPage = lazy(() => import('../pages/public/LoginPage'))
const RegisterPage = lazy(() => import('../pages/public/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('../pages/public/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('../pages/public/ResetPasswordPage'))
const PrivacyPolicyPage = lazy(() => import('../pages/public/PrivacyPolicyPage'))
const TermsPage = lazy(() => import('../pages/public/TermsPage'))
const PriceCalculatorPage = lazy(() => import('../pages/public/PriceCalculatorPage'))
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage'))

const CustomerDashboardPage = lazy(() => import('../pages/customer/CustomerDashboardPage'))
const BookingWizardPage = lazy(() => import('../pages/customer/BookingWizardPage'))
const MyBookingsPage = lazy(() => import('../pages/customer/MyBookingsPage'))
const BookingDetailPage = lazy(() => import('../pages/customer/BookingDetailPage'))
const OrderTrackingPage = lazy(() => import('../pages/customer/OrderTrackingPage'))
const AddressesPage = lazy(() => import('../pages/customer/AddressesPage'))
const PaymentsPage = lazy(() => import('../pages/customer/PaymentsPage'))
const SupportTicketsPage = lazy(() => import('../pages/customer/SupportTicketsPage'))
const ProfilePage = lazy(() => import('../pages/customer/ProfilePage'))
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'))
const AdminServicesPage = lazy(() => import('../pages/admin/AdminServicesPage'))
const AdminOrdersPage = lazy(() => import('../pages/admin/AdminOrdersPage'))
const AdminOrderDetailPage = lazy(() => import('../pages/admin/AdminOrderDetailPage'))
const AdminPaymentsPage = lazy(() => import('../pages/admin/AdminPaymentsPage'))
const AdminCouponsPage = lazy(() => import('../pages/admin/AdminCouponsPage'))
const AdminCustomersPage = lazy(() => import('../pages/admin/AdminCustomersPage'))
const AdminStaffPage = lazy(() => import('../pages/admin/AdminStaffPage'))
const AdminBookingsPage = lazy(() => import('../pages/admin/AdminBookingsPage'))
const AdminPickupsPage = lazy(() => import('../pages/admin/AdminPickupsPage'))
const AdminDeliveriesPage = lazy(() => import('../pages/admin/AdminDeliveriesPage'))
const AdminReportsPage = lazy(() => import('../pages/admin/AdminReportsPage'))
const AdminReviewsPage = lazy(() => import('../pages/admin/AdminReviewsPage'))
const AdminTicketsPage = lazy(() => import('../pages/admin/AdminTicketsPage'))
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'))
const StaffDashboardPage = lazy(() => import('../pages/staff/StaffDashboardPage'))
const OperatorDashboardPage = lazy(() => import('../pages/operator/OperatorDashboardPage'))

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-14 sm:px-6 lg:px-8" aria-busy="true">
      <Skeleton className="h-10 w-2/3 max-w-md" />
      <Skeleton className="h-5 w-full max-w-xl" />
      <div className="grid gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export default function AppRouter() {
  const location = useLocation()

  return (
    <Suspense fallback={<PageFallback />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* Public website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:slug" element={<ServiceDetailsPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/price-calculator" element={<PriceCalculatorPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            {/* Auth pages (redirect signed-in users to their role dashboard) */}
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
          </Route>

          {/* Protected portals (role-based) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<PortalLayout />}>
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/dashboard" element={<CustomerDashboardPage />} />
              <Route path="/book" element={<BookingWizardPage />} />
              <Route path="/bookings" element={<MyBookingsPage />} />
              <Route path="/bookings/:id" element={<BookingDetailPage />} />
              <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
              <Route path="/addresses" element={<AddressesPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/support" element={<SupportTicketsPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin', 'super_admin']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/customers" element={<AdminCustomersPage />} />
              <Route path="/admin/services" element={<AdminServicesPage />} />
              <Route path="/admin/bookings" element={<AdminBookingsPage />} />
              <Route path="/admin/orders" element={<AdminOrdersPage />} />
              <Route path="/admin/orders/:id" element={<AdminOrderDetailPage />} />
              <Route path="/admin/staff" element={<AdminStaffPage />} />
              <Route path="/admin/pickups" element={<AdminPickupsPage />} />
              <Route path="/admin/deliveries" element={<AdminDeliveriesPage />} />
              <Route path="/admin/payments" element={<AdminPaymentsPage />} />
              <Route path="/admin/coupons" element={<AdminCouponsPage />} />
              <Route path="/admin/reviews" element={<AdminReviewsPage />} />
              <Route path="/admin/tickets" element={<AdminTicketsPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['delivery_staff']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/staff" element={<StaffDashboardPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['laundry_operator']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/operator" element={<OperatorDashboardPage />} />
            </Route>
          </Route>

          {/* Fallback 404 */}
          <Route element={<PublicLayout />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AnimatePresence>
    </Suspense>
  )
}
