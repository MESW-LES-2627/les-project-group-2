/**
 * @file services/itinerary-order.ts
 * @brief Helpers for validating start times, sorting events within a day, and reordering untimed events.
 */

import type { Pin } from '@/types/map'

const START_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * @brief Validates whether a string is a 24-hour HH:MM start time.
 * @param value Candidate time string.
 * @return True when formatted as HH:MM (00:00 through 23:59), false otherwise.
 */
export function isValidStartTime(value: string): boolean {
  return START_TIME_REGEX.test(value)
}

/**
 * @brief Normalizes an optional start time string to HH:MM or null.
 * @param value Raw start time value.
 * @return Normalized HH:MM string if valid, otherwise null.
 */
export function normalizeStartTime(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  const match = /^([01]\d|2[0-3]):[0-5]\d/.exec(trimmed)
  if (!match) return null
  return match[0]
}

function compareStartTimes(aTime: string | null, bTime: string | null): number {
  if (aTime && bTime) return aTime.localeCompare(bTime)
  if (aTime) return -1
  if (bTime) return 1
  return 0
}

function comparePinTieBreakers(a: Pin, b: Pin): number {
  const aOrder = a.itineraryOrder ?? Number.MAX_SAFE_INTEGER
  const bOrder = b.itineraryOrder ?? Number.MAX_SAFE_INTEGER
  if (aOrder !== bOrder) return aOrder - bOrder

  const createdCmp = (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
  if (createdCmp !== 0) return createdCmp

  return a.id.localeCompare(b.id)
}

/**
 * @brief Sorts pins assigned to a single day: timed events first by startTime ascending, then untimed events by itineraryOrder.
 * @param dayPins Pins belonging to a single itinerary day.
 * @return A new sorted array of pins.
 */
export function sortDayPins(dayPins: Pin[]): Pin[] {
  return [...dayPins].sort((a, b) => {
    const timeCmp = compareStartTimes(
      normalizeStartTime(a.startTime),
      normalizeStartTime(b.startTime)
    )
    if (timeCmp !== 0) return timeCmp
    return comparePinTieBreakers(a, b)
  })
}

/**
 * @brief Computes the next sequential itineraryOrder value for untimed pins in a day.
 * @param dayPins Existing pins currently assigned to the target day.
 * @return Non-negative integer order index at the end of the day's untimed list.
 */
export function getNextItineraryOrder(dayPins: Pin[]): number {
  let maxOrder = -1
  for (const pin of dayPins) {
    if (typeof pin.itineraryOrder === 'number' && pin.itineraryOrder > maxOrder) {
      maxOrder = pin.itineraryOrder
    }
  }
  return maxOrder + 1
}

/**
 * @brief Reorders untimed pins within a day by moving draggedPinId to targetPinId's position.
 * @param dayPins All pins currently assigned to the day.
 * @param draggedPinId ID of the untimed pin being dragged.
 * @param targetPinId ID of the untimed pin where the card is dropped.
 * @return Ordered list of untimed pin IDs after the move, or null if the move is invalid/no-op.
 */
export function reorderUntimedDayPinIds(
  dayPins: Pin[],
  draggedPinId: string,
  targetPinId: string
): string[] | null {
  if (!draggedPinId || !targetPinId || draggedPinId === targetPinId) {
    return null
  }

  const untimed = sortDayPins(dayPins).filter((pin) => !normalizeStartTime(pin.startTime))
  const fromIndex = untimed.findIndex((pin) => pin.id === draggedPinId)
  const toIndex = untimed.findIndex((pin) => pin.id === targetPinId)

  if (fromIndex === -1 || toIndex === -1) {
    return null
  }

  const next = [...untimed]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)

  return next.map((pin) => pin.id)
}
