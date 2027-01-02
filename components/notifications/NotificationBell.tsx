'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import {
  getMyNotifications,
  markNotificationRead,
  type TripNotification,
} from '@/app/notifications/actions'
import { MODAL_ANIMATION_MS } from '@/components/ui/Modal'

interface NotificationBellProps {
  variant?: 'dark' | 'light'
}

const NOTIFICATION_STYLES = {
  dark: {
    button: 'border-white/10 bg-slate-900/95 text-white shadow-2xl hover:bg-slate-800',
    panel: 'border-white/10 bg-slate-900/95 text-white shadow-2xl backdrop-blur-md',
    divider: 'border-white/10',
    error: 'text-rose-400',
    muted: 'text-slate-400',
    itemHover: 'hover:bg-white/[0.06]',
    unread: 'bg-white/[0.06] font-medium text-white',
    read: 'text-slate-300',
    loadOlder: 'text-sky-300 hover:bg-white/[0.06]',
  },
  light: {
    button: 'border-gray-200 bg-white text-gray-700 shadow-lg hover:bg-gray-50',
    panel: 'border-gray-200 bg-white text-gray-900 shadow-xl',
    divider: 'border-gray-100',
    error: 'text-red-700',
    muted: 'text-gray-500',
    itemHover: 'hover:bg-blue-50',
    unread: 'bg-blue-50/60 font-medium text-gray-900',
    read: 'text-gray-600',
    loadOlder: 'text-blue-700 hover:bg-blue-50',
  },
} as const

type PanelPhase = 'open' | 'closing' | 'closed'
type NotificationStyles = (typeof NOTIFICATION_STYLES)[keyof typeof NOTIFICATION_STYLES]

interface NotificationPanelProps {
  phase: PanelPhase
  styles: NotificationStyles
  notifications: TripNotification[]
  error: string | null
  hasMore: boolean
  isLoadingOlder: boolean
  pendingId: string | null
  onNotificationClick: (notification: TripNotification) => void
  onLoadOlder: () => void
}

function NotificationPanel({
  phase,
  styles,
  notifications,
  error,
  hasMore,
  isLoadingOlder,
  pendingId,
  onNotificationClick,
  onLoadOlder,
}: NotificationPanelProps) {
  if (phase === 'closed') return null

  const isClosing = phase === 'closing'

  return (
    <section
      aria-label="Notifications"
      aria-hidden={isClosing ? true : undefined}
      data-state={isClosing ? 'closing' : 'open'}
      className={`modal-panel absolute right-0 top-12 z-[1000] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border ${styles.panel} ${
        isClosing ? 'modal-panel-exit pointer-events-none' : 'modal-panel-enter'
      }`}
    >
      <h2 className={`border-b px-4 py-3 text-sm font-semibold ${styles.divider}`}>
        Notifications
      </h2>
      {error && (
        <p role="alert" className={`px-4 py-3 text-sm ${styles.error}`}>
          {error}
        </p>
      )}
      {notifications.length === 0 ? (
        <p className={`px-4 py-6 text-center text-sm ${styles.muted}`}>
          You have no notifications.
        </p>
      ) : (
        <ul className="trips-panel-scroll max-h-96 overflow-y-auto">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <button
                type="button"
                disabled={pendingId !== null}
                onClick={() => onNotificationClick(notification)}
                className={`w-full border-b px-4 py-3 text-left text-sm transition disabled:opacity-60 ${styles.divider} ${styles.itemHover} ${
                  notification.readAt ? styles.read : styles.unread
                }`}
              >
                <span className="block">{notification.message}</span>
                <time
                  dateTime={notification.createdAt}
                  className={`mt-1 block text-xs font-normal ${styles.muted}`}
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
          onClick={onLoadOlder}
          className={`w-full px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${styles.loadOlder}`}
        >
          {isLoadingOlder ? 'Loading…' : 'Load older notifications'}
        </button>
      )}
    </section>
  )
}

export function NotificationBell({ variant = 'light' }: NotificationBellProps) {
  const router = useRouter()
  const [notifications, setNotifications] = useState<TripNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [nextOffset, setNextOffset] = useState(0)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [panelPhase, setPanelPhase] = useState<PanelPhase>('closed')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isOpen = panelPhase === 'open'

  useEffect(() => {
    if (panelPhase !== 'closing') return

    const timeoutId = window.setTimeout(() => setPanelPhase('closed'), MODAL_ANIMATION_MS)
    return () => window.clearTimeout(timeoutId)
  }, [panelPhase])

  const togglePanel = () => {
    setPanelPhase((phase) => (phase === 'open' ? 'closing' : 'open'))
  }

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

      setPanelPhase('closing')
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

  const styles = NOTIFICATION_STYLES[variant]

  return (
    <div className="relative pointer-events-auto">
      <button
        type="button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={togglePanel}
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md transition-colors ${styles.button}`}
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

      <NotificationPanel
        phase={panelPhase}
        styles={styles}
        notifications={notifications}
        error={error}
        hasMore={hasMore}
        isLoadingOlder={isLoadingOlder}
        pendingId={pendingId}
        onNotificationClick={(notification) => void handleNotificationClick(notification)}
        onLoadOlder={() => void loadOlderNotifications()}
      />
    </div>
  )
}
