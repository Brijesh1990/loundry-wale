import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import {
  fetchUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/engagementService'

/**
 * Live in-app notification bell with unread counter, dropdown feed, and mark-read actions.
 */
export default function NotificationBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const containerRef = useRef(null)

  const refreshCount = useCallback(async () => {
    try {
      const res = await fetchUnreadCount()
      setUnread(res?.unread_count ?? 0)
    } catch {
      // Quietly ignore transient network/unauth errors in bell poll
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchUnreadCount()
      .then((res) => {
        if (active) setUnread(res?.unread_count ?? 0)
      })
      .catch(() => {})
    const timer = window.setInterval(refreshCount, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [refreshCount])

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const toggleDropdown = async () => {
    const nextOpen = !open
    setOpen(nextOpen)
    if (nextOpen) {
      setLoading(true)
      try {
        const list = await listNotifications({ limit: 15 })
        setItems(Array.isArray(list) ? list : [])
        setUnread(Array.isArray(list) ? list.filter((n) => !n.is_read).length : 0)
      } catch {
        setItems([])
      } finally {
        setLoading(false)
      }
    }
  }

  const handleOpenItem = async (notif) => {
    if (!notif.is_read) {
      try {
        await markNotificationRead(notif.id)
        setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)))
        setUnread((u) => Math.max(0, u - 1))
      } catch {
        // Non-blocking
      }
    }
    setOpen(false)
    if (notif.link) {
      navigate(notif.link)
    }
  }

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead()
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnread(0)
    } catch {
      // Non-blocking
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Open notifications"
        aria-expanded={open}
        onClick={toggleDropdown}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-primary transition-colors hover:bg-primary-50 cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-11 z-50 w-80 max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="font-display text-sm font-bold text-primary">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-600 hover:text-primary cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <p className="p-4 text-center text-xs text-muted">Loading updates…</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted">You are all caught up!</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenItem(n)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface cursor-pointer ${
                    n.is_read ? 'bg-white' : 'bg-secondary-50/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-primary">{n.title}</p>
                    {!n.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-secondary" />}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{n.message}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {new Date(n.created_at).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
