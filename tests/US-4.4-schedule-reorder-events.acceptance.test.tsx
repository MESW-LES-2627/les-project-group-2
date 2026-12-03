/**
 * @file tests/US-4.4-schedule-reorder-events.acceptance.test.tsx
 * @brief Acceptance tests for US-4.4: Schedule and Reorder Events Within a Day.
 */

import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { TripMapContainer } from '@/components/map/TripMapContainer'
import { ItineraryModal } from '@/components/map/ItineraryModal'
import * as itineraryActions from '@/app/trips/actions/itinerary'
import type { ItineraryDay, Pin } from '@/types/map'

vi.mock('@/app/entry/actions/auth', () => ({ logout: vi.fn() }))

vi.mock('@/components/map/LeafletMap', () => ({
  default: ({ pins }: { pins: Pin[] }) => (
    <div data-testid="mock-leaflet-map" data-pins-count={pins.length} />
  ),
}))

vi.mock('@/components/map/SearchBar', () => ({
  SearchBar: () => <div data-testid="mock-search-bar" />,
}))

vi.mock('@/app/trips/actions/itinerary', async () => {
  const actual = await vi.importActual<typeof itineraryActions>('@/app/trips/actions/itinerary')
  return {
    ...actual,
    assignPinToItineraryDayAction: vi.fn().mockResolvedValue({ success: true }),
    setPinStartTimeAction: vi.fn().mockResolvedValue({ success: true }),
    reorderItineraryDayPinsAction: vi.fn().mockResolvedValue({ success: true }),
  }
})

function createDataTransfer(pinId: string) {
  const store: Record<string, string> = { 'text/plain': pinId }
  return {
    setData: (type: string, value: string) => {
      store[type] = value
    },
    getData: (type: string) => store[type] ?? '',
    effectAllowed: 'move',
    dropEffect: 'move',
  }
}

const days: ItineraryDay[] = [
  { id: 'day-1', day: '2028-09-01' },
  { id: 'day-2', day: '2028-09-02' },
]

const basePins: Pin[] = [
  {
    id: 'pin-1',
    tripId: 'trip-44',
    name: 'Morning Bakery',
    category: 'food',
    lat: 38.71,
    lng: -9.14,
    proposedBy: 'org@planit.app',
    createdAt: '2028-01-01T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
    startTime: null,
    itineraryOrder: 0,
  },
  {
    id: 'pin-2',
    tripId: 'trip-44',
    name: 'Castle Visit',
    category: 'visit',
    lat: 38.713,
    lng: -9.133,
    proposedBy: 'org@planit.app',
    createdAt: '2028-01-02T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
    startTime: '14:00',
    itineraryOrder: 1,
  },
  {
    id: 'pin-3',
    tripId: 'trip-44',
    name: 'Sunset Viewpoint',
    category: 'visit',
    lat: 38.715,
    lng: -9.131,
    proposedBy: 'org@planit.app',
    createdAt: '2028-01-03T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
    startTime: null,
    itineraryOrder: 2,
  },
]

describe('US-4.4: Schedule and Reorder Events Within a Day', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('AC1: setting a start time sorts the day events chronologically and persists it', async () => {
    render(
      <TripMapContainer
        tripId="trip-44"
        currentUserId="org-1"
        currentUserEmail="org@planit.app"
        initialPins={basePins}
        initialItineraryDays={days}
        isOrganizer
      />
    )

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    const day1Col = screen.getByTestId('itinerary-day-column-day-1')

    // Initially: timed (14:00 Castle Visit) first, then untimed (Morning Bakery, Sunset Viewpoint)
    let cards = within(day1Col).getAllByTestId(/^itinerary-pin-card-/)
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'itinerary-pin-card-pin-2',
      'itinerary-pin-card-pin-1',
      'itinerary-pin-card-pin-3',
    ])

    // Set Morning Bakery to 09:00 -> sorts before 14:00 Castle Visit
    fireEvent.change(screen.getByTestId('itinerary-pin-time-input-pin-1'), {
      target: { value: '09:00' },
    })

    await waitFor(() =>
      expect(itineraryActions.setPinStartTimeAction).toHaveBeenCalledWith(
        'trip-44',
        'pin-1',
        '09:00'
      )
    )

    cards = within(day1Col).getAllByTestId(/^itinerary-pin-card-/)
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'itinerary-pin-card-pin-1',
      'itinerary-pin-card-pin-2',
      'itinerary-pin-card-pin-3',
    ])
    expect(screen.getByTestId('itinerary-pin-time-badge-pin-1').textContent).toContain('09:00')
  })

  it('AC2: dragging untimed events to a new position saves the new order and renders it for every member', async () => {
    const untimedPins: Pin[] = [
      { ...basePins[0], startTime: null, itineraryOrder: 0 },
      { ...basePins[1], startTime: null, itineraryOrder: 1 },
      { ...basePins[2], startTime: null, itineraryOrder: 2 },
    ]

    render(
      <TripMapContainer
        tripId="trip-44"
        currentUserId="org-1"
        currentUserEmail="org@planit.app"
        initialPins={untimedPins}
        initialItineraryDays={days}
        isOrganizer
      />
    )

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    const day1Col = screen.getByTestId('itinerary-day-column-day-1')

    const pin3Card = screen.getByTestId('itinerary-pin-card-pin-3')
    const pin1Card = screen.getByTestId('itinerary-pin-card-pin-1')
    const dt = createDataTransfer('pin-3')

    fireEvent.dragStart(pin3Card, { dataTransfer: dt })
    fireEvent.dragOver(pin1Card, { dataTransfer: dt })
    fireEvent.drop(pin1Card, { dataTransfer: dt })
    fireEvent.dragEnd(pin3Card)

    await waitFor(() =>
      expect(itineraryActions.reorderItineraryDayPinsAction).toHaveBeenCalledWith(
        'trip-44',
        'day-1',
        ['pin-3', 'pin-1', 'pin-2']
      )
    )

    const cards = within(day1Col).getAllByTestId(/^itinerary-pin-card-/)
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'itinerary-pin-card-pin-3',
      'itinerary-pin-card-pin-1',
      'itinerary-pin-card-pin-2',
    ])

    // Verify a non-organizer member sees the persisted order & time badges in read-only mode
    cleanup()
    const savedPins: Pin[] = [
      { ...basePins[0], startTime: '09:00', itineraryOrder: 1 },
      { ...basePins[1], startTime: null, itineraryOrder: 2 },
      { ...basePins[2], startTime: null, itineraryOrder: 0 },
    ]
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={savedPins}
        itineraryDays={days}
        isOrganizer={false}
      />
    )

    const memberDay1Col = screen.getByTestId('itinerary-day-column-day-1')
    const memberCards = within(memberDay1Col).getAllByTestId(/^itinerary-pin-card-/)
    expect(memberCards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'itinerary-pin-card-pin-1',
      'itinerary-pin-card-pin-3',
      'itinerary-pin-card-pin-2',
    ])
    expect(screen.getByTestId('itinerary-pin-time-badge-pin-1').textContent).toContain('09:00')
    expect(screen.queryByTestId('itinerary-pin-time-input-pin-1')).toBeNull()
  })
})
