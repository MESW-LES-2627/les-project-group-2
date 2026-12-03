/**
 * @file services/pin-mappers.ts
 * @brief Translates Supabase `pins`/`pin_votes` rows into the client-side Pin model.
 */

import { isPinCategory } from '@/types/map'
import type { Pin, PinCategory, PinComment, PinVote } from '@/types/map'
import { normalizeStartTime } from '@/services/itinerary-order'

/**
 * @brief Categories used before US-3.4, mapped to their closest current category.
 */
const LEGACY_CATEGORIES: Record<string, PinCategory> = {
  sightseeing: 'visit',
  lodging: 'stay',
  other: 'visit',
}

/**
 * @brief Database shape for a row returned by the `pins` table.
 */
export interface PinRow {
  id: string
  trip_id: string
  name: string
  description?: string | null
  date?: string | null
  category?: string | null
  lat: number
  lng: number
  proposed_by: string
  created_at?: string | null
  is_confirmed?: boolean | null
  itinerary_day_id?: string | null
  start_time?: string | null
  itinerary_order?: number | null
  pin_votes?: PinVoteRow[] | null
  pin_comments?: PinCommentRow[] | null
}

/**
 * @brief Database shape for a row returned by the `pin_votes` table.
 */
export interface PinVoteRow {
  id: string
  pin_id: string
  user_id: string
  user_email: string
  trip_date?: string | null
  created_at?: string | null
}

/**
 * @brief Database shape for a row returned by the `pin_comments` table.
 */
export interface PinCommentRow {
  id: string
  pin_id: string
  user_id: string
  author_name: string
  body: string
  created_at?: string | null
}

/**
 * @brief Normalises a free-form category string to a supported pin category.
 * @param category Raw category value from the database.
 * @return A valid PinCategory. Legacy and unknown values become 'visit'.
 */
export function toPinCategory(category?: string | null): PinCategory {
  if (isPinCategory(category)) return category
  return LEGACY_CATEGORIES[category ?? ''] ?? 'visit'
}

/**
 * @brief Maps a `pin_votes` row to the client model.
 * @param row The database vote row.
 * @return PinVote object.
 */
export function mapPinVoteRow(row: PinVoteRow): PinVote {
  return {
    id: row.id,
    pinId: row.pin_id,
    userId: row.user_id,
    userEmail: row.user_email,
    date: row.trip_date ?? undefined,
    createdAt: row.created_at ?? '',
  }
}

/**
 * @brief Maps a `pin_comments` row to the client model.
 * @param row The database comment row.
 * @return PinComment object.
 */
export function mapPinCommentRow(row: PinCommentRow): PinComment {
  return {
    id: row.id,
    pinId: row.pin_id,
    userId: row.user_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at ?? '',
  }
}

/**
 * @brief Orders comments from the oldest to the newest.
 */
function byCreatedAt(a: PinComment, b: PinComment): number {
  return a.createdAt.localeCompare(b.createdAt)
}

/**
 * @brief Maps a `pins` row (optionally including nested votes) to the client model.
 * @param row The database pin row.
 * @return Pin object used by the map UI.
 */
export function mapPinRow(row: PinRow): Pin {
  return {
    id: row.id,
    tripId: row.trip_id,
    name: row.name,
    description: row.description ?? undefined,
    date: row.date ?? undefined,
    category: toPinCategory(row.category),
    lat: row.lat,
    lng: row.lng,
    proposedBy: row.proposed_by,
    createdAt: row.created_at ?? '',
    votes: (row.pin_votes ?? []).map(mapPinVoteRow),
    comments: (row.pin_comments ?? []).map(mapPinCommentRow).sort(byCreatedAt),
    isConfirmed: Boolean(row.is_confirmed),
    itineraryDayId: row.itinerary_day_id ?? null,
    startTime: row.itinerary_day_id ? normalizeStartTime(row.start_time) : null,
    itineraryOrder:
      row.itinerary_day_id && typeof row.itinerary_order === 'number'
        ? row.itinerary_order
        : null,
  }
}

/**
 * @brief Maps an array of `pins` rows to client pins.
 * @param rows Database pin rows.
 * @return Array of Pin objects.
 */
export function mapPinRows(rows: PinRow[]): Pin[] {
  return rows.map(mapPinRow)
}
