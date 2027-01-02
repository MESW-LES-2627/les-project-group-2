import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { TripMapContainer } from '@/components/map/TripMapContainer'
import { Pin, PlaceSearchResult } from '@/types/map'
import { addVoteToPin } from '@/services/pin-votes'

vi.mock('@/app/entry/actions/auth', () => ({
  logout: vi.fn(),
}))

interface MockMapProps {
  pins: Pin[]
  layerId?: string
  apiKey?: string
  flyToTarget?: { lat: number; lng: number; zoom?: number } | null
  fitBoundsTarget?: Array<[number, number]> | null
  onMapClick: (lat: number, lng: number) => void
  onPinClick: (pin: Pin) => void
}

let capturedMapProps: MockMapProps | null = null

vi.mock('@/components/map/LeafletMap', () => ({
  default: (props: MockMapProps) => {
    capturedMapProps = props
    return (
      <div data-testid="mock-leaflet-map" data-pins-count={props.pins.length}>
        {props.pins.map((pin) => (
          <button
            key={pin.id}
            data-testid={`marker-${pin.id}`}
            onClick={() => props.onPinClick(pin)}
          >
            {pin.name}
          </button>
        ))}
        <button
          data-testid="trigger-map-click"
          onClick={() => props.onMapClick(38.71, -9.13)}
        >
          Click Map
        </button>
      </div>
    )
  },
}))

vi.mock('@/components/map/SearchBar', () => ({
  SearchBar: ({ onSelectPlace }: { onSelectPlace: (place: PlaceSearchResult) => void }) => (
    <div data-testid="mock-search-bar">
      <button
        data-testid="trigger-select-place"
        onClick={() =>
          onSelectPlace({
            placeId: 'loc-1',
            name: 'Guimarães',
            displayName: 'Guimarães, Portugal',
            lat: 41.4425,
            lon: -8.2918,
            type: 'city',
          })
        }
      >
        Select Place
      </button>
    </div>
  ),
}))

describe('TripMapContainer Unit Tests', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    capturedMapProps = null
  })

  const testPins: Pin[] = [
    {
      id: 'pin-belem',
      tripId: 'trip-lisbon',
      name: 'Torre de Belém',
      category: 'visit',
      lat: 38.6916,
      lng: -9.216,
      proposedBy: 'organizer@planit.app',
      date: '2026-11-15',
      createdAt: '2026-11-01T00:00:00Z',
      votes: [
        {
          id: 'v-existing-1',
          pinId: 'pin-belem',
          userId: 'friend1',
          userEmail: 'friend1@planit.app',
          date: '2026-11-15',
          createdAt: '2026-11-01T00:00:00Z',
        },
      ],
    },
    {
      id: 'pin-porto',
      tripId: 'trip-lisbon',
      name: 'Livraria Lello',
      category: 'visit',
      lat: 41.1469,
      lng: -8.6148,
      proposedBy: 'friend2@planit.app',
      date: '2026-11-17',
      createdAt: '2026-11-01T00:00:00Z',
      votes: [],
    },
  ]

  it('renders brand badge, user email, search bar, and controls', async () => {
    render(
      <TripMapContainer
        currentUserEmail="traveler@planit.app"
        cartoApiKey="carto-test-key"
      />
    )

    expect(screen.getByText('PlanIt')).toBeDefined()
    expect(screen.getByText('traveler@planit.app')).toBeDefined()
    expect(screen.queryByTitle('Sign out')).toBeNull()

    fireEvent.click(screen.getByTitle('traveler@planit.app'))
    expect(screen.getByTitle('Sign out')).toBeDefined()

    await waitFor(() => {
      expect(screen.getByTestId('mock-leaflet-map')).toBeDefined()
    })
  })

  it('drops a pin when selecting a search result', async () => {
    render(<TripMapContainer currentUserEmail="traveler@planit.app" />)

    const selectBtn = screen.getByTestId('trigger-select-place')
    fireEvent.click(selectBtn)
    fireEvent.click(screen.getByRole('radio', { name: 'Visit' }))
    fireEvent.click(screen.getByTestId('create-pin-button'))

    await waitFor(() => {
      expect(capturedMapProps?.pins).toHaveLength(1)
      expect(capturedMapProps?.pins[0].name).toBe('Guimarães')
      expect(capturedMapProps?.flyToTarget).toEqual({
        lat: 41.4425,
        lng: -8.2918,
        zoom: 14,
      })
    })
  })

  it('drops a new pin upon map click and opens voting card', async () => {
    render(<TripMapContainer />)

    await waitFor(() => {
      expect(screen.getByTestId('trigger-map-click')).toBeDefined()
    })

    fireEvent.click(screen.getByTestId('trigger-map-click'))
    fireEvent.click(screen.getByRole('radio', { name: 'Visit' }))
    fireEvent.click(screen.getByTestId('create-pin-button'))

    await waitFor(() => {
      expect(capturedMapProps?.pins).toHaveLength(1)
      expect(capturedMapProps?.pins[0].name).toBe('Point (38.710, -9.130)')
    })
  })

  it('allows voting and unvoting on a pin', async () => {
    render(
      <TripMapContainer
        currentUserEmail="pedro@planit.app"
        initialPins={testPins}
      />
    )

    await waitFor(() => {
      expect(screen.getByTestId('mock-leaflet-map')).toBeDefined()
    })

    const marker = screen.getByTestId('marker-pin-porto')
    fireEvent.click(marker)

    await waitFor(() => {
      expect(screen.getByTestId('pin-vote-card')).toBeDefined()
    })

    const voteBtn = screen.getByTestId('vote-pin-button')
    expect(voteBtn.textContent).toBe('Vote')
    expect(screen.getByTestId('pin-vote-count').textContent).toBe('0 votes')

    fireEvent.click(voteBtn)
    expect(screen.getByTestId('pin-vote-count').textContent).toBe('1 vote')
    expect(voteBtn.textContent).toBe('Remove vote')

    fireEvent.click(voteBtn)
    expect(screen.getByTestId('pin-vote-count').textContent).toBe('0 votes')
    expect(voteBtn.textContent).toBe('Vote')
  })

  it('handles vote idempotency in addVoteToPin', () => {
    const pin = testPins[0]
    expect(pin.votes?.length).toBe(1)
    const duplicate = addVoteToPin(pin, { email: 'friend1@planit.app' })
    expect(duplicate.votes?.length).toBe(1)
  })

  it('opens ConfirmedSpotsCard and ItineraryModal and handles pin selection, revert, and day assignment', async () => {
    const confirmedPin: Pin = {
      ...testPins[0],
      id: 'pin-confirmed',
      name: 'Belém Tower',
      isConfirmed: true,
      itineraryDayId: null,
    }
    const days = [
      { id: 'day-1', day: '2028-09-01' },
      { id: 'day-2', day: '2028-09-02' },
    ]

    render(
      <TripMapContainer
        tripId="demo-trip"
        isOrganizer
        currentUserEmail="pedro@planit.app"
        initialPins={[confirmedPin]}
        initialItineraryDays={days}
      />
    )

    // Toggle ConfirmedSpotsCard, select pin, and verify it closes while the spot modal opens
    fireEvent.click(screen.getByTestId('toggle-confirmed-spots-button'))
    expect(screen.getByTestId('confirmed-spots-card')).toBeDefined()
    fireEvent.click(screen.getByTestId('confirmed-spot-name-pin-confirmed'))
    expect(capturedMapProps?.flyToTarget).toEqual({
      lat: confirmedPin.lat,
      lng: confirmedPin.lng,
      zoom: 15,
    })
    await waitFor(() => {
      expect(screen.queryByTestId('confirmed-spots-card')).toBeNull()
    })
    expect(screen.getByTestId('pin-vote-card')).toBeDefined()
    expect(screen.getByTestId('pin-name').textContent).toBe('Belém Tower')
    fireEvent.click(screen.getByTestId('close-pin-card'))
    await waitFor(() => {
      expect(screen.queryByTestId('pin-vote-card')).toBeNull()
    })

    // Focus the confirmed pin on the map without opening the spot modal
    fireEvent.click(screen.getByTestId('toggle-confirmed-spots-button'))
    fireEvent.click(screen.getByTestId('focus-pin-button-pin-confirmed'))
    await waitFor(() => {
      expect(screen.queryByTestId('confirmed-spots-card')).toBeNull()
    })
    expect(capturedMapProps?.flyToTarget).toEqual({
      lat: confirmedPin.lat,
      lng: confirmedPin.lng,
      zoom: 15,
    })
    expect(screen.queryByTestId('pin-vote-card')).toBeNull()

    // Open ItineraryModal and assign pin to day-1
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    expect(screen.getByTestId('itinerary-modal')).toBeDefined()

    const card = screen.getByTestId('itinerary-pin-card-pin-confirmed')
    const day1 = screen.getByTestId('itinerary-day-column-day-1')
    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) { this.data[k] = v },
      getData(k: string) { return this.data[k] ?? '' },
      effectAllowed: 'move',
      dropEffect: 'move',
    }
    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.dragOver(day1, { dataTransfer })
    fireEvent.drop(day1, { dataTransfer })

    expect(day1.textContent).toContain('Belém Tower')

    // Click pin inside ItineraryModal to fly to it and close modal
    fireEvent.click(within(day1).getByRole('button', { name: 'Belém Tower' }))
    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })

    // Reopen and close via close button
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('close-itinerary-modal'))
    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })

    // Close spot modal, reopen ConfirmedSpotsCard, and revert pin from the list
    if (screen.queryByTestId('pin-vote-card')) {
      fireEvent.click(screen.getByTestId('close-pin-card'))
      await waitFor(() => {
        expect(screen.queryByTestId('pin-vote-card')).toBeNull()
      })
    }
    fireEvent.click(screen.getByTestId('toggle-confirmed-spots-button'))
    await waitFor(() => {
      expect(screen.getByTestId('confirmed-spots-card')).toBeDefined()
    })
    fireEvent.click(screen.getByTestId('revert-pin-from-list-pin-confirmed'))
    expect(screen.getByTestId('toggle-confirmed-spots-button').textContent).toContain('Confirmed (0)')
    expect(screen.queryByTestId('pin-vote-card')).toBeNull()
  })

  it('centers the map on an event selected from the timeline', async () => {
    const eventPin: Pin = {
      ...testPins[0],
      id: 'timeline-pin',
      name: 'Timeline spot',
      lat: 41.15,
      lng: -8.61,
      isConfirmed: true,
      itineraryDayId: 'timeline-day',
    }

    render(
      <TripMapContainer
        tripId="default"
        initialPins={[eventPin]}
        initialItineraryDays={[{ id: 'timeline-day', day: '2028-09-01' }]}
      />
    )

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('timeline-view-button'))
    fireEvent.click(screen.getByTestId('timeline-event-name-timeline-pin'))

    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })
    expect(capturedMapProps?.flyToTarget).toEqual({
      lat: eventPin.lat,
      lng: eventPin.lng,
      zoom: 15,
    })
  })

  it('filters map pins to a specific itinerary day via View spots, auto-assigns new pins to that day, and restores all via All days', async () => {
    const day1Pin: Pin = {
      ...testPins[0],
      id: 'pin-day1',
      name: 'Belém Tower',
      lat: 38.6916,
      lng: -9.216,
      isConfirmed: true,
      itineraryDayId: 'day-1',
    }
    const day2Pin: Pin = {
      ...testPins[1],
      id: 'pin-day2',
      name: 'Ribeira',
      lat: 41.1406,
      lng: -8.613,
      isConfirmed: true,
      itineraryDayId: 'day-2',
    }
    const days = [
      { id: 'day-1', day: '2028-09-01' },
      { id: 'day-2', day: '2028-09-02' },
    ]

    render(
      <TripMapContainer
        tripId="default"
        isOrganizer
        currentUserEmail="pedro@planit.app"
        initialPins={[day1Pin, day2Pin]}
        initialItineraryDays={days}
      />
    )

    expect(capturedMapProps?.pins).toHaveLength(2)

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('view-day-spots-day-1'))

    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })
    expect(capturedMapProps?.pins.map((p) => p.id)).toEqual(['pin-day1'])
    expect(capturedMapProps?.fitBoundsTarget).toEqual([[38.6916, -9.216]])

    // Creating a new pin while viewing day-1 automatically assigns it to day-1
    fireEvent.click(screen.getByTestId('trigger-map-click'))
    fireEvent.click(screen.getByRole('radio', { name: 'Visit' }))
    fireEvent.click(screen.getByTestId('create-pin-button'))

    await waitFor(() => {
      expect(capturedMapProps?.pins).toHaveLength(2)
      expect(capturedMapProps?.pins[1].itineraryDayId).toBe('day-1')
      expect(capturedMapProps?.pins[1].isConfirmed).toBe(true)
    })

    // Open ItineraryModal and click "All days" at the bottom of Unassigned
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    const unassignedCol = screen.getByTestId('itinerary-column-unassigned')
    fireEvent.click(within(unassignedCol).getByTestId('view-all-days-button'))

    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })
    expect(capturedMapProps?.pins).toHaveLength(3)
  })
})
