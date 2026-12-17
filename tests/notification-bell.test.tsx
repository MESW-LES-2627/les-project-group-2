import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import * as actions from '@/app/notifications/actions'
import * as navigation from 'next/navigation'

vi.mock('@/app/notifications/actions', () => ({
  getMyNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}))

const notification = {
  id: 'notification-1',
  tripId: 'trip-1',
  kind: 'pin_proposed' as const,
  message: 'A new pin was proposed: Park',
  createdAt: '2026-12-15T10:00:00Z',
  readAt: null,
}

describe('NotificationBell', () => {
  const push = vi.fn()

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows the unread count and marks a notification read before navigating', async () => {
    vi.mocked(navigation.useRouter).mockReturnValue({ push } as never)
    vi.mocked(actions.getMyNotifications).mockResolvedValue({
      notifications: [notification],
      unreadCount: 1,
    })
    vi.mocked(actions.markNotificationRead).mockResolvedValue({ success: true })

    render(<NotificationBell />)
    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' })

    fireEvent.click(bell)
    fireEvent.click(await screen.findByRole('button', { name: /A new pin was proposed: Park/ }))

    await waitFor(() => {
      expect(actions.markNotificationRead).toHaveBeenCalledWith('notification-1')
      expect(push).toHaveBeenCalledWith('/trips/trip-1/map')
    })
    expect(screen.getByRole('button', { name: 'Notifications, 0 unread' })).toBeTruthy()
  })

  it('does not navigate if marking the notification read fails', async () => {
    vi.mocked(navigation.useRouter).mockReturnValue({ push } as never)
    vi.mocked(actions.getMyNotifications).mockResolvedValue({
      notifications: [notification],
      unreadCount: 1,
    })
    vi.mocked(actions.markNotificationRead).mockResolvedValue({ error: 'Could not update.' })

    render(<NotificationBell />)
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    fireEvent.click(await screen.findByRole('button', { name: /A new pin was proposed: Park/ }))

    expect((await screen.findByRole('alert')).textContent).toContain('Could not update.')
    expect(push).not.toHaveBeenCalled()
  })

  it('lets members load notifications older than the first page', async () => {
    vi.mocked(navigation.useRouter).mockReturnValue({ push } as never)
    vi.mocked(actions.getMyNotifications)
      .mockResolvedValueOnce({
        notifications: [notification],
        unreadCount: 1,
        hasMore: true,
        nextOffset: 30,
      })
      .mockResolvedValueOnce({
        notifications: [{ ...notification, id: 'older-notification', message: 'Older update' }],
        unreadCount: 1,
        hasMore: false,
        nextOffset: 31,
      })

    render(<NotificationBell />)
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    fireEvent.click(screen.getByRole('button', { name: 'Load older notifications' }))

    expect(await screen.findByText('Older update')).toBeTruthy()
    expect(actions.getMyNotifications).toHaveBeenLastCalledWith(30)
  })
})
