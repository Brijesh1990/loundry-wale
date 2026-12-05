import { useEffect, useRef, useState } from 'react'

/**
 * Fetches public data from the FastAPI backend.
 * Falls back cleanly to preview display content if Phase 3/5/10 routes are not mounted yet.
 * @param {() => Promise<any>} fetcher
 * @param {any} fallbackData
 * @param {string|number} [key='default']
 */
export function usePublicData(fetcher, fallbackData, key = 'default') {
  const fetcherRef = useRef(fetcher)
  const fallbackRef = useRef(fallbackData)

  useEffect(() => {
    fetcherRef.current = fetcher
    fallbackRef.current = fallbackData
  })

  const [state, setState] = useState(() => ({
    key: null,
    data: fallbackData,
    isLive: false,
  }))

  useEffect(() => {
    let active = true

    fetcherRef
      .current()
      .then((res) => {
        if (!active) return
        const payload = Array.isArray(res?.items) ? res.items : res
        if (payload && (!Array.isArray(payload) || payload.length > 0)) {
          setState({ key, data: payload, isLive: true })
        } else {
          setState({ key, data: fallbackRef.current, isLive: false })
        }
      })
      .catch(() => {
        if (!active) return
        setState({ key, data: fallbackRef.current, isLive: false })
      })

    return () => {
      active = false
    }
  }, [key])

  const loading = state.key !== key
  return {
    data: loading ? fallbackData : state.data,
    loading,
    isLive: loading ? false : state.isLive,
  }
}
