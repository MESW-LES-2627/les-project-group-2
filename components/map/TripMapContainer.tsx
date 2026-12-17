/* eslint-disable @next/next/no-img-element */
'use client'

/**
 * @file components/map/TripMapContainer.tsx
 * @brief Simplified full-screen Carto Leaflet map with search bar, user profile badge, in-place pin voting, pin editing/deletion, confirmed spots, and sign out.
 */

import { useState, useCallback, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { Compass, LogOut, MapPin, CheckCircle2, CalendarDays } from 'lucide-react'
import { logout } from '@/app/entry/actions/auth'
import { SearchBar } from './SearchBar'
import { TripsCard } from './TripsCard'
import { ConfirmedSpotsCard } from './ConfirmedSpotsCard'
import { ItineraryModal } from './ItineraryModal'
import { EditPinModal } from './EditPinModal'
import { NewPinModal, type NewPinDraft } from './NewPinModal'
import { CategoryLegend } from './CategoryLegend'
import type { UserMemberTrip } from '@/app/trips/actions/get-member-trips'
import type { ItineraryDay, Pin, PinCategory, PinComment, PlaceSearchResult } from '@/types/map'
import { withComment, withoutComment } from '@/utils/pin-comments'
import { PinVoteCard } from './PinVoteCard'
import { ProfileCard } from '@/components/profile'
import { confirmPinAction, revertPinAction } from '@/app/trips/actions/pin-confirmation'
import {
  assignPinToItineraryDayAction,
  reorderItineraryDayPinsAction,
  setPinStartTimeAction,
} from '@/app/trips/actions/itinerary'
import { getNextItineraryOrder } from '@/services/itinerary-order'
import { createPinAction } from '@/app/trips/actions/create-pin'
import { addPinCommentAction, deletePinCommentAction } from '@/app/trips/actions/pin-comments'
import { togglePinVoteAction } from '@/app/trips/actions/vote-pin'
import { updatePinAction, deletePinAction } from '@/app/trips/actions/manage-pins'
import { getEventExpenses, type Expense } from '@/utils/expenses'
import { NotificationBell } from '@/components/notifications/NotificationBell'

// Dynamic import of LeafletMap with SSR disabled to prevent `window is not defined`
const DynamicLeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-screen flex flex-col items-center justify-center bg-slate-950 text-white">
      <div className="h-8 w-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-300">Loading Map...</p>
    </div>
  ),
})

interface TripMapContainerProps {
  tripId?: string
  currentUserId?: string
  currentUserEmail?: string
  currentUsername?: string
  currentUserAvatar?: string | null
  cartoApiKey?: string
  initialTrips?: UserMemberTrip[]
  initialPins?: Pin[]
  initialItineraryDays?: ItineraryDay[]
  initialExpenses?: Expense[]
  isOrganizer?: boolean
  showNotifications?: boolean
}

interface MapHeaderProps {
  isTripsCardOpen: boolean
  onToggleTripsCard: () => void
  isConfirmedSpotsOpen: boolean
  onToggleConfirmedSpots: () => void
  confirmedCount: number
  isItineraryOpen: boolean
  onToggleItinerary: () => void
  onSelectPlace: (place: PlaceSearchResult) => void
  displayName?: string
  avatarUrl?: string | null
  isProfileOpen: boolean
  onToggleProfile: () => void
  showNotifications: boolean
}

function MapHeader({
  isTripsCardOpen,
  onToggleTripsCard,
  isConfirmedSpotsOpen,
  onToggleConfirmedSpots,
  confirmedCount,
  isItineraryOpen,
  onToggleItinerary,
  onSelectPlace,
  displayName,
  avatarUrl,
  isProfileOpen,
  onToggleProfile,
  showNotifications,
}: MapHeaderProps) {
  return (
    <header className="absolute top-0 inset-x-0 z-[800] p-4 pointer-events-none flex items-center justify-between gap-3">
      {/* Left: App Logo Badge */}
      <div className="shrink-0 pointer-events-auto flex items-center gap-2">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-900/85 border border-white/10 text-white text-xs font-semibold shadow-lg backdrop-blur-md">
          <MapPin className="h-4 w-4 text-blue-400" />
          <span className="hidden sm:inline">PlanIt</span>
        </div>

        {/* Button to open member trips card */}
        <button
          type="button"
          data-testid="toggle-trips-card-button"
          onClick={onToggleTripsCard}
          aria-expanded={isTripsCardOpen}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-white text-xs font-semibold shadow-lg backdrop-blur-md transition-colors ${
            isTripsCardOpen
              ? 'bg-slate-800 border-white/30 text-sky-300'
              : 'bg-slate-900/85 hover:bg-slate-800 border-white/10'
          }`}
          title="My Trips"
        >
          <Compass className="h-3.5 w-3.5 text-blue-400" />
          <span>Trips</span>
        </button>

        {/* Button to open confirmed spots list */}
        <button
          type="button"
          data-testid="toggle-confirmed-spots-button"
          onClick={onToggleConfirmedSpots}
          aria-expanded={isConfirmedSpotsOpen}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-semibold shadow-lg backdrop-blur-md transition-colors ${
            isConfirmedSpotsOpen
              ? 'bg-amber-500 border-amber-300 text-white'
              : 'bg-slate-900/85 hover:bg-slate-800 border-white/10 text-amber-300'
          }`}
          title="Confirmed Spots"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />
          <span>Confirmed ({confirmedCount})</span>
        </button>

        {/* Button to open trip itinerary modal */}
        <button
          type="button"
          data-testid="toggle-itinerary-button"
          onClick={onToggleItinerary}
          aria-expanded={isItineraryOpen}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-semibold shadow-lg backdrop-blur-md transition-colors ${
            isItineraryOpen
              ? 'bg-blue-600 border-blue-400 text-white'
              : 'bg-slate-900/85 hover:bg-slate-800 border-white/10 text-blue-300'
          }`}
          title="Trip Itineraries"
        >
          <CalendarDays className="h-3.5 w-3.5 text-blue-400" />
          <span>Itineraries</span>
        </button>
      </div>

      {/* Center: Simple Search Bar */}
      <div className="pointer-events-auto flex-1 max-w-md mx-auto">
        <SearchBar
          onSelectPlace={onSelectPlace}
          placeholder="Search places across the map..."
        />
      </div>

      {/* Right: User Profile Button & Sign Out */}
      <div className="shrink-0 pointer-events-auto flex items-center gap-2">
        {showNotifications && <NotificationBell variant="dark" />}
        {displayName && (
          <button
            type="button"
            onClick={onToggleProfile}
            aria-expanded={isProfileOpen}
            className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-900/85 hover:bg-slate-800 text-white text-xs font-semibold border border-white/10 shadow-lg backdrop-blur-md transition-colors"
            title={displayName}
          >
            <span className="relative flex h-6 w-6 shrink-0 overflow-hidden rounded-full border border-white/20 bg-slate-800">
              <img
                src={avatarUrl || '/no_pic.png'}
                alt={displayName}
                onError={(e) => {
                  e.currentTarget.src = '/no_pic.png'
                }}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="hidden md:inline font-medium text-slate-200">
              {displayName}
            </span>
          </button>
        )}
        <form action={async () => { await logout() }}>
          <button
            type="submit"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-900/85 hover:bg-slate-800 text-white text-xs font-semibold border border-white/10 shadow-lg backdrop-blur-md transition-colors"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </form>
      </div>
    </header>
  )
}

interface PersistenceAlertProps {
  error: string | null
  onDismiss: () => void
}

function PersistenceAlert({ error, onDismiss }: PersistenceAlertProps) {
  if (!error) return null

  return (
    <div
      role="alert"
      data-testid="pin-persistence-error"
      className="absolute top-20 left-1/2 z-[870] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-medium text-red-800 shadow-lg"
    >
      <span>{error}</span>
      <button
        type="button"
        data-testid="dismiss-persistence-error"
        onClick={onDismiss}
        className="rounded-full px-1.5 py-0.5 text-red-500 hover:bg-red-100 hover:text-red-700"
        aria-label="Dismiss error"
      >
        ✕
      </button>
    </div>
  )
}

function resolveDisplayProfile(
  updatedUsername: string | null,
  currentUsername?: string,
  currentUserEmail?: string,
  updatedAvatarUrl?: string | null,
  currentUserAvatar?: string | null
) {
  const username = updatedUsername ?? currentUsername
  const avatarUrl = updatedAvatarUrl !== undefined ? updatedAvatarUrl : currentUserAvatar
  const displayName = username || currentUserEmail
  return { username, avatarUrl, displayName }
} 

interface ProfileModalProps {
  isOpen: boolean
  onClose: () => void
  currentUserEmail?: string
  username?: string
  avatarUrl?: string | null
  onUpdate: (params: { username: string; avatarUrl?: string | null }) => void
}

function ProfileModal({
  isOpen,
  onClose,
  currentUserEmail,
  username,
  avatarUrl,
  onUpdate,
}: ProfileModalProps) {
  if (!isOpen) return null

  return (
    <div className="absolute inset-0 z-[850] flex items-center justify-center p-4 pointer-events-none">
      <div className="pointer-events-auto">
        <ProfileCard
          key={isOpen ? 'open' : 'closed'}
          isOpen={isOpen}
          onClose={onClose}
          currentUserEmail={currentUserEmail}
          currentUsername={username}
          currentUserAvatar={avatarUrl}
          onProfileUpdate={onUpdate}
        />
      </div>
    </div>
  )
}

/**
 * @brief Simplified full-screen interactive map with search bar, profile drawer, in-place pin voting, pin editing/deletion, and confirmed spots list.
 * @param props Component properties.
 */
function getInitialFitBounds(pins: Pin[]): Array<[number, number]> | null {
  return pins.length > 0 ? pins.map((p) => [p.lat, p.lng]) : null
}

function isPersistentTrip(tripId: string): boolean {
  return Boolean(tripId && tripId !== 'default')
}

/**
 * @brief Main container for the interactive trip map.
 * @param props Component properties.
 */
export function TripMapContainer(props: TripMapContainerProps) {
  const {
    tripId = 'default',
    currentUserId,
    currentUserEmail,
    currentUsername,
    currentUserAvatar,
    cartoApiKey,
    initialTrips,
    initialPins = [],
    initialItineraryDays = [],
    initialExpenses = [],
    isOrganizer = false,
    showNotifications,
  } = props
  const [pins, setPins] = useState<Pin[]>(initialPins)
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null)
  const [editingPin, setEditingPin] = useState<Pin | null>(null)
  const [pendingPin, setPendingPin] = useState<NewPinDraft | null>(null)
  const [flyToTarget, setFlyToTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(null)
  const [fitBoundsTarget, setFitBoundsTarget] = useState<Array<[number, number]> | null>(() =>
    getInitialFitBounds(initialPins)
  )
  const [activeItineraryDayId, setActiveItineraryDayId] = useState<string | null>(null)
  const [selectedCategories, setSelectedCategories] = useState<PinCategory[]>([])
  const [isTripsCardOpen, setIsTripsCardOpen] = useState(false)
  const [isConfirmedSpotsOpen, setIsConfirmedSpotsOpen] = useState(false)
  const [isItineraryOpen, setIsItineraryOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [updatedUsername, setUpdatedUsername] = useState<string | null>(null)
  const [updatedAvatarUrl, setUpdatedAvatarUrl] = useState<string | null | undefined>(undefined)
  const [persistenceError, setPersistenceError] = useState<string | null>(null)

  // The demo map ('default') has no database row; only real trips are persisted.
  const shouldPersist = isPersistentTrip(tripId)

  const { username, avatarUrl, displayName } = resolveDisplayProfile(
    updatedUsername,
    currentUsername,
    currentUserEmail,
    updatedAvatarUrl,
    currentUserAvatar
  )
  const confirmedPins = pins.filter((p) => Boolean(p.isConfirmed))
  const visibleMapPins = useMemo(
    () =>
      pins.filter((pin) => {
        if (
          activeItineraryDayId &&
          (!pin.isConfirmed || pin.itineraryDayId !== activeItineraryDayId)
        ) {
          return false
        }
        return !(selectedCategories.length > 0 && !selectedCategories.includes(pin.category))
      }),
    [activeItineraryDayId, pins, selectedCategories]
  )

  /**
   * @brief Handles selecting a place from the search bar: flies to it and asks for its category.
   * @param place The chosen search result.
   */
  const handleSelectPlace = useCallback((place: PlaceSearchResult) => {
    setPendingPin({ name: place.name, lat: place.lat, lng: place.lon })
    setFlyToTarget({ lat: place.lat, lng: place.lon, zoom: 14 })
  }, [])

  /**
   * @brief Handles map click: asks for the name and category of a pin at the clicked coordinates.
   * @param lat Latitude of clicked point.
   * @param lng Longitude of clicked point.
   */
  const handleMapClick = useCallback((lat: number, lng: number) => {
    setPendingPin({ name: `Point (${lat.toFixed(3)}, ${lng.toFixed(3)})`, lat, lng })
  }, [])

  /**
   * @brief Creates the pending pin with the name and category chosen by the member.
   * @param name The pin name.
   * @param category The chosen pin category.
   */
  const handleCreatePin = useCallback(
    async (name: string, category: PinCategory) => {
      const draft = pendingPin
      if (!draft) return
      setPendingPin(null)

      if (shouldPersist) {
        const result = await createPinAction(tripId!, {
          name,
          category,
          lat: draft.lat,
          lng: draft.lng,
          ...(activeItineraryDayId
            ? { isConfirmed: true, itineraryDayId: activeItineraryDayId }
            : {}),
        })

        if (result.error || !result.pin) {
          setPersistenceError(result.error ?? 'Failed to add pin.')
          return
        }

        const createdPin = result.pin
        setPins((prev) => [...prev, createdPin])
        setSelectedPin(createdPin)
        setSelectedCategories((prev) =>
          prev.length > 0 && !prev.includes(createdPin.category)
            ? [...prev, createdPin.category]
            : prev
        )
        return
      }

      const newPin: Pin = {
        id: `pin-${Date.now()}`,
        tripId,
        name,
        category,
        lat: draft.lat,
        lng: draft.lng,
        proposedBy: currentUserEmail || 'You',
        createdAt: new Date().toISOString(),
        votes: [],
        isConfirmed: Boolean(activeItineraryDayId),
        itineraryDayId: activeItineraryDayId ?? null,
      }
      setPins((prev) => [...prev, newPin])
      setSelectedPin(newPin)
      setSelectedCategories((prev) =>
        prev.length > 0 && !prev.includes(newPin.category)
          ? [...prev, newPin.category]
          : prev
      )
    },
    [activeItineraryDayId, currentUserEmail, pendingPin, shouldPersist, tripId]
  )

  /**
   * @brief Handles clicking an existing marker on the map to inspect or vote on it.
   */
  const handlePinClick = useCallback((pin: Pin) => {
    setSelectedPin(pin)
  }, [])

  /**
   * @brief Replaces a pin in local state after a failed persistence attempt.
   */
  const restorePin = useCallback((pin: Pin) => {
    setPins((prev) => prev.map((p) => (p.id === pin.id ? pin : p)))
    setSelectedPin((prev) => (prev?.id === pin.id ? pin : prev))
  }, [])

  /**
   * @brief Updates pin state when votes are cast or removed, persisting them when possible.
   */
  const handleVoteChange = useCallback(
    (updatedPin: Pin) => {
      const previousPin = pins.find((p) => p.id === updatedPin.id)
      setPins((prev) => prev.map((p) => (p.id === updatedPin.id ? updatedPin : p)))
      setSelectedPin(updatedPin)

      if (!shouldPersist || updatedPin.isConfirmed) return

      void togglePinVoteAction(
        updatedPin.tripId,
        updatedPin.id,
        updatedPin.date
      )
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          if (previousPin) restorePin(previousPin)
        })
        .catch((error) => {
          console.error('Failed to persist pin vote:', error)
          setPersistenceError('Failed to save your vote.')
          if (previousPin) restorePin(previousPin)
        })
    },
    [pins, restorePin, shouldPersist]
  )

  /**
   * @brief Handles confirming or unconfirming a pin and persists the change to the trip.
   */
  const handleConfirmToggle = useCallback(
    (updatedPin: Pin) => {
      const normalizedPin = updatedPin.isConfirmed
        ? updatedPin
        : { ...updatedPin, itineraryDayId: null, startTime: null, itineraryOrder: null }
      const previousPin = pins.find((p) => p.id === normalizedPin.id)
      setPins((prev) => prev.map((p) => (p.id === normalizedPin.id ? normalizedPin : p)))
      setSelectedPin(normalizedPin)

      if (!shouldPersist) return

      const action = normalizedPin.isConfirmed ? confirmPinAction : revertPinAction
      void action(normalizedPin.tripId, normalizedPin.id)
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          if (previousPin) restorePin(previousPin)
        })
        .catch((error) => {
          console.error('Failed to persist pin confirmation:', error)
          setPersistenceError('Failed to update the itinerary.')
          if (previousPin) restorePin(previousPin)
        })
    },
    [pins, restorePin, shouldPersist]
  )

  /**
   * @brief Assigns a confirmed pin to a locked itinerary day (or null for Unassigned).
   */
  const handleAssignPinToItineraryDay = useCallback(
    (pinId: string, itineraryDayId: string | null) => {
      if (!isOrganizer) return
      const previousPin = pins.find((p) => p.id === pinId)
      if (!previousPin || !previousPin.isConfirmed) return

      const nextOrder =
        itineraryDayId === null
          ? null
          : getNextItineraryOrder(
              pins.filter((p) => p.isConfirmed && p.itineraryDayId === itineraryDayId && p.id !== pinId)
            )
      const updatedPin: Pin = {
        ...previousPin,
        itineraryDayId,
        ...(itineraryDayId === null ? { startTime: null, itineraryOrder: null } : { itineraryOrder: nextOrder }),
      }
      setPins((prev) => prev.map((p) => (p.id === pinId ? updatedPin : p)))
      setSelectedPin((prev) => (prev?.id === pinId ? updatedPin : prev))

      if (!shouldPersist) return

      void assignPinToItineraryDayAction(
        tripId,
        pinId,
        itineraryDayId,
        itineraryDayId === null ? undefined : nextOrder
      )
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          restorePin(previousPin)
        })
        .catch((error) => {
          console.error('Failed to persist itinerary assignment:', error)
          setPersistenceError('Failed to update the itinerary.')
          restorePin(previousPin)
        })
    },
    [isOrganizer, pins, restorePin, shouldPersist, tripId]
  )

  /**
   * @brief Sets or clears the start time (HH:MM) for an assigned confirmed pin.
   */
  const handleSetPinStartTime = useCallback(
    (pinId: string, startTime: string | null) => {
      if (!isOrganizer) return
      const previousPin = pins.find((p) => p.id === pinId)
      if (!previousPin || !previousPin.isConfirmed || !previousPin.itineraryDayId) return

      const updatedPin: Pin = { ...previousPin, startTime }
      setPins((prev) => prev.map((p) => (p.id === pinId ? updatedPin : p)))
      setSelectedPin((prev) => (prev?.id === pinId ? updatedPin : prev))

      if (!shouldPersist) return

      void setPinStartTimeAction(tripId, pinId, startTime)
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          restorePin(previousPin)
        })
        .catch((error) => {
          console.error('Failed to persist pin start time:', error)
          setPersistenceError('Failed to update start time.')
          restorePin(previousPin)
        })
    },
    [isOrganizer, pins, restorePin, shouldPersist, tripId]
  )

  /**
   * @brief Persists manual ordering of untimed events within an itinerary day.
   */
  const handleReorderDayPins = useCallback(
    (itineraryDayId: string, orderedPinIds: string[]) => {
      if (!isOrganizer || orderedPinIds.length === 0) return
      const previousPins = pins
      const orderById = new Map(orderedPinIds.map((id, index) => [id, index]))

      setPins((prev) =>
        prev.map((pin) =>
          orderById.has(pin.id) ? { ...pin, itineraryOrder: orderById.get(pin.id)! } : pin
        )
      )
      setSelectedPin((prev) =>
        prev && orderById.has(prev.id) ? { ...prev, itineraryOrder: orderById.get(prev.id)! } : prev
      )

      if (!shouldPersist) return

      void reorderItineraryDayPinsAction(tripId, itineraryDayId, orderedPinIds)
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          setPins(previousPins)
        })
        .catch((error) => {
          console.error('Failed to persist itinerary order:', error)
          setPersistenceError('Failed to reorder itinerary events.')
          setPins(previousPins)
        })
    },
    [isOrganizer, pins, shouldPersist, tripId]
  )

  /**
   * @brief Selects a confirmed pin from the confirmed list, flying to it on the map.
   */
  const handleSelectConfirmedPin = useCallback((pin: Pin) => {
    setSelectedPin(pin)
    setFlyToTarget({ lat: pin.lat, lng: pin.lng, zoom: 15 })
  }, [])

  /**
   * @brief Filters the map to show only the confirmed spots for a specific itinerary day and adapts zoom.
   */
  const handleViewDaySpots = useCallback(
    (dayId: string) => {
      const dayPins = pins.filter((p) => p.isConfirmed && p.itineraryDayId === dayId)
      const matchingPins =
        selectedCategories.length > 0
          ? dayPins.filter((p) => selectedCategories.includes(p.category))
          : dayPins
      setActiveItineraryDayId(dayId)
      setSelectedPin(null)
      setIsItineraryOpen(false)
      const boundsPins = matchingPins.length > 0 ? matchingPins : dayPins
      if (boundsPins.length > 0) {
        setFitBoundsTarget(boundsPins.map((p) => [p.lat, p.lng]))
      }
    },
    [pins, selectedCategories]
  )

  /**
   * @brief Clears any active itinerary day filter so all pins matching the category filter are visible again.
   */
  const handleViewAllDays = useCallback(() => {
    const matchingPins =
      selectedCategories.length > 0
        ? pins.filter((p) => selectedCategories.includes(p.category))
        : pins
    setActiveItineraryDayId(null)
    setIsItineraryOpen(false)
    if (matchingPins.length > 0) {
      setFitBoundsTarget(matchingPins.map((p) => [p.lat, p.lng]))
    }
  }, [pins, selectedCategories])

  /**
   * @brief Toggles a category in the active map category filter.
   */
  const handleToggleCategory = useCallback((category: PinCategory) => {
    setSelectedCategories((prev) => {
      const next = prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
      setSelectedPin((current) =>
        current && next.length > 0 && !next.includes(current.category) ? null : current
      )
      return next
    })
  }, [])

  /**
   * @brief Clears all active category filters so every category is shown on the map.
   */
  const handleClearCategories = useCallback(() => {
    setSelectedCategories([])
  }, [])

  /**
   * @brief Reverts a confirmed spot back to proposed state.
   */
  const handleRevertPin = useCallback(
    (pinToRevert: Pin) => {
      handleConfirmToggle({ ...pinToRevert, isConfirmed: false })
    },
    [handleConfirmToggle]
  )

  /**
   * @brief Handles saving pin edits and persists them for real trips.
   */
  const handleSavePinEdit = useCallback(
    (updatedPin: Pin) => {
      const previousPin = pins.find((p) => p.id === updatedPin.id)
      setPins((prev) => prev.map((p) => (p.id === updatedPin.id ? updatedPin : p)))
      setSelectedPin((prev) => (prev?.id === updatedPin.id ? updatedPin : prev))
      setEditingPin(null)

      if (!shouldPersist) return

      void updatePinAction(updatedPin.tripId, updatedPin.id, {
        name: updatedPin.name,
        description: updatedPin.description ?? '',
        category: updatedPin.category,
        lat: updatedPin.lat,
        lng: updatedPin.lng,
        date: updatedPin.date,
      })
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          if (previousPin) restorePin(previousPin)
        })
        .catch((error) => {
          console.error('Failed to persist pin edit:', error)
          setPersistenceError('Failed to save the pin changes.')
          if (previousPin) restorePin(previousPin)
        })
    },
    [pins, restorePin, shouldPersist]
  )

  /**
   * @brief Adds a comment to a pin, persisting it for real trips, and shows it under the pin.
   * @param pinId The pin being commented on.
   * @param body The comment text.
   */
  const handleAddComment = useCallback(
    async (pinId: string, body: string): Promise<{ error?: string }> => {
      let comment: PinComment

      if (shouldPersist) {
        const result = await addPinCommentAction(tripId!, pinId, body)
        if (result.error || !result.comment) {
          return { error: result.error ?? 'Failed to add the comment.' }
        }
        comment = result.comment
      } else {
        comment = {
          id: `comment-${Date.now()}`,
          pinId,
          userId: currentUserId || currentUserEmail || 'you',
          authorName: displayName || 'You',
          body,
          createdAt: new Date().toISOString(),
        }
      }

      setPins((prev) => prev.map((p) => (p.id === pinId ? withComment(p, comment) : p)))
      setSelectedPin((prev) => (prev?.id === pinId ? withComment(prev, comment) : prev))
      return {}
    },
    [currentUserEmail, currentUserId, displayName, shouldPersist, tripId]
  )

  /**
   * @brief Deletes one of the member's own comments, persisting the deletion for real trips.
   * @param pinId The pin the comment belongs to.
   * @param commentId The comment to delete.
   */
  const handleDeleteComment = useCallback(
    async (pinId: string, commentId: string): Promise<{ error?: string }> => {
      if (shouldPersist) {
        const result = await deletePinCommentAction(tripId!, commentId)
        if (result.error) return { error: result.error }
      }

      setPins((prev) => prev.map((p) => (p.id === pinId ? withoutComment(p, commentId) : p)))
      setSelectedPin((prev) => (prev?.id === pinId ? withoutComment(prev, commentId) : prev))
      return {}
    },
    [shouldPersist, tripId]
  )

  /**
   * @brief Handles deleting a pin (removes pin and its votes) and persists the deletion.
   */
  const handleDeletePin = useCallback(
    (pinId: string) => {
      const deletedPin = pins.find((p) => p.id === pinId)
      const deletedIndex = pins.findIndex((p) => p.id === pinId)
      setPins((prev) => prev.filter((p) => p.id !== pinId))
      setSelectedPin(null)

      if (!shouldPersist || !deletedPin) return

      void deletePinAction(tripId, pinId)
        .then((result) => {
          if (!result.error) return
          setPersistenceError(result.error)
          setPins((prev) => {
            if (prev.some((p) => p.id === pinId)) return prev
            const next = [...prev]
            next.splice(Math.max(0, deletedIndex), 0, deletedPin)
            return next
          })
        })
        .catch((error) => {
          console.error('Failed to persist pin deletion:', error)
          setPersistenceError('Failed to delete the pin.')
          setPins((prev) => (prev.some((p) => p.id === pinId) ? prev : [...prev, deletedPin]))
        })
    },
    [pins, shouldPersist, tripId]
  )

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Top Floating Header with Search Bar and Actions */}
      <MapHeader
        isTripsCardOpen={isTripsCardOpen}
        onToggleTripsCard={() => setIsTripsCardOpen((prev) => !prev)}
        isConfirmedSpotsOpen={isConfirmedSpotsOpen}
        onToggleConfirmedSpots={() => setIsConfirmedSpotsOpen((prev) => !prev)}
        confirmedCount={confirmedPins.length}
        isItineraryOpen={isItineraryOpen}
        onToggleItinerary={() => setIsItineraryOpen((prev) => !prev)}
        onSelectPlace={handleSelectPlace}
        displayName={displayName}
        avatarUrl={avatarUrl}
        isProfileOpen={isProfileOpen}
        onToggleProfile={() => setIsProfileOpen((prev) => !prev)}
        showNotifications={showNotifications === true}
      />

      <PersistenceAlert
        error={persistenceError}
        onDismiss={() => setPersistenceError(null)}
      />

      {/* Floating Member Trips Card */}
      <TripsCard
        isOpen={isTripsCardOpen}
        onClose={() => setIsTripsCardOpen(false)}
        initialTrips={initialTrips}
      />

      {/* Confirmed Spots Card Drawer */}
      <ConfirmedSpotsCard
        isOpen={isConfirmedSpotsOpen}
        onClose={() => setIsConfirmedSpotsOpen(false)}
        pins={pins}
        isOrganizer={isOrganizer}
        onSelectPin={handleSelectConfirmedPin}
        onRevertPin={handleRevertPin}
      />

      {/* Centered Trip Itinerary Modal */}
      <ItineraryModal
        isOpen={isItineraryOpen}
        onClose={() => setIsItineraryOpen(false)}
        pins={pins}
        itineraryDays={initialItineraryDays}
        isOrganizer={isOrganizer}
        isDayFiltered={activeItineraryDayId !== null}
        onAssignPin={handleAssignPinToItineraryDay}
        onSetPinStartTime={handleSetPinStartTime}
        onReorderDayPins={handleReorderDayPins}
        onViewDaySpots={handleViewDaySpots}
        onViewAllDays={handleViewAllDays}
        onSelectPin={(pin) => {
          if (activeItineraryDayId && pin.itineraryDayId !== activeItineraryDayId) {
            setActiveItineraryDayId(null)
          }
          if (selectedCategories.length > 0 && !selectedCategories.includes(pin.category)) {
            handleClearCategories()
          }
          setIsItineraryOpen(false)
          handleSelectConfirmedPin(pin)
        }}
      />

      {/* Center Profile Modal Component */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        currentUserEmail={currentUserEmail}
        username={username}
        avatarUrl={avatarUrl}
        onUpdate={({ username: newUsername, avatarUrl: newAvatarUrl }) => {
          setUpdatedUsername(newUsername)
          if (newAvatarUrl !== undefined) {
            setUpdatedAvatarUrl(newAvatarUrl)
          }
        }}
      />

      {/* Full-screen Leaflet Map */}
      <DynamicLeafletMap
        pins={visibleMapPins}
        layerId="voyager"
        apiKey={cartoApiKey || process.env.NEXT_PUBLIC_CARTO_API_KEY}
        flyToTarget={flyToTarget}
        fitBoundsTarget={fitBoundsTarget}
        onMapClick={handleMapClick}
        onPinClick={handlePinClick}
      />

      {/* In-Place Pin Details, Voting, Edit, Delete, and Confirmation Card */}
      {selectedPin && (
        <PinVoteCard
          pin={selectedPin}
          currentUserEmail={currentUserEmail}
          currentUserId={currentUserId}
          isOrganizer={isOrganizer}
          expenses={getEventExpenses(initialExpenses, selectedPin.id)}
          onVoteChange={handleVoteChange}
          onConfirmToggle={handleConfirmToggle}
          onEdit={(pin) => setEditingPin(pin)}
          onDelete={handleDeletePin}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onClose={() => setSelectedPin(null)}
        />
      )}

      {/* Legend and category filter controls */}
      <CategoryLegend
        selectedCategories={selectedCategories}
        onToggleCategory={handleToggleCategory}
        onClearCategories={handleClearCategories}
      />

      {/* New Pin Modal Dialog: the category is mandatory */}
      {pendingPin && (
        <NewPinModal
          draft={pendingPin}
          onCreate={handleCreatePin}
          onCancel={() => setPendingPin(null)}
        />
      )}

      {/* Edit Pin Modal Dialog */}
      {editingPin && (
        <EditPinModal
          isOpen={Boolean(editingPin)}
          pin={editingPin}
          onSave={handleSavePinEdit}
          onClose={() => setEditingPin(null)}
        />
      )}
    </div>
  )
}
