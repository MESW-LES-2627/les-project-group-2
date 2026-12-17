import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMyNotifications, markNotificationRead } from '@/app/notifications/actions'
import * as supabaseServer from '@/utils/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}))

describe('notification server actions', () => {
  let getUser: ReturnType<typeof vi.fn>
  let listQuery: Record<string, ReturnType<typeof vi.fn>>
  let countQuery: Record<string, ReturnType<typeof vi.fn>>
  let updateQuery: Record<string, ReturnType<typeof vi.fn>>
  let from: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    getUser = vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
    listQuery = {
      select: vi.fn(),
      order: vi.fn(),
      range: vi.fn(),
    }
    countQuery = {
      select: vi.fn(),
      is: vi.fn(),
    }
    updateQuery = {
      update: vi.fn(),
      eq: vi.fn(),
      select: vi.fn(),
      maybeSingle: vi.fn(),
    }
    listQuery.select.mockReturnValue(listQuery)
    listQuery.order.mockReturnValue(listQuery)
    listQuery.range.mockResolvedValue({
      data: [
        {
          id: 'notification-1',
          trip_id: 'trip-1',
          kind: 'pin_proposed',
          message: 'A new pin was proposed: Park',
          created_at: '2026-12-15T10:00:00Z',
          read_at: null,
        },
      ],
      error: null,
    })
    countQuery.select.mockReturnValue(countQuery)
    countQuery.is.mockResolvedValue({ count: 2, error: null })
    updateQuery.update.mockReturnValue(updateQuery)
    updateQuery.eq.mockReturnValue(updateQuery)
    updateQuery.select.mockReturnValue(updateQuery)
    updateQuery.maybeSingle.mockResolvedValue({ data: { id: 'notification-1' }, error: null })
    from = vi.fn().mockReturnValueOnce(listQuery).mockReturnValueOnce(countQuery)
    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: { getUser },
      from,
    } as unknown as SupabaseClient)
  })

  it('loads the latest notifications and the complete unread count', async () => {
    const result = await getMyNotifications()

    expect(result).toEqual({
      notifications: [
        {
          id: 'notification-1',
          tripId: 'trip-1',
          kind: 'pin_proposed',
          message: 'A new pin was proposed: Park',
          createdAt: '2026-12-15T10:00:00Z',
          readAt: null,
        },
      ],
      unreadCount: 2,
      hasMore: false,
      nextOffset: 1,
    })
  })

  it('indicates when older notifications can be loaded', async () => {
    listQuery.range.mockResolvedValueOnce({
      data: Array.from({ length: 31 }, (_, index) => ({
        id: `notification-${index}`,
        trip_id: 'trip-1',
        kind: 'dates_locked',
        message: 'Dates have been locked.',
        created_at: '2026-12-15T10:00:00Z',
        read_at: null,
      })),
      error: null,
    })

    const result = await getMyNotifications()

    expect(result.notifications).toHaveLength(30)
    expect(result.hasMore).toBe(true)
    expect(result.nextOffset).toBe(30)
  })

  it('requires authentication before reading notifications', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    await expect(getMyNotifications()).resolves.toEqual({ error: 'Authentication required.' })
  })

  it('marks only a notification belonging to the current user as read', async () => {
    from.mockReset().mockReturnValueOnce(updateQuery)

    await expect(markNotificationRead('notification-1')).resolves.toEqual({ success: true })

    expect(updateQuery.update).toHaveBeenCalledWith({ read_at: expect.any(String) })
    expect(updateQuery.eq).toHaveBeenNthCalledWith(1, 'id', 'notification-1')
    expect(updateQuery.eq).toHaveBeenNthCalledWith(2, 'recipient_id', 'user-1')
  })

  it('reports when the notification does not belong to the current user', async () => {
    from.mockReset().mockReturnValueOnce(updateQuery)
    updateQuery.maybeSingle.mockResolvedValueOnce({ data: null, error: null })

    await expect(markNotificationRead('other-user-notification')).resolves.toEqual({
      error: 'Notification not found.',
    })
  })
})
