import { Component } from 'react'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'

/** React Error Boundary so runtime UI errors fail gracefully instead of a blank screen. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info?.componentStack)
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-[60vh] items-center justify-center p-6" role="alert">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/25 text-primary">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold text-primary">
              Something went sideways
            </h1>
            <p className="mt-2 text-sm text-muted">
              An unexpected error interrupted this screen. Refresh to reload cleanly or return home.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reload page
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-primary hover:bg-slate-50"
              >
                <Home className="h-4 w-4" aria-hidden="true" /> Back to Home
              </a>
            </div>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
