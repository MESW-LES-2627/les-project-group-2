import { beforeEach, describe, expect, it, vi } from 'vitest'
import { revalidatePath } from 'next/cache'
import { saveMemberPreferences } from '@/app/trips/actions/member-preferences'
import { createClient } from '@/utils/supabase/server'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/utils/supabase/server', () => ({ createClient: vi.fn() }))

const getUser = vi.fn()
const upsert = vi.fn()
const from = vi.fn()

function submission(minimum = '0', maximum = '250,50', activities = ['food', 'visit']) {
  const data = new FormData()
  data.set('minimum', minimum)
  data.set('maximum', maximum)
  activities.forEach((value) => data.append('activities', value))
  return data
}

describe('saveMemberPreferences', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(createClient).mockResolvedValue({ auth: { getUser }, from } as never)
    getUser.mockResolvedValue({ data: { user: { id: 'member-id' } }, error: null })
    from.mockReturnValue({ upsert })
    upsert.mockResolvedValue({ error: null })
  })

  it('upserts the authenticated member’s preferences in cents and refreshes the overview', async () => {
    const data = submission('0', '250,50', ['food', 'visit', 'food'])
    data.set('user_id', 'another-member')
    expect(await saveMemberPreferences('trip-id', data)).toEqual({ success: true })
    expect(from).toHaveBeenCalledWith('trip_member_preferences')
    expect(upsert).toHaveBeenCalledWith({
      trip_id: 'trip-id',
      user_id: 'member-id',
      budget_min_cents: 0,
      budget_max_cents: 25050,
      activity_categories: ['food', 'visit'],
    }, { onConflict: 'trip_id,user_id' })
    expect(revalidatePath).toHaveBeenCalledWith('/trips/trip-id')
  })

  it.each([
    submission('', '100'),
    submission('-1', '100'),
    submission('1.001', '100'),
    submission('200', '100'),
    submission('0', '21474836.48'),
    submission('0', '100', []),
    submission('0', '100', ['meeting_point']),
    new FormData(),
  ])('rejects invalid input before accessing the database', async (data) => {
    expect(await saveMemberPreferences('trip-id', data)).toHaveProperty('error')
    expect(createClient).not.toHaveBeenCalled()
  })

  it('requires a signed-in user', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect(await saveMemberPreferences('trip-id', submission())).toEqual({ error: 'Authentication required.' })
    expect(upsert).not.toHaveBeenCalled()
  })

  it('reports the database membership restriction', async () => {
    upsert.mockResolvedValue({ error: { code: '42501' } })
    expect(await saveMemberPreferences('trip-id', submission()))
      .toEqual({ error: 'Only trip members can save their preferences.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('reports a storage failure without refreshing the overview', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      upsert.mockResolvedValue({ error: { code: '08006' } })
      expect(await saveMemberPreferences('trip-id', submission()))
        .toEqual({ error: 'Could not save your preferences. Please try again.' })
      expect(revalidatePath).not.toHaveBeenCalled()
    } finally {
      logError.mockRestore()
    }
  })
})
