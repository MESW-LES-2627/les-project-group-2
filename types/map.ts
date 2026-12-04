/**
 * @file types/map.ts
 * @brief Type definitions and utility helpers for the interactive map and pin dropping features.
 */

export type PinCategory = 'stay' | 'visit' | 'activity' | 'food' | 'meeting_point'

/**
 * @brief Display metadata of a pin category: label, marker colour and marker icon.
 */
export interface PinCategoryInfo {
  value: PinCategory
  label: string
  color: string
  icon: string
}

/**
 * @brief Every category a pin can be tagged with, in the order shown in forms and in the legend.
 */
export const PIN_CATEGORIES: readonly PinCategoryInfo[] = [
  { value: 'stay', label: 'Stay', color: '#8b5cf6', icon: '🏨' },
  { value: 'visit', label: 'Visit', color: '#3b82f6', icon: '🏛️' },
  { value: 'activity', label: 'Activity', color: '#10b981', icon: '🚴' },
  { value: 'food', label: 'Food', color: '#f97316', icon: '🍴' },
  { value: 'meeting_point', label: 'Meeting Point', color: '#e11d48', icon: '📍' },
]

/**
 * @brief Checks whether a value is one of the supported pin categories.
 * @param value Value to check.
 * @return True when the value is a PinCategory.
 */
export function isPinCategory(value: unknown): value is PinCategory {
  return PIN_CATEGORIES.some((category) => category.value === value)
}

export interface PinVote {
  id: string
  pinId: string
  userId: string
  userEmail: string
  date?: string
  createdAt: string
}

export interface ItineraryDay {
  id: string
  day: string
}

/**
 * @brief A comment written by a trip member under a pin.
 */
export interface PinComment {
  id: string
  pinId: string
  userId: string
  authorName: string
  body: string
  createdAt: string
}

export interface Pin {
  id: string
  tripId: string
  name: string
  description?: string
  date?: string
  category: PinCategory
  lat: number
  lng: number
  proposedBy: string
  createdAt: string
  votes?: PinVote[]
  comments?: PinComment[]
  isConfirmed?: boolean
  itineraryDayId?: string | null
  startTime?: string | null
  itineraryOrder?: number | null
}

export interface PlaceSearchResult {
  placeId: string
  name: string
  displayName: string
  lat: number
  lon: number
  type?: string
}

export interface CartoBasemapLayer {
  id: string
  name: string
  url: string
  attribution: string
  subdomains: string[]
}

/**
 * @brief Default center coordinates for Portugal.
 */
export const PORTUGAL_DEFAULT_CENTER: [number, number] = [39.5, -8.0]

/**
 * @brief Default zoom level for displaying Portugal overview.
 */
export const PORTUGAL_DEFAULT_ZOOM = 7

/**
 * @brief Available CartoDB basemap tile providers.
 */
export const CARTO_BASEMAPS: Record<string, CartoBasemapLayer> = {
  voyager: {
    id: 'voyager',
    name: 'Carto Voyager',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd'],
  },
  positron: {
    id: 'positron',
    name: 'Carto Positron (Light)',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd'],
  },
  darkMatter: {
    id: 'darkMatter',
    name: 'Carto Dark Matter',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd'],
  },
}

/**
 * @brief Constructs a Carto tile layer URL, appending the API key query parameter if available.
 * @param baseUrl Base tile URL.
 * @param apiKey Optional Carto API key.
 * @return Full tile URL string.
 */
export function getCartoTileUrl(baseUrl: string, apiKey?: string): string {
  const key = apiKey || process.env.NEXT_PUBLIC_CARTO_API_KEY || process.env.CARTO_API_KEY || ''
  if (!key) return baseUrl
  const delimiter = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${delimiter}key=${encodeURIComponent(key)}`
}

const FALLBACK_CATEGORY: PinCategoryInfo = PIN_CATEGORIES[1]

function getCategoryInfo(category: PinCategory): PinCategoryInfo {
  return PIN_CATEGORIES.find((item) => item.value === category) ?? FALLBACK_CATEGORY
}

/**
 * @brief Map category to a display color for map markers and badges.
 * @param category The pin category.
 * @return Hex color code.
 */
export function getCategoryColor(category: PinCategory): string {
  return getCategoryInfo(category).color
}

/**
 * @brief Map category to human-friendly label.
 * @param category The pin category.
 * @return Human-readable category label.
 */
export function getCategoryLabel(category: PinCategory): string {
  return getCategoryInfo(category).label
}

/**
 * @brief Map category to the icon shown on its map markers and in the legend.
 * @param category The pin category.
 * @return Emoji used as the category icon.
 */
export function getCategoryIcon(category: PinCategory): string {
  return getCategoryInfo(category).icon
}

/**
 * @brief Validates if coordinates are within standard geographical bounds.
 * @param lat Latitude (-90 to 90).
 * @param lng Longitude (-180 to 180).
 * @return True if valid, false otherwise.
 */
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

/**
 * @brief Filters votes for a pin based on the specific trip date.
 * If the pin has a designated date, votes count for that date only.
 * @param pin The target pin.
 * @param date Optional override date.
 * @return Array of valid votes matching the pin's date context.
 */
export function getPinVotes(pin: Pin, date?: string): PinVote[] {
  const votes = pin.votes || []
  const effectiveDate = date || pin.date
  if (!effectiveDate) {
    return votes
  }
  return votes.filter((v) => (v.date || pin.date) === effectiveDate)
}

/**
 * @brief Computes the vote count for a pin, respecting date constraints.
 * @param pin The target pin.
 * @param date Optional date filter.
 * @return Total vote count.
 */
export function getPinVoteCount(pin: Pin, date?: string): number {
  return getPinVotes(pin, date).length
}

/**
 * @brief Resolves list of voters who voted on a pin for the given date.
 * @param pin The target pin.
 * @param date Optional date filter.
 * @return Array of voter emails or identifiers.
 */
export function getPinVoters(pin: Pin, date?: string): string[] {
  return getPinVotes(pin, date).map((v) => v.userEmail)
}

/**
 * @brief Checks if a specific user has already voted on a pin for the effective date.
 * @param pin The target pin.
 * @param userEmail The email of the candidate user.
 * @param date Optional date filter.
 * @return True if user already voted, false otherwise.
 */
export function hasUserVoted(pin: Pin, userEmail: string, date?: string): boolean {
  if (!userEmail) return false
  const voters = getPinVoters(pin, date)
  return voters.includes(userEmail)
}
