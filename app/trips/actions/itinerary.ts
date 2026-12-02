'use server'

/**
 * @file app/trips/actions/itinerary.ts
 * @brief Server actions for loading itinerary days and assigning confirmed pins to days.
 */

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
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
 * @return ItineraryAssignmentResult with success flag or error message.
 */
export async function assignPinToItineraryDayAction(
  tripId: string,
  pinId: string,
  itineraryDayId: string | null
): Promise<ItineraryAssignmentResult> {
  if (!tripId || !pinId) {
    return { error: 'Trip ID and Pin ID are required.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  const organizerError = await verifyOrganizer(supabase, tripId, user.id)
  if (organizerError) return { error: organizerError }

  const dayError = await verifyItineraryDay(supabase, tripId, itineraryDayId)
  if (dayError) return { error: dayError }

  const { data, error } = await supabase
    .from('pins')
    .update({ itinerary_day_id: itineraryDayId })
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
