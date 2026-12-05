import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'

/**
 * Accessible animated Accordion for FAQs and service details.
 * @param {{ items: Array<{ id?: string|number, question: string, answer: string, category?: string }>, defaultOpenIndex?: number }} props
 */
export default function Accordion({ items = [], defaultOpenIndex = 0 }) {
  const [openIndex, setOpenIndex] = useState(defaultOpenIndex)

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx
        const panelId = `accordion-panel-${item.id ?? idx}`
        const btnId = `accordion-btn-${item.id ?? idx}`
        return (
          <div
            key={item.id ?? item.question}
            className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-200 ${
              isOpen ? 'border-secondary/45 shadow-card' : 'border-slate-200/80 hover:border-primary/25'
            }`}
          >
            <button
              id={btnId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
            >
              <span className="font-display text-base font-semibold text-primary sm:text-lg">
                {item.question}
              </span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-secondary transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-muted sm:text-base">
                    {item.answer}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
