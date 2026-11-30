/**
 * @file tests/itinerary-order.test.ts
 * @brief Unit tests for itinerary start time validation, sorting, and untimed event reordering.
 */

import { describe, expect, it } from 'vitest'
import {
  getNextItineraryOrder,
  isValidStartTime,
  normalizeStartTime,
  reorderUntimedDayPinIds,
  sortDayPins,
} from '@/services/itinerary-order'
import type { Pin } from '@/types/map'

function makePin(overrides: Partial<Pin> & { id: string }): Pin {
  return {
    tripId: 'trip-1',
    name: overrides.id,
    category: 'visit',
    lat: 38.7,
    lng: -9.1,
    proposedBy: 'org@planit.app',
    createdAt: '2026-11-01T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
    ...overrides,
  }
}

describe('itinerary-order helpers', () => {
  it('validates and normalizes 24-hour HH:MM start times', () => {
    expect(isValidStartTime('00:00')).toBe(true)
    expect(isValidStartTime('09:30')).toBe(true)
    expect(isValidStartTime('23:59')).toBe(true)
    expect(isValidStartTime('24:00')).toBe(false)
    expect(isValidStartTime('9:30')).toBe(false)
    expect(isValidStartTime('12:60')).toBe(false)

    expect(normalizeStartTime(' 09:30:00 ')).toBe('09:30')
    expect(normalizeStartTime(null)).toBeNull()
    expect(normalizeStartTime('invalid')).toBeNull()
  })

  it('sorts timed events chronologically before untimed events ordered by itineraryOrder', () => {
    const pins: Pin[] = [
      makePin({ id: 'u2', itineraryOrder: 1, startTime: null }),
      makePin({ id: 't2', startTime: '14:30', itineraryOrder: 0 }),
      makePin({ id: 'u1', itineraryOrder: 0, startTime: null }),
      makePin({ id: 't1', startTime: '08:45', itineraryOrder: 5 }),
      makePin({ id: 'u3', itineraryOrder: null, createdAt: '2026-11-02T00:00:00Z' }),
    ]

    expect(sortDayPins(pins).map((p) => p.id)).toEqual(['t1', 't2', 'u1', 'u2', 'u3'])
  })

  it('breaks ties by itineraryOrder, createdAt, and id', () => {
    const pins: Pin[] = [
      makePin({ id: 'b', startTime: '10:00', itineraryOrder: 0, createdAt: '2026-11-01T00:00:00Z' }),
      makePin({ id: 'a', startTime: '10:00', itineraryOrder: 0, createdAt: '2026-11-01T00:00:00Z' }),
      makePin({ id: 'c', startTime: null, itineraryOrder: null, createdAt: '2026-11-01T00:00:00Z' }),
      makePin({ id: 'd', startTime: null, itineraryOrder: null, createdAt: '2026-11-02T00:00:00Z' }),
    ]

    expect(sortDayPins(pins).map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('computes the next itineraryOrder index', () => {
    expect(getNextItineraryOrder([])).toBe(0)
    expect(
      getNextItineraryOrder([
        makePin({ id: 'a', itineraryOrder: 0 }),
        makePin({ id: 'b', itineraryOrder: 3 }),
      ])
    ).toBe(4)
  })

  it('reorders untimed pins within a day and ignores invalid moves', () => {
    const dayPins: Pin[] = [
      makePin({ id: 'timed', startTime: '09:00', itineraryOrder: 0 }),
      makePin({ id: 'u1', itineraryOrder: 0 }),
      makePin({ id: 'u2', itineraryOrder: 1 }),
      makePin({ id: 'u3', itineraryOrder: 2 }),
    ]

    expect(reorderUntimedDayPinIds(dayPins, 'u3', 'u1')).toEqual(['u3', 'u1', 'u2'])
    expect(reorderUntimedDayPinIds(dayPins, 'u1', 'u3')).toEqual(['u2', 'u3', 'u1'])
    expect(reorderUntimedDayPinIds(dayPins, 'u1', 'u1')).toBeNull()
    expect(reorderUntimedDayPinIds(dayPins, 'timed', 'u1')).toBeNull()
    expect(reorderUntimedDayPinIds(dayPins, '', 'u1')).toBeNull()
  })
})
