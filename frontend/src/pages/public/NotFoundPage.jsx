import { Home, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import Button from '../../components/ui/Button'
import PageTransition from '../../components/ui/PageTransition'

export default function NotFoundPage() {
  useDocumentTitle('Page Not Found')

  return (
    <PageTransition>
      <section className="flex min-h-[60vh] items-center justify-center px-4 py-20">
        <div className="max-w-md text-center">
          <p className="font-display text-6xl font-extrabold text-secondary">404</p>
          <h1 className="mt-3 font-display text-2xl font-bold text-primary sm:text-3xl">
            Looks like this sock went missing
          </h1>
          <p className="mt-3 text-sm text-muted sm:text-base">
            The page you’re looking for doesn’t exist or has moved. Head back home or explore our
            laundry services.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button variant="primary" to="/">
              <Home className="h-4 w-4" /> Back to Home
            </Button>
            <Button variant="outline" to="/services">
              View Services <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
