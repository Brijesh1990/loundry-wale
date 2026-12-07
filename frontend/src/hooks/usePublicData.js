import { useEffect, useRef, useState } from 'react'

const PUBLIC_CACHE_TTL_MS = 60_000
const responseCache = new Map()
const inFlightRequests = new Map()

function shouldUseCache() {
  return import.meta.env.MODE !== 'test'
}

/** Clear cached public API responses (useful after admin CMS edits or tests). */
export function clearPublicDataCache() {
  responseCache.clear()
  inFlightRequests.clear()
}

function readFreshCache(key) {
  if (!shouldUseCache()) return null
  const entry = responseCache.get(key)
  if (!entry) return null
  if (Date.now() - entry.timestamp > PUBLIC_CACHE_TTL_MS) {
    responseCache.delete(key)
    return null
  }
  return entry.data
}

/**
 * Fetches public data from the FastAPI backend with 60s TTL caching and
 * in-flight request deduplication (eliminating duplicate network calls across
 * route navigations and React StrictMode double-mounts).
 * Falls back cleanly to preview display content if the endpoint is unavailable.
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

  const cached = readFreshCache(key)
  const [state, setState] = useState(() => ({
    key: null,
    data: fallbackData,
    isLive: false,
  }))

  useEffect(() => {
    if (cached !== null) return undefined

    let active = true
    const useCache = shouldUseCache()
    let promise = useCache ? inFlightRequests.get(key) : null
    if (!promise) {
      promise = Promise.resolve()
        .then(() => fetcherRef.current())
        .finally(() => {
          if (useCache) inFlightRequests.delete(key)
        })
      if (useCache) inFlightRequests.set(key, promise)
    }

    promise
      .then((res) => {
        if (!active) return
        const payload = Array.isArray(res?.items) ? res.items : res
        if (payload && (!Array.isArray(payload) || payload.length > 0)) {
          if (useCache) {
            responseCache.set(key, { data: payload, timestamp: Date.now() })
          }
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
  }, [key, cached])

  if (cached !== null) {
    return { data: cached, loading: false, isLive: true }
  }

  const loading = state.key !== key
  return {
    data: loading ? fallbackData : state.data,
    loading,
    isLive: loading ? false : state.isLive,
  }
}
