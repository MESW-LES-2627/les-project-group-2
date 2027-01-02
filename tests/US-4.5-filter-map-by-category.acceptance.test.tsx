/**
 * @file tests/US-4.5-filter-map-by-category.acceptance.test.tsx
 * @brief Acceptance tests for US-4.5: Filter Map by Category.
 */

import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TripMapContainer } from '@/components/map/TripMapContainer'
import type { ItineraryDay, Pin } from '@/types/map'

vi.mock('@/app/entry/actions/auth', () => ({ logout: vi.fn() }))

vi.mock('@/components/map/LeafletMap', () => ({
  default: ({ pins, onPinClick }: { pins: Pin[]; onPinClick: (pin: Pin) => void }) => (
    <div data-testid="mock-leaflet-map" data-pins-count={pins.length}>
      {pins.map((pin) => (
        <button key={pin.id} data-testid={`marker-${pin.id}`} onClick={() => onPinClick(pin)}>
          {pin.name}
        </button>
      ))}
    </div>
  ),
}))

vi.mock('@/components/map/SearchBar', () => ({
  SearchBar: () => <div data-testid="mock-search-bar" />,
}))

const itineraryDays: ItineraryDay[] = [
  { id: 'day-1', day: '2028-09-01' },
  { id: 'day-2', day: '2028-09-02' },
]

const pins: Pin[] = [
  {
    id: 'pin-food-day1',
    tripId: 'trip-45',
    name: 'Time Out Market',
    category: 'food',
    lat: 38.707,
    lng: -9.146,
    proposedBy: 'member@planit.app',
    createdAt: '2028-01-01T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
  },
  {
    id: 'pin-visit-day1',
    tripId: 'trip-45',
    name: 'Belém Tower',
    category: 'visit',
    lat: 38.6916,
    lng: -9.216,
    proposedBy: 'member@planit.app',
    createdAt: '2028-01-01T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-1',
  },
  {
    id: 'pin-food-day2',
    tripId: 'trip-45',
    name: 'Ribeira Tasca',
    category: 'food',
    lat: 41.1406,
    lng: -8.613,
    proposedBy: 'member@planit.app',
    createdAt: '2028-01-01T00:00:00Z',
    isConfirmed: true,
    itineraryDayId: 'day-2',
  },
  {
    id: 'pin-stay-unassigned',
    tripId: 'trip-45',
    name: 'Alfama Loft',
    category: 'stay',
    lat: 38.712,
    lng: -9.13,
    proposedBy: 'member@planit.app',
    createdAt: '2028-01-01T00:00:00Z',
    isConfirmed: false,
    itineraryDayId: null,
  },
]

describe('US-4.5: Filter Map by Category', () => {
  afterEach(() => {
    cleanup()
  })

  it('AC1: selecting one or more categories shows only pins of those categories and clearing restores all', async () => {
    render(
      <TripMapContainer
        tripId="trip-45"
        currentUserId="m-1"
        currentUserEmail="member@planit.app"
        initialPins={pins}
        initialItineraryDays={itineraryDays}
      />
    )

    const map = await screen.findByTestId('mock-leaflet-map')
    expect(map.getAttribute('data-pins-count')).toBe('4')

    // Select 'food'
    fireEvent.click(screen.getByTestId('category-filter-food'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('2')
    expect(screen.getByTestId('marker-pin-food-day1')).toBeTruthy()
    expect(screen.getByTestId('marker-pin-food-day2')).toBeTruthy()
    expect(screen.queryByTestId('marker-pin-visit-day1')).toBeNull()
    expect(screen.queryByTestId('marker-pin-stay-unassigned')).toBeNull()

    // Add 'stay' to active selection
    fireEvent.click(screen.getByTestId('category-filter-stay'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('3')
    expect(screen.getByTestId('marker-pin-stay-unassigned')).toBeTruthy()
    expect(screen.queryByTestId('marker-pin-visit-day1')).toBeNull()

    // Clear category filter
    fireEvent.click(screen.getByTestId('category-filter-clear'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('4')
  })

  it('AC2: when both category filter and day filter are active, only pins matching both are shown', async () => {
    render(
      <TripMapContainer
        tripId="trip-45"
        currentUserId="m-1"
        currentUserEmail="member@planit.app"
        initialPins={pins}
        initialItineraryDays={itineraryDays}
      />
    )

    await screen.findByTestId('mock-leaflet-map')

    // Filter by Day 1 first
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('view-day-spots-day-1'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('2')
    expect(screen.getByTestId('marker-pin-food-day1')).toBeTruthy()
    expect(screen.getByTestId('marker-pin-visit-day1')).toBeTruthy()

    // Now also filter by 'food' -> only Day 1 + food remains
    fireEvent.click(screen.getByTestId('category-filter-food'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('1')
    expect(screen.getByTestId('marker-pin-food-day1')).toBeTruthy()
    expect(screen.queryByTestId('marker-pin-visit-day1')).toBeNull()
    expect(screen.queryByTestId('marker-pin-food-day2')).toBeNull()

    // Clear day filter ("All days") while category filter stays active -> both food pins appear
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('view-all-days-button'))
    expect(screen.getByTestId('mock-leaflet-map').getAttribute('data-pins-count')).toBe('2')
    expect(screen.getByTestId('marker-pin-food-day1')).toBeTruthy()
    expect(screen.getByTestId('marker-pin-food-day2')).toBeTruthy()
  })

  it('reveals a selected timeline marker and clears only the filters that hide it', async () => {
    render(
      <TripMapContainer
        tripId="trip-45"
        currentUserId="m-1"
        currentUserEmail="member@planit.app"
        initialPins={pins}
        initialItineraryDays={itineraryDays}
      />
    )

    await screen.findByTestId('mock-leaflet-map')
    fireEvent.click(screen.getByTestId('category-filter-food'))
    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('view-day-spots-day-1'))
    expect(screen.queryByTestId('marker-pin-food-day2')).toBeNull()

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('timeline-view-button'))
    fireEvent.click(screen.getByTestId('timeline-event-name-pin-food-day2'))

    expect(screen.getByTestId('marker-pin-food-day2')).toBeTruthy()
    expect(screen.queryByTestId('marker-pin-visit-day1')).toBeNull()

    fireEvent.click(screen.getByTestId('toggle-itinerary-button'))
    fireEvent.click(screen.getByTestId('timeline-view-button'))
    fireEvent.click(screen.getByTestId('timeline-event-name-pin-visit-day1'))

    expect(screen.getByTestId('marker-pin-visit-day1')).toBeTruthy()
    await waitFor(() => {
      expect(screen.queryByTestId('itinerary-modal')).toBeNull()
    })
  })
})
