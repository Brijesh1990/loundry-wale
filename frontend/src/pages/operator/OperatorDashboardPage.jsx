import { Sparkles, ShieldCheck } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { useAuth } from '../../hooks/useAuth'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import PageTransition from '../../components/ui/PageTransition'

export default function OperatorDashboardPage() {
  useDocumentTitle('Laundry Operator Hub')
  const { user } = useAuth()

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="secondary">Laundry Operator Hub</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Laundry Operator role authenticated. Facility inspection, washing, ironing, and QC
            queues activate in Phases 7–9.
          </p>
        </div>

        <Card className="flex items-start gap-3 p-6">
          <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-secondary" />
          <div>
            <p className="font-display text-base font-bold text-primary">Facility Processing Queue</p>
            <p className="mt-1 text-sm text-muted">
              Garment intake inspection, wash/dry-clean, ironing, and quality-check transitions
              unlock in Phase 7.
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-secondary-600">
              <ShieldCheck className="h-4 w-4" /> Protected by backend role check (`laundry_operator`)
            </p>
          </div>
        </Card>
      </div>
    </PageTransition>
  )
}
