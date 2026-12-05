import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import AOS from 'aos'

/** Resets scroll position on route change and refreshes AOS triggers. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' })
    const id = window.setTimeout(() => AOS.refreshHard(), 120)
    return () => window.clearTimeout(id)
  }, [pathname, hash])

  return null
}
