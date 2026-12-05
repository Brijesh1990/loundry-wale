import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Star } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { adminListReviews } from '../../services/adminService'
import { getErrorMessage } from '../../services/api'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import PageTransition from '../../components/ui/PageTransition'

export default function AdminReviewsPage() {
  useDocumentTitle('Customer Reviews')
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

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

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <Badge tone="accent">Quality Feedback</Badge>
          <h1 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Customer Reviews
          </h1>
          <p className="mt-1 text-sm text-muted">
            Verified post-delivery ratings and testimonials submitted by Loundry Wale customers.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : reviews.length === 0 ? (
          <Card className="p-10 text-center">
            <Star className="mx-auto h-8 w-8 text-accent-600" />
            <p className="mt-3 font-display text-base font-bold text-primary">
              No customer reviews yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Delivered order ratings &amp; moderation controls connect in Phase 10.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <Card key={rev.id} className="p-5">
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
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  )
}
