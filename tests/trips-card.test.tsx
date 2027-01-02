import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { TripsCard } from '@/components/map/TripsCard'
import { TripMapContainer } from '@/components/map/TripMapContainer'
import type {
  UserMemberTrip,
  TripDateItem,
} from '@/app/trips/actions/get-member-trips'
import type { Pin } from '@/types/map'
import * as navigation from 'next/navigation'

const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  redirect: vi.fn(),
}))

vi.mock('@/app/entry/actions/auth', () => ({
  logout: vi.fn(),
}))

vi.mock('@/components/map/LeafletMap', () => ({
  default: () => <div data-testid="mock-leaflet-map" />,
}))

vi.mock('@/components/map/SearchBar', () => ({
  SearchBar: () => <div data-testid="mock-search-bar" />,
}))

function makeTrip(overrides: Partial<UserMemberTrip> = {}): UserMemberTrip {
  return {
    id: 'trip-10',
    name: 'Lisbon Food Tour',
    destination: 'Lisbon, Portugal',
    description: 'Pastéis de Belém and grilled sardines',
    state: 'confirmed',
    created_at: '2026-03-01T00:00:00Z',
    organizer_id: 'user-99',
    trip_dates: [
      {
        date_id: 'd-1',
        date_itself: '2026-08-10T11:00:00Z',
        event: 'Food Tasting Tour',
      },
      {
        date_id: 'd-2',
        date_itself: '2026-08-11T19:30:00Z',
        event: 'Fado Dinner in Alfama',
      },
    ],
    ...overrides,
  }
}

function makePin(overrides: Partial<Pin> = {}): Pin {
  return {
    id: 'pin-1',
    tripId: 'trip-1',
    name: 'Belém Tower',
    description: 'Historical fortress',
    category: 'visit',
    lat: 38.6916,
    lng: -9.216,
    proposedBy: 'organizer@planit.app',
    createdAt: '2026-06-01T00:00:00Z',
    votes: [],
    isConfirmed: true,
    ...overrides,
  }
}

describe('TripsCard component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the app name, section title, create trip link, and empty state', () => {
    render(<TripsCard trips={[]} />)

    expect(screen.getByText('PlanIt')).toBeDefined()
    expect(screen.getByText('My Trips')).toBeDefined()
    expect(screen.getByTestId('no-trips-message')).toBeDefined()
    expect(
      screen.getByText('You are not associated with any trips as a member yet.')
    ).toBeDefined()

    const newTripLink = screen.getByRole('button', { name: /create trip/i })
    expect(newTripLink.getAttribute('href')).toBe('/trips/new')
  })

  it('renders expandable trip rectangles with name, state, and dates list', () => {
    const trips: UserMemberTrip[] = [
      makeTrip(),
      makeTrip({
        id: 'trip-20',
        name: 'Madeira Hiking',
        destination: null,
        description: null,
        state: null,
        created_at: null,
        organizer_id: null,
        trip_dates: [],
      }),
      makeTrip({
        id: 'trip-30',
        name: 'Porto Discovery',
        destination: 'Porto',
        description: 'River cruise',
        state: 'planning',
        created_at: null,
        organizer_id: null,
        trip_dates: [
          {
            date_id: 'd-3',
            date_itself: null,
            event: 'Boat ride on Douro',
          } as TripDateItem,
        ],
      }),
    ]

    render(<TripsCard trips={trips} activeTripId="trip-10" confirmedCounts={{ 'trip-10': 2 }} />)

    expect(screen.getByText('Lisbon Food Tour')).toBeDefined()
    expect(screen.getByText('Madeira Hiking')).toBeDefined()
    expect(screen.getByText('Porto Discovery')).toBeDefined()

    // Destination and state previews
    expect(screen.getByText('Lisbon, Portugal')).toBeDefined()
    expect(screen.getByText('confirmed')).toBeDefined()
    expect(screen.getByText('Planning')).toBeDefined()
    expect(screen.getByText('On map')).toBeDefined()
    expect(screen.getByText('Confirmed (2)')).toBeDefined()

    // Only the active map trip shows its map action buttons.
    const activeCard = screen.getByTestId('trip-rectangle-trip-10')
    const inactiveCard = screen.getByTestId('trip-rectangle-trip-20')
    expect(within(activeCard).getByTestId('toggle-confirmed-spots-button')).toBeDefined()
    expect(within(activeCard).getByTestId('toggle-itinerary-button')).toBeDefined()
    expect(within(inactiveCard).queryByTestId('toggle-confirmed-spots-button')).toBeNull()
    expect(within(inactiveCard).queryByTestId('toggle-itinerary-button')).toBeNull()

    // Expand first trip
    const expandBtn1 = screen.getByTestId('trip-expand-btn-trip-10')
    fireEvent.click(expandBtn1)

    const details1 = screen.getByTestId('trip-details-trip-10')
    expect(details1).toBeDefined()
    expect(screen.getByText('Pastéis de Belém and grilled sardines')).toBeDefined()
    expect(screen.getByText('Food Tasting Tour')).toBeDefined()
    expect(screen.getByText('Fado Dinner in Alfama')).toBeDefined()

    // Clicking expand again collapses it
    fireEvent.click(expandBtn1)
    expect(screen.queryByTestId('trip-details-trip-10')).toBeNull()

    // Expand second trip without dates -> should display "Dates not set"
    fireEvent.click(screen.getByTestId('trip-expand-btn-trip-20'))
    expect(screen.getByTestId('trip-details-trip-20')).toBeDefined()
    expect(screen.getAllByText('Dates not set').length).toBeGreaterThan(0)

    // Expand third trip with event without date -> displays "Dates not set" for that event
    fireEvent.click(screen.getByTestId('trip-expand-btn-trip-30'))
    expect(screen.getByText('Boat ride on Douro')).toBeDefined()
  })

  it('invokes confirmed spots and itinerary callbacks for the active trip without navigating', () => {
    const onOpenConfirmedSpots = vi.fn()
    const onOpenItinerary = vi.fn()
    const trip = makeTrip({
      id: 'trip-abc',
      name: 'Coimbra University Visit',
      destination: 'Coimbra',
      state: 'ongoing',
      trip_dates: [],
    })

    render(
      <TripsCard
        trips={[trip]}
        activeTripId="trip-abc"
        onOpenConfirmedSpots={onOpenConfirmedSpots}
        onOpenItinerary={onOpenItinerary}
      />
    )

    const card = screen.getByTestId('trip-rectangle-trip-abc')
    const confirmedButton = within(card).getByTestId('toggle-confirmed-spots-button')
    const itineraryButton = within(card).getByTestId('toggle-itinerary-button')

    expect(confirmedButton.getAttribute('data-trip-id')).toBe('trip-abc')
    expect(itineraryButton.getAttribute('data-trip-id')).toBe('trip-abc')

    fireEvent.click(confirmedButton)
    expect(onOpenConfirmedSpots).toHaveBeenCalledWith(trip)
    expect(mockPush).not.toHaveBeenCalled()

    fireEvent.click(itineraryButton)
    expect(onOpenItinerary).toHaveBeenCalledWith(trip)
    expect(mockPush).not.toHaveBeenCalled()

    fireEvent.keyDown(confirmedButton, { key: 'Enter' })
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('does not render map actions when no trip is selected on the map', () => {
    const trip = makeTrip({ id: 'trip-abc', trip_dates: [] })

    render(<TripsCard trips={[trip]} />)

    expect(screen.queryByTestId('toggle-confirmed-spots-button')).toBeNull()
    expect(screen.queryByTestId('toggle-itinerary-button')).toBeNull()
  })

  it('navigates to a trip page when clicking or keyboard activating a trip rectangle', () => {
    const trip = makeTrip({
      id: 'trip-abc',
      name: 'Coimbra University Visit',
      destination: 'Coimbra',
      state: 'ongoing',
      trip_dates: [],
    })

    render(<TripsCard trips={[trip]} />)

    const tripRect = screen.getByTestId('trip-rectangle-trip-abc')

    fireEvent.click(tripRect)
    expect(mockPush).toHaveBeenCalledWith('/trips/trip-abc')

    mockPush.mockClear()
    fireEvent.keyDown(tripRect, { key: 'Enter' })
    expect(mockPush).toHaveBeenCalledWith('/trips/trip-abc')

    mockPush.mockClear()
    fireEvent.keyDown(tripRect, { key: ' ' })
    expect(mockPush).toHaveBeenCalledWith('/trips/trip-abc')

    mockPush.mockClear()
    fireEvent.keyDown(tripRect, { key: 'a' })
    expect(mockPush).not.toHaveBeenCalled()

    mockPush.mockClear()
    fireEvent.click(screen.getByTestId('trip-expand-btn-trip-abc'))
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('handles router not being available without errors', () => {
    const routerSpy = vi.spyOn(navigation, 'useRouter').mockImplementation(() => {
      throw new Error('No router')
    })

    const trip = makeTrip({ id: 'trip-fallback', name: 'Fallback Trip', trip_dates: [] })
    render(<TripsCard trips={[trip]} />)

    const tripRect = screen.getByTestId('trip-rectangle-trip-fallback')
    expect(() => fireEvent.click(tripRect)).not.toThrow()
    routerSpy.mockRestore()
  })
})

describe('TripMapContainer integration with TripsCard', () => {
  const activeTrip = makeTrip({
    id: 'trip-1',
    name: 'Active Trip',
    organizer_id: 'user-1',
    trip_dates: [],
  })
  const otherTrip = makeTrip({
    id: 'trip-2',
    name: 'Other Trip',
    organizer_id: 'user-2',
    state: 'Planning',
    trip_dates: [],
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('always shows the member trips panel with actions only for the selected map trip', async () => {
    render(
      <TripMapContainer
        tripId="trip-1"
        currentUserId="user-1"
        currentUserEmail="user1@planit.app"
        initialTrips={[activeTrip, otherTrip]}
        initialPins={[makePin({ id: 'active-pin', tripId: 'trip-1' })]}
        isOrganizer
      />
    )

    expect(screen.queryByTestId('toggle-trips-card-button')).toBeNull()
    expect(screen.getByRole('region', { name: 'Member trips panel' })).toBeDefined()
    expect(screen.getByText('Active Trip')).toBeDefined()
    expect(screen.getByText('Other Trip')).toBeDefined()

    const activeCard = screen.getByTestId('trip-rectangle-trip-1')
    const otherCard = screen.getByTestId('trip-rectangle-trip-2')
    expect(within(activeCard).getByTestId('toggle-confirmed-spots-button').textContent).toContain(
      'Confirmed (1)'
    )
    expect(within(otherCard).queryByTestId('toggle-confirmed-spots-button')).toBeNull()
    expect(within(otherCard).queryByTestId('toggle-itinerary-button')).toBeNull()

    fireEvent.click(within(activeCard).getByTestId('toggle-confirmed-spots-button'))
    const modal = screen.getByTestId('confirmed-spots-card')
    expect(within(modal).getByTestId('confirmed-spot-name-active-pin')).toBeDefined()

    // Clicking the active trip button again closes the modal.
    fireEvent.click(within(activeCard).getByTestId('toggle-confirmed-spots-button'))
    await waitFor(() => {
      expect(screen.queryByTestId('confirmed-spots-card')).toBeNull()
    })

    // Opening and closing the active trip itinerary modal.
    fireEvent.click(within(activeCard).getByTestId('toggle-itinerary-button'))
    expect(screen.getByTestId('itinerary-modal')).toBeDefined()
    fireEvent.click(screen.getByTestId('close-itinerary-modal'))
    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })
  })
})
