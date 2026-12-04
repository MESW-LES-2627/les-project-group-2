/**
 * @file tests/itinerary-actions.test.ts
 * @brief Unit tests for itinerary server actions (getTripItineraryDays and assignPinToItineraryDayAction).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getTripItineraryDays,
  assignPinToItineraryDayAction,
  setPinStartTimeAction,
  reorderItineraryDayPinsAction,
} from '@/app/trips/actions/itinerary'
import * as supabaseServer from '@/utils/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('getTripItineraryDays', () => {
  let query: {
    select: ReturnType<typeof vi.fn>
    eq: ReturnType<typeof vi.fn>
    order: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    vi.clearAllMocks()
    query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      from: vi.fn(() => query),
    } as unknown as SupabaseClient)
  })

  it('returns an empty array when no trip ID is provided', async () => {
    await expect(getTripItineraryDays('')).resolves.toEqual([])
    expect(supabaseServer.createClient).not.toHaveBeenCalled()
  })

  it('returns ordered itinerary days for a trip', async () => {
    query.order.mockResolvedValue({
      data: [
        { id: 'day-1', day: '2026-07-01' },
        { id: 'day-2', day: '2026-07-02' },
      ],
      error: null,
    })

    const days = await getTripItineraryDays('trip-1')
    expect(days).toEqual([
      { id: 'day-1', day: '2026-07-01' },
      { id: 'day-2', day: '2026-07-02' },
    ])
  })

  it('returns an empty array when the query fails', async () => {
    query.order.mockResolvedValue({ data: null, error: { message: 'db error' } })
    await expect(getTripItineraryDays('trip-1')).resolves.toEqual([])
  })
})

describe('assignPinToItineraryDayAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requires tripId and pinId', async () => {
    const res = await assignPinToItineraryDayAction('', 'pin-1', 'day-1')
    expect(res.error).toBe('Trip ID and Pin ID are required.')
  })

  it('requires authentication', async () => {
    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
    } as unknown as SupabaseClient)

    const res = await assignPinToItineraryDayAction('trip-1', 'pin-1', 'day-1')
    expect(res.error).toBe('Authentication required.')
  })

  it('rejects non-organizer users', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'member-2' } },
          error: null,
        }),
      },
      from: vi.fn(() => tripQuery),
    } as unknown as SupabaseClient)

    const res = await assignPinToItineraryDayAction('trip-1', 'pin-1', 'day-1')
    expect(res.error).toBe('Only the trip organizer can update the itinerary.')
  })

  it('rejects when target itinerary day does not belong to the trip', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const dayQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'organizer-1' } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => (table === 'trips' ? tripQuery : dayQuery)),
    } as unknown as SupabaseClient)

    const res = await assignPinToItineraryDayAction('trip-1', 'pin-1', 'day-missing')
    expect(res.error).toBe('Itinerary day not found for this trip.')
  })

  it('assigns a confirmed pin to an itinerary day for the organizer', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const dayQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'day-1' }, error: null }),
    }
    const pinUpdateQuery = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [{ id: 'pin-1' }], error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'organizer-1' } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => {
        if (table === 'trips') return tripQuery
        if (table === 'trip_itinerary_days') return dayQuery
        return pinUpdateQuery
      }),
    } as unknown as SupabaseClient)

    const res = await assignPinToItineraryDayAction('trip-1', 'pin-1', 'day-1')
    expect(res).toEqual({ success: true })
    expect(pinUpdateQuery.update).toHaveBeenCalledWith({ itinerary_day_id: 'day-1' })
  })

  it('returns error when trip is not found or pin update fails', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }
    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'organizer-1' } },
          error: null,
        }),
      },
      from: vi.fn(() => tripQuery),
    } as unknown as SupabaseClient)

    const missingTrip = await assignPinToItineraryDayAction('trip-1', 'pin-1', null)
    expect(missingTrip.error).toBe('Trip not found.')

    const foundTripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const failingUpdateQuery = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [], error: null }),
    }
    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'organizer-1' } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => (table === 'trips' ? foundTripQuery : failingUpdateQuery)),
    } as unknown as SupabaseClient)

    const failedUpdate = await assignPinToItineraryDayAction('trip-1', 'pin-1', null)
    expect(failedUpdate.error).toBe('Failed to update itinerary.')
  })

  it('unassigns a confirmed pin when itineraryDayId is null', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const pinUpdateQuery = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [{ id: 'pin-1' }], error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'organizer-1' } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => (table === 'trips' ? tripQuery : pinUpdateQuery)),
    } as unknown as SupabaseClient)

    const res = await assignPinToItineraryDayAction('trip-1', 'pin-1', null)
    expect(res).toEqual({ success: true })
    expect(pinUpdateQuery.update).toHaveBeenCalledWith({ itinerary_day_id: null })
  })
})

describe('setPinStartTimeAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('validates inputs and HH:MM format', async () => {
    await expect(setPinStartTimeAction('', 'pin-1', '09:00')).resolves.toEqual({
      error: 'Trip ID and Pin ID are required.',
    })
    await expect(setPinStartTimeAction('trip-1', 'pin-1', '25:00')).resolves.toEqual({
      error: 'Start time must be in HH:MM format.',
    })
  })

  it('requires the pin to be assigned to an itinerary day', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const pinLookup = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'pin-1', itinerary_day_id: null },
        error: null,
      }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'organizer-1' } }, error: null }),
      },
      from: vi.fn((table: string) => (table === 'trips' ? tripQuery : pinLookup)),
    } as unknown as SupabaseClient)

    const res = await setPinStartTimeAction('trip-1', 'pin-1', '09:00')
    expect(res).toEqual({ error: 'Pin must be assigned to an itinerary day.' })
  })

  it('updates and clears start time for an assigned pin', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    let callIndex = 0
    const pinLookup = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'pin-1', itinerary_day_id: 'day-1' },
        error: null,
      }),
    }
    const pinUpdate = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [{ id: 'pin-1' }], error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'organizer-1' } }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'trips') return tripQuery
        callIndex += 1
        return callIndex % 2 === 1 ? pinLookup : pinUpdate
      }),
    } as unknown as SupabaseClient)

    const setRes = await setPinStartTimeAction('trip-1', 'pin-1', '09:30')
    expect(setRes).toEqual({ success: true })
    expect(pinUpdate.update).toHaveBeenCalledWith({ start_time: '09:30' })

    const clearRes = await setPinStartTimeAction('trip-1', 'pin-1', null)
    expect(clearRes).toEqual({ success: true })
    expect(pinUpdate.update).toHaveBeenCalledWith({ start_time: null })
  })
})

describe('reorderItineraryDayPinsAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('validates arguments and rejects duplicate pin IDs', async () => {
    await expect(reorderItineraryDayPinsAction('', 'day-1', ['pin-1'])).resolves.toEqual({
      error: 'Trip ID, day ID, and pin order are required.',
    })
    await expect(reorderItineraryDayPinsAction('trip-1', 'day-1', ['pin-1', 'pin-1'])).resolves.toEqual({
      error: 'Duplicate pin IDs are not allowed.',
    })
  })

  it('updates itinerary_order sequentially for the organizer', async () => {
    const tripQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'trip-1', organizer_id: 'organizer-1' },
        error: null,
      }),
    }
    const dayQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'day-1' }, error: null }),
    }
    const updateCalls: Array<Record<string, unknown>> = []
    const pinUpdate = {
      update: vi.fn((payload: Record<string, unknown>) => {
        updateCalls.push(payload)
        return pinUpdate
      }),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [{ id: 'ok' }], error: null }),
    }

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'organizer-1' } }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'trips') return tripQuery
        if (table === 'trip_itinerary_days') return dayQuery
        return pinUpdate
      }),
    } as unknown as SupabaseClient)

    const res = await reorderItineraryDayPinsAction('trip-1', 'day-1', ['pin-2', 'pin-1'])
    expect(res).toEqual({ success: true })
    expect(updateCalls).toEqual([{ itinerary_order: 0 }, { itinerary_order: 1 }])
  })
})
