import { useMemo, useState } from 'react'
import { Search, HelpCircle, ArrowRight } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useAOS'
import { usePublicData } from '../../hooks/usePublicData'
import { fetchFaqs } from '../../services/publicService'
import { FALLBACK_FAQS } from '../../utils/publicCatalogFallback'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Accordion from '../../components/ui/Accordion'
import PageTransition from '../../components/ui/PageTransition'

export default function FaqPage() {
  useDocumentTitle('Frequently Asked Questions')
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  const { data: faqs } = usePublicData(fetchFaqs, FALLBACK_FAQS, 'faqs-page')
  const list = Array.isArray(faqs) ? faqs : FALLBACK_FAQS

  const categories = useMemo(() => {
    const set = new Set(list.map((f) => f.category).filter(Boolean))
    return ['All', ...Array.from(set)]
  }, [list])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false
      if (q && !`${item.question} ${item.answer}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, selectedCategory, query])

  return (
    <PageTransition>
      <section className="bg-primary py-14 text-white sm:py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <Badge tone="accent">
            <HelpCircle className="h-3.5 w-3.5" /> Help Center
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
            Everything you need to know about pickups, fabric care hygiene, pricing in ₹, express
            delivery, and payments.
          </p>

          <div className="relative mx-auto mt-7 max-w-xl">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-slate-400"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g., express, silk, cancel, GST)…"
              aria-label="Search frequently asked questions"
              className="w-full rounded-2xl border border-white/20 bg-white py-3 pl-12 pr-4 text-sm text-ink shadow-lg placeholder:text-slate-400 focus:border-secondary focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="FAQ categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                  selectedCategory === cat
                    ? 'bg-primary text-white'
                    : 'border border-slate-200 bg-white text-muted hover:border-primary/40 hover:text-primary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-card">
              <p className="font-display text-lg font-bold text-primary">No matching questions</p>
              <p className="mt-2 text-sm text-muted">
                Try another search term or reach out directly to our customer care team.
              </p>
              <Button variant="primary" to="/contact" className="mt-5">
                Contact Support <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Accordion items={filtered} defaultOpenIndex={0} />
          )}

          <div className="mt-12 rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-card sm:p-8">
            <h2 className="font-display text-xl font-bold text-primary">Still have a question?</h2>
            <p className="mt-2 text-sm text-muted">
              Our care specialists are happy to advise on special fabrics, stains, or bulk pickups.
            </p>
            <Button variant="secondary" to="/contact" className="mt-5">
              Talk to Our Team <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
