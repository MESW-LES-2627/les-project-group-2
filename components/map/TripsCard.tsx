'use client'

/**
 * @file components/map/TripsCard.tsx
 * @brief Floating top-left panel with the app brand, the user's trips, and per-trip map actions.
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Plus,
} from 'lucide-react'
import {
  type UserMemberTrip,
  type TripDateItem,
} from '@/app/trips/actions/get-member-trips'
import { formatEventDate } from '@/utils/date-formatter'

export interface TripsCardProps {
  trips?: UserMemberTrip[]
  activeTripId?: string
  confirmedCounts?: Record<string, number | undefined>
  onOpenConfirmedSpots?: (trip: UserMemberTrip) => void
  onOpenItinerary?: (trip: UserMemberTrip) => void
}

interface TripExpandedDetailsProps {
  trip: UserMemberTrip
}

function TripExpandedDetails({ trip }: TripExpandedDetailsProps) {
  const dates = trip.trip_dates ?? []
  return (
    <div
      data-testid={`trip-details-${trip.id}`}
      className="mt-3 space-y-2 text-xs text-slate-300"
    >
      <div>
        <span className="text-slate-400 font-medium">Trip Name: </span>
        <span className="text-white font-semibold">{trip.name}</span>
      </div>

      <div>
        <span className="text-slate-400 font-medium">State: </span>
        <span className="text-slate-200 font-medium capitalize">
          {trip.state ? trip.state : 'Not specified'}
        </span>
      </div>

      {trip.description && (
        <p className="text-slate-300 italic pt-0.5">{trip.description}</p>
      )}

      <div className="pt-1.5">
        <div className="font-semibold text-slate-400 uppercase tracking-wider mb-1.5 text-[11px]">
          Events & Dates:
        </div>

        {dates.length > 0 ? (
          <ul className="mt-1 space-y-2 pl-0.5">
            {dates.map((item) => (
              <li key={item.date_id} className="space-y-0.5">
                <div className="font-medium text-slate-200">
                  {item.formatted_date || formatEventDate(item.date_itself)}
                </div>
                <div className="text-slate-200">
                  {item.event ? item.event : 'No description'}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="italic text-slate-400">Dates not set</p>
        )}
      </div>
    </div>
  )
}

function getTripDateLabel(dates: TripDateItem[]): string {
  if (dates.length === 0) return 'Dates not set'
  return dates[0].formatted_date || formatEventDate(dates[0].date_itself)
}

function getTripDates(trip: UserMemberTrip): TripDateItem[] {
  return trip.trip_dates ?? []
}

function getStateLabel(state: string | null): string {
  return state ? state : 'Planning'
}

function getConfirmedLabel(confirmedCount?: number): string {
  return confirmedCount === undefined ? 'Confirmed' : `Confirmed (${confirmedCount})`
}

function getTripCardClassName(isActive: boolean): string {
  return `group cursor-pointer rounded-lg p-3 text-left transition-colors ${
    isActive ? 'bg-slate-800/80 hover:bg-slate-800' : 'bg-white/[0.03] hover:bg-white/[0.06]'
  }`
}

function getExpandLabel(name: string, isExpanded: boolean): string {
  return isExpanded ? `Collapse ${name} details` : `Expand ${name} details`
}

interface TripItemCardProps {
  trip: UserMemberTrip
  isExpanded: boolean
  isActive: boolean
  confirmedCount?: number
  onToggleExpanded: (id: string) => void
  onNavigate: (id: string) => void
  onOpenConfirmedSpots?: (trip: UserMemberTrip) => void
  onOpenItinerary?: (trip: UserMemberTrip) => void
}

function TripItemCard({
  trip,
  isExpanded,
  isActive,
  confirmedCount,
  onToggleExpanded,
  onNavigate,
  onOpenConfirmedSpots,
  onOpenItinerary,
}: TripItemCardProps) {
  const dates = getTripDates(trip)
  const dateLabel = getTripDateLabel(dates)
  const stateLabel = getStateLabel(trip.state)
  const confirmedLabel = getConfirmedLabel(confirmedCount)

  return (
    <div
      data-testid={`trip-rectangle-${trip.id}`}
      role="button"
      tabIndex={0}
      aria-current={isActive ? 'true' : undefined}
      onClick={() => onNavigate(trip.id)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onNavigate(trip.id)
        }
      }}
      className={getTripCardClassName(isActive)}
    >
      {/* Header row of the trip rectangle */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-white">
              {trip.name}
            </h3>
            {isActive && (
              <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-sky-400">
                On map
              </span>
            )}
          </div>

          {trip.destination && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{trip.destination}</span>
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span className="font-medium capitalize text-slate-300">{stateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{dateLabel}</span>
          </div>
        </div>

        {/* Expand / Collapse Button (Clicking here does NOT navigate) */}
        <button
          type="button"
          data-testid={`trip-expand-btn-${trip.id}`}
          onClick={(e) => {
            e.stopPropagation()
            onToggleExpanded(trip.id)
          }}
          onKeyDown={(e) => e.stopPropagation()}
          aria-label={getExpandLabel(trip.name, isExpanded)}
          aria-expanded={isExpanded}
          className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
        >
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Expanded Details Section */}
      {isExpanded && <TripExpandedDetails trip={trip} />}

      {/* Map actions are only shown for the trip currently open on the map */}
      {isActive && (
        <div className="mt-2 flex items-center gap-1 pt-1">
          <button
            type="button"
            data-testid="toggle-confirmed-spots-button"
            data-trip-id={trip.id}
            onClick={(e) => {
              e.stopPropagation()
              onOpenConfirmedSpots?.(trip)
            }}
            onKeyDown={(e) => e.stopPropagation()}
            title={`Confirmed spots for ${trip.name}`}
            className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{confirmedLabel}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-itinerary-button"
            data-trip-id={trip.id}
            onClick={(e) => {
              e.stopPropagation()
              onOpenItinerary?.(trip)
            }}
            onKeyDown={(e) => e.stopPropagation()}
            title={`Itinerary for ${trip.name}`}
            className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">Itineraries</span>
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * @brief Floating top-left panel listing the user's trips with confirmed spots and itinerary actions.
 * @param props Trips, active map trip, confirmed counts, and modal callbacks.
 */
export function TripsCard({
  trips = [],
  activeTripId,
  confirmedCounts = {},
  onOpenConfirmedSpots,
  onOpenItinerary,
}: TripsCardProps) {
  let router: ReturnType<typeof useRouter> | null = null
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter()
  } catch {
    router = null
  }

  const [expandedTripIds, setExpandedTripIds] = useState<Set<string>>(new Set())

  /**
   * @brief Navigates to the trip workspace page.
   */
  const navigateToTrip = (tripId: string) => {
    if (router) {
      router.push(`/trips/${tripId}`)
    }
  }

  /**
   * @brief Toggles expand/collapse state for a specific trip rectangle.
   */
  const toggleTripExpanded = (tripId: string) => {
    setExpandedTripIds((prev) => {
      const next = new Set(prev)
      if (next.has(tripId)) {
        next.delete(tripId)
      } else {
        next.add(tripId)
      }
      return next
    })
  }

  return (
    <section
      role="region"
      aria-label="Member trips panel"
      className="pointer-events-auto flex max-h-[calc(100dvh-4.75rem)] w-full max-w-sm flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900/95 text-white shadow-2xl backdrop-blur-md lg:max-h-[calc(100dvh-2rem)] lg:w-80 lg:max-w-none"
    >
      {/* App name on top */}
      <div className="flex shrink-0 items-center gap-2.5 px-4 pb-2 pt-4">
        <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="text-base font-bold tracking-tight text-white">PlanIt</span>
      </div>

      {/* Section title with create trip button on the right */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-2">
        <h2 className="text-xs font-medium text-slate-400">
          My Trips
        </h2>
        <Link
          href="/trips/new"
          role="button"
          aria-label="Create trip"
          title="Create trip"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create trip</span>
        </Link>
      </div>

      {/* Dynamic-height scrollable list of expandable trip rectangles */}
      <div className="trips-panel-scroll min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-2 pb-2">
        {trips.length === 0 ? (
          <div
            data-testid="no-trips-message"
            className="space-y-1 rounded-lg bg-white/[0.03] px-3 py-6 text-center text-xs text-slate-400"
          >
            <p className="font-semibold text-slate-200">No trips found</p>
            <p>You are not associated with any trips as a member yet.</p>
          </div>
        ) : (
          trips.map((trip) => (
            <TripItemCard
              key={trip.id}
              trip={trip}
              isExpanded={expandedTripIds.has(trip.id)}
              isActive={trip.id === activeTripId}
              confirmedCount={confirmedCounts[trip.id]}
              onToggleExpanded={toggleTripExpanded}
              onNavigate={navigateToTrip}
              onOpenConfirmedSpots={onOpenConfirmedSpots}
              onOpenItinerary={onOpenItinerary}
            />
          ))
        )}
      </div>
    </section>
  )
}
