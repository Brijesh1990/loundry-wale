import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import Logo from './components/common/Logo'
import { fetchHealth } from './services/healthService'
import { getErrorMessage } from './services/api'

/**
 * Phase 1 application shell: verifies the frontend ↔ backend connection.
 * Replaced by the full router and public website in Phase 2.
 */
export default function App() {
  const [state, setState] = useState({ loading: true, data: null, error: null })

  useEffect(() => {
    let active = true
    fetchHealth()
      .then((data) => active && setState({ loading: false, data, error: null }))
      .catch((err) => active && setState({ loading: false, data: null, error: getErrorMessage(err) }))
    return () => {
      active = false
    }
  }, [])

  const { loading, data, error } = state
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-md rounded-[var(--radius-card)] bg-white p-8 shadow-card">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold text-primary">Laundry Day? Leave It to Us!</h1>
        <p className="mt-2 text-muted">Project initialised. System status:</p>
        <div className="mt-6 rounded-xl bg-surface p-4" role="status" aria-live="polite">
          {loading && (
            <p className="flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" /> Checking API…</p>
          )}
          {error && (
            <p className="flex items-center gap-2 text-red-600"><AlertTriangle className="h-5 w-5" /> {error}</p>
          )}
          {data && (
            <ul className="space-y-1 text-sm">
              <li className="flex items-center gap-2 font-semibold">
                {data.status === 'ok' ? (
                  <CheckCircle2 className="h-5 w-5 text-secondary" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-accent-600" />
                )}
                API: {data.status}
              </li>
              <li>Database: {data.database}</li>
              <li>Environment: {data.environment}</li>
              <li>Version: {data.version}</li>
            </ul>
          )}
        </div>
      </section>
    </main>
  )
}
