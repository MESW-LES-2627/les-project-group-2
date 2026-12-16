'use server'

import { createClient } from '@/utils/supabase/server'

export type TripNotificationKind = 'pin_proposed' | 'dates_locked' | 'payment_received'

const NOTIFICATION_PAGE_SIZE = 30

export interface TripNotification {
  id: string
  tripId: string
  kind: TripNotificationKind
  message: string
  createdAt: string
  readAt: string | null
}

export type LoadNotificationsResult = {
  notifications?: TripNotification[]
  unreadCount?: number
  hasMore?: boolean
  nextOffset?: number
  error?: string
}

export type MarkNotificationReadResult = {
  success?: boolean
  error?: string
}

export async function getMyNotifications(offset = 0): Promise<LoadNotificationsResult> {
  if (!Number.isSafeInteger(offset) || offset < 0) {
    return { error: 'Notification offset is invalid.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  const [notificationsResult, unreadResult] = await Promise.all([
    supabase
      .from('trip_notifications')
      .select('id, trip_id, kind, message, created_at, read_at')
      .order('created_at', { ascending: false })
      .range(offset, offset + NOTIFICATION_PAGE_SIZE),
    supabase
      .from('trip_notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null),
  ])

  const queryError = notificationsResult.error ?? unreadResult.error
  if (queryError) {
    console.error('Error loading notifications:', queryError)
    return { error: 'Failed to load notifications.' }
  }

  const rows = notificationsResult.data ?? []
  const notifications = rows.slice(0, NOTIFICATION_PAGE_SIZE).map((notification) => ({
      id: notification.id,
      tripId: notification.trip_id,
      kind: notification.kind as TripNotificationKind,
      message: notification.message,
      createdAt: notification.created_at,
      readAt: notification.read_at,
    }))

  return {
    notifications,
    unreadCount: unreadResult.count ?? 0,
    hasMore: rows.length > NOTIFICATION_PAGE_SIZE,
    nextOffset: offset + notifications.length,
  }
}

export async function markNotificationRead(
  notificationId: string
): Promise<MarkNotificationReadResult> {
  if (!notificationId) {
    return { error: 'Notification ID is required.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  const { data, error } = await supabase
    .from('trip_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('recipient_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Error marking notification as read:', error)
    return { error: 'Failed to mark notification as read.' }
  }
  if (!data) {
    return { error: 'Notification not found.' }
  }

  return { success: true }
}
