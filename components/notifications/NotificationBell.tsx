'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import {
  getMyNotifications,
  markNotificationRead,
  type TripNotification,
} from '@/app/notifications/actions'

interface NotificationBellProps {
  variant?: 'dark' | 'light'
}

export function NotificationBell({ variant = 'light' }: NotificationBellProps) {
  const router = useRouter()
  const [notifications, setNotifications] = useState<TripNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [nextOffset, setNextOffset] = useState(0)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const refresh = async () => {
      try {
        const result = await getMyNotifications()
        if (!active) return
        if (result.error) {
          setError(result.error)
          return
        }

        const latest = result.notifications ?? []
        setNotifications((current) => {
          const latestIds = new Set(latest.map((notification) => notification.id))
          return [...latest, ...current.filter((notification) => !latestIds.has(notification.id))]
        })
        setUnreadCount(result.unreadCount ?? 0)
        setHasMore(result.hasMore ?? false)
        setNextOffset((current) => Math.max(current, result.nextOffset ?? 0))
        setError(null)
      } catch (loadError) {
        console.error('Unexpected error loading notifications:', loadError)
        if (active) setError('Failed to load notifications.')
      }
    }

    void refresh()
    const intervalId = window.setInterval(() => void refresh(), 30_000)
    window.addEventListener('focus', refresh)

    return () => {
      active = false
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const loadOlderNotifications = async () => {
    setIsLoadingOlder(true)
    setError(null)
    try {
      const result = await getMyNotifications(nextOffset)
      if (result.error) {
        setError(result.error)
        return
      }

      const older = result.notifications ?? []
      setNotifications((current) => {
        const currentIds = new Set(current.map((notification) => notification.id))
        return [...current, ...older.filter((notification) => !currentIds.has(notification.id))]
      })
      setHasMore(result.hasMore ?? false)
      setNextOffset(result.nextOffset ?? nextOffset)
    } catch (loadError) {
      console.error('Unexpected error loading older notifications:', loadError)
      setError('Failed to load older notifications.')
    } finally {
      setIsLoadingOlder(false)
    }
  }

  const handleNotificationClick = async (notification: TripNotification) => {
    setPendingId(notification.id)
    setError(null)
    try {
      const result = await markNotificationRead(notification.id)
      if (result.error) {
        setError(result.error)
        return
      }

      if (!notification.readAt) {
        setUnreadCount((count) => Math.max(0, count - 1))
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
          )
        )
      }

      setIsOpen(false)
      router.push(
        notification.kind === 'pin_proposed'
          ? `/trips/${notification.tripId}/map`
          : `/trips/${notification.tripId}`
      )
    } catch (markError) {
      console.error('Unexpected error marking notification as read:', markError)
      setError('Failed to mark notification as read.')
    } finally {
      setPendingId(null)
    }
  }

  const buttonClass =
    variant === 'dark'
      ? 'border-white/10 bg-slate-900/85 text-white hover:bg-slate-800'
      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'

  return (
    <div className="relative pointer-events-auto">
      <button
        type="button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg backdrop-blur-md transition-colors ${buttonClass}`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-12 z-[1000] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-xl"
        >
          <h2 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold">
            Notifications
          </h2>
          {error && (
            <p role="alert" className="px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">
              You have no notifications.
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    disabled={pendingId !== null}
                    onClick={() => void handleNotificationClick(notification)}
                    className={`w-full border-b border-gray-100 px-4 py-3 text-left text-sm transition hover:bg-blue-50 disabled:opacity-60 ${
                      notification.readAt ? 'text-gray-600' : 'bg-blue-50/60 font-medium'
                    }`}
                  >
                    <span className="block">{notification.message}</span>
                    <time
                      dateTime={notification.createdAt}
                      className="mt-1 block text-xs font-normal text-gray-400"
                    >
                      {new Date(notification.createdAt).toLocaleString()}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hasMore && (
            <button
              type="button"
              disabled={isLoadingOlder}
              onClick={() => void loadOlderNotifications()}
              className="w-full px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-60"
            >
              {isLoadingOlder ? 'Loading…' : 'Load older notifications'}
            </button>
          )}
        </section>
      )}
    </div>
  )
}
