'use server'

/**
 * @file app/trips/actions/itinerary.ts
 * @brief Server actions for loading itinerary days, assigning pins, setting start times, and reordering events.
 */

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { isValidStartTime } from '@/services/itinerary-order'
import type { ItineraryDay } from '@/types/map'

export interface ItineraryAssignmentResult {
  success?: boolean
  error?: string
}

/**
 * @brief Fetches the locked itinerary days for a trip, ordered chronologically.
 * @param tripId The unique identifier of the trip.
 * @return Array of ItineraryDay objects, or an empty array if dates are not locked.
 */
export async function getTripItineraryDays(tripId: string): Promise<ItineraryDay[]> {
  if (!tripId) {
    return []
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('trip_itinerary_days')
      .select('id, day')
      .eq('trip_id', tripId)
      .order('day', { ascending: true })

    if (error) {
      console.error('Error loading trip itinerary days:', error)
      return []
    }

    return Array.isArray(data)
      ? data.map((row) => ({ id: String(row.id), day: String(row.day) }))
      : []
  } catch (error) {
    console.error('Unexpected error loading trip itinerary days:', error)
    return []
  }
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

async function verifyOrganizer(
  supabase: SupabaseClient,
  tripId: string,
  userId: string
): Promise<string | null> {
  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('id, organizer_id')
    .eq('id', tripId)
    .maybeSingle()

  if (tripError || !trip) return 'Trip not found.'
  if (trip.organizer_id !== userId) return 'Only the trip organizer can update the itinerary.'
  return null
}

async function authorizeItineraryOrganizer(
  tripId: string
): Promise<{ supabase?: SupabaseClient; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  const organizerError = await verifyOrganizer(supabase, tripId, user.id)
  if (organizerError) {
    return { error: organizerError }
  }

  return { supabase }
}

async function verifyItineraryDay(
  supabase: SupabaseClient,
  tripId: string,
  itineraryDayId: string | null
): Promise<string | null> {
  if (itineraryDayId === null) return null

  const { data: dayRow, error: dayError } = await supabase
    .from('trip_itinerary_days')
    .select('id')
    .eq('id', itineraryDayId)
    .eq('trip_id', tripId)
    .maybeSingle()

  if (dayError || !dayRow) return 'Itinerary day not found for this trip.'
  return null
}

/**
 * @brief Assigns a confirmed pin to a locked itinerary day, or moves it back to Unassigned (null).
 * Only the trip organizer is authorized to perform this operation.
 * @param tripId The unique identifier of the trip.
 * @param pinId The unique identifier of the confirmed pin.
 * @param itineraryDayId The target itinerary day ID, or null to unassign.
 * @param itineraryOrder Optional order index within the target day.
 * @return ItineraryAssignmentResult with success flag or error message.
 */
export async function assignPinToItineraryDayAction(
  tripId: string,
  pinId: string,
  itineraryDayId: string | null,
  itineraryOrder?: number | null
): Promise<ItineraryAssignmentResult> {
  if (!tripId || !pinId) {
    return { error: 'Trip ID and Pin ID are required.' }
  }

  const auth = await authorizeItineraryOrganizer(tripId)
  if (auth.error || !auth.supabase) {
    return { error: auth.error }
  }

  const dayError = await verifyItineraryDay(auth.supabase, tripId, itineraryDayId)
  if (dayError) return { error: dayError }

  const updatePayload: {
    itinerary_day_id: string | null
    itinerary_order?: number | null
  } = { itinerary_day_id: itineraryDayId }

  if (itineraryOrder !== undefined) {
    updatePayload.itinerary_order = itineraryOrder
  }

  const { data, error } = await auth.supabase
    .from('pins')
    .update(updatePayload)
    .eq('id', pinId)
    .eq('trip_id', tripId)
    .eq('is_confirmed', true)
    .select('id')

  if (error || !data || data.length === 0) {
    console.error('Error updating pin itinerary day:', error)
    return { error: 'Failed to update itinerary.' }
  }

  revalidatePath(`/trips/${tripId}/map`)
  return { success: true }
}

async function verifyAssignedConfirmedPin(
  supabase: SupabaseClient,
  tripId: string,
  pinId: string
): Promise<string | null> {
  const { data: pinRow, error: pinError } = await supabase
    .from('pins')
    .select('id, itinerary_day_id')
    .eq('id', pinId)
    .eq('trip_id', tripId)
    .eq('is_confirmed', true)
    .maybeSingle()

  if (pinError || !pinRow?.itinerary_day_id) {
    return 'Pin must be assigned to an itinerary day.'
  }
  return null
}

function validateStartTimeInput(
  tripId: string,
  pinId: string,
  startTime: string | null
): string | null {
  if (!tripId || !pinId) return 'Trip ID and Pin ID are required.'
  if (startTime !== null && !isValidStartTime(startTime)) {
    return 'Start time must be in HH:MM format.'
  }
  return null
}

/**
 * @brief Sets or clears the start time (HH:MM) for an assigned confirmed pin.
 * Only the trip organizer is authorized to perform this operation.
 * @param tripId The unique identifier of the trip.
 * @param pinId The unique identifier of the pin.
 * @param startTime Start time in 24-hour HH:MM format, or null to clear it.
 * @return ItineraryAssignmentResult with success flag or error message.
 */
export async function setPinStartTimeAction(
  tripId: string,
  pinId: string,
  startTime: string | null
): Promise<ItineraryAssignmentResult> {
  const inputError = validateStartTimeInput(tripId, pinId, startTime)
  if (inputError) return { error: inputError }

  const auth = await authorizeItineraryOrganizer(tripId)
  if (auth.error || !auth.supabase) return { error: auth.error }

  const pinError = await verifyAssignedConfirmedPin(auth.supabase, tripId, pinId)
  if (pinError) return { error: pinError }

  const { data, error } = await auth.supabase
    .from('pins')
    .update({ start_time: startTime })
    .eq('id', pinId)
    .eq('trip_id', tripId)
    .eq('is_confirmed', true)
    .select('id')

  if (error || !data?.length) {
    console.error('Error updating pin start time:', error)
    return { error: 'Failed to update start time.' }
  }

  revalidatePath(`/trips/${tripId}/map`)
  return { success: true }
}

/**
 * @brief Persists the manual order of events within an itinerary day.
 * Only the trip organizer is authorized to perform this operation.
 * @param tripId The unique identifier of the trip.
 * @param itineraryDayId The unique identifier of the itinerary day.
 * @param orderedPinIds Pin IDs in their desired display order (0-indexed).
 * @return ItineraryAssignmentResult with success flag or error message.
 */
export async function reorderItineraryDayPinsAction(
  tripId: string,
  itineraryDayId: string,
  orderedPinIds: string[]
): Promise<ItineraryAssignmentResult> {
  if (!tripId || !itineraryDayId || orderedPinIds.length === 0) {
    return { error: 'Trip ID, day ID, and pin order are required.' }
  }

  if (new Set(orderedPinIds).size !== orderedPinIds.length) {
    return { error: 'Duplicate pin IDs are not allowed.' }
  }

  const auth = await authorizeItineraryOrganizer(tripId)
  if (auth.error || !auth.supabase) {
    return { error: auth.error }
  }

  const dayError = await verifyItineraryDay(auth.supabase, tripId, itineraryDayId)
  if (dayError) return { error: dayError }

  const results = await Promise.all(
    orderedPinIds.map((pinId, index) =>
      auth.supabase!
        .from('pins')
        .update({ itinerary_order: index })
        .eq('id', pinId)
        .eq('trip_id', tripId)
        .eq('itinerary_day_id', itineraryDayId)
        .eq('is_confirmed', true)
        .select('id')
    )
  )

  const failed = results.some((res) => res.error || !res.data || res.data.length === 0)
  if (failed) {
    console.error('Error reordering itinerary day pins')
    return { error: 'Failed to reorder itinerary events.' }
  }

  revalidatePath(`/trips/${tripId}/map`)
  return { success: true }
}
