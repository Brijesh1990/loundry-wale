import { MotionConfig } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import { useAOS } from './hooks/useAOS'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/common/ErrorBoundary'
import RouteMeta from './components/common/RouteMeta'
import ScrollToTop from './components/common/ScrollToTop'
import AppRouter from './routes/AppRouter'

/**
 * Root Loundry Wale application.
 * Respects user prefers-reduced-motion globally across both Framer Motion and AOS.
 */
export default function App() {
  useAOS()

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <RouteMeta />
          <ScrollToTop />
          <AppRouter />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3800,
              style: {
                borderRadius: '14px',
                background: '#123B56',
                color: '#ffffff',
                fontSize: '0.875rem',
              },
            }}
          />
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  )
}
