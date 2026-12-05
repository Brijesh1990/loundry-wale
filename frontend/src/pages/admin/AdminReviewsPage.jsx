import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Star, Eye, EyeOff } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListReviews, adminModerateReview } from '../../services/engagementService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminReviewsPage() {
  useDocumentTitle('Review Moderation')
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    try {
      setReviews(await adminListReviews())
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load reviews'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    adminListReviews()
      .then((res) => {
        if (active) setReviews(res)
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load reviews'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const togglePublish = async (rev) => {
    try {
      await adminModerateReview(rev.id, !rev.is_published)
      toast.success(rev.is_published ? 'Review hidden from public site' : 'Review published to testimonials')
      await reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Quality &amp; Testimonials</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Customer Reviews ({reviews.length})
          </h1>
          <p className="mt-1 text-sm text-muted">
            Moderate verified post-delivery customer reviews displayed on the public homepage.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : reviews.length === 0 ? (
          <Card className="p-10 text-center">
            <Star className="mx-auto h-8 w-8 text-accent-600" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No customer reviews submitted yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Verified reviews appear here as customers rate delivered orders.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <Card key={rev.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-primary">{rev.customer_name}</p>
                      <p className="font-mono text-xs text-muted">{rev.order_number}</p>
                    </div>
                    <Badge tone={rev.is_published ? 'secondary' : 'neutral'}>
                      {rev.rating} ★ · {rev.is_published ? 'Published' : 'Hidden'}
                    </Badge>
                  </div>
                  {rev.comment && <p className="mt-3 text-sm text-ink">{rev.comment}</p>}
                  <p className="mt-2 text-[11px] text-muted">
                    {new Date(rev.created_at).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                  <Button variant="outline" size="sm" onClick={() => togglePublish(rev)}>
                    {rev.is_published ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Hide from Public
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Publish Review
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  )
}
