import { useEffect } from 'react'
import AOS from 'aos'

/**
 * Initialise Animate On Scroll (AOS) once, respecting prefers-reduced-motion.
 */
export function useAOS() {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    AOS.init({
      duration: 650,
      easing: 'ease-out-cubic',
      once: true,
      offset: 60,
      disable: prefersReduced,
    })
  }, [])
}

/** Update document <title> per page for accessibility & SEO. */
export function useDocumentTitle(title) {
  useEffect(() => {
    const appName = import.meta.env.VITE_APP_NAME || 'Loundry Wale'
    document.title = title ? `${title} | ${appName}` : `${appName} – Your Laundry, Our Responsibility`
  }, [title])
}
