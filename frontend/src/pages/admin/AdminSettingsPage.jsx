import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Settings } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListSettings } from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminSettingsPage() {
  useDocumentTitle('Business Settings')
  const [settings, setSettings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    adminListSettings()
      .then((res) => {
        if (active) setSettings(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load settings'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Configuration</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Business Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Live database-backed pricing rules, GST rate, free-delivery thresholds, and brand
            contact settings (full inline editor arrives in Phase 10).
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : settings.length === 0 ? (
          <Card className="p-10 text-center">
            <Settings className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No settings configured yet
            </p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-surface text-xs uppercase text-muted">
                    <th className="px-4 py-3">Setting Key</th>
                    <th className="px-4 py-3">Current Value</th>
                    <th className="px-4 py-3">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {settings.map((s) => (
                    <tr key={s.key}>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-primary">{s.key}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">
                        {typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={s.is_public ? 'secondary' : 'neutral'}>
                          {s.is_public ? 'Public' : 'Admin Only'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </PageTransition>
  )
}
