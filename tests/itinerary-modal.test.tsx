/**
 * @file tests/itinerary-modal.test.tsx
 * @brief Component tests for ItineraryModal drag-and-drop, empty states, and organizer permissions.
 */

import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import { ItineraryModal } from '@/components/map/ItineraryModal'
import type { ItineraryDay, Pin } from '@/types/map'

afterEach(() => {
  cleanup()
})

const sampleDays: ItineraryDay[] = [
  { id: 'day-1', day: '2026-07-01' },
  { id: 'day-2', day: '2026-07-02' },
]

const confirmedPin1: Pin = {
  id: 'pin-1',
  tripId: 'trip-1',
  name: 'Torre de Belém',
  category: 'visit',
  lat: 38.69,
  lng: -9.21,
  proposedBy: 'org@planit.app',
  createdAt: '2026-06-01T00:00:00Z',
  isConfirmed: true,
  itineraryDayId: null,
}

const confirmedPin2: Pin = {
  id: 'pin-2',
  tripId: 'trip-1',
  name: 'Pastéis de Belém',
  category: 'food',
  lat: 38.697,
  lng: -9.203,
  proposedBy: 'org@planit.app',
  createdAt: '2026-06-01T00:00:00Z',
  isConfirmed: true,
  itineraryDayId: 'day-1',
}

const unconfirmedPin: Pin = {
  id: 'pin-3',
  tripId: 'trip-1',
  name: 'Unconfirmed Spot',
  category: 'activity',
  lat: 38.7,
  lng: -9.15,
  proposedBy: 'member@planit.app',
  createdAt: '2026-06-01T00:00:00Z',
  isConfirmed: false,
  itineraryDayId: null,
}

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

describe('ItineraryModal', () => {
  it('renders nothing when closed', () => {
    render(
      <ItineraryModal
        isOpen={false}
        onClose={vi.fn()}
        pins={[confirmedPin1]}
        itineraryDays={sampleDays}
        isOrganizer
      />
    )
    expect(screen.queryByTestId('itinerary-modal')).toBeNull()
  })

  it('keeps the Unassigned column empty when there are no confirmed places', () => {
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[unconfirmedPin]}
        itineraryDays={sampleDays}
        isOrganizer
      />
    )

    const unassigned = screen.getByTestId('itinerary-column-unassigned')
    expect(screen.getByTestId('itinerary-unassigned-count').textContent).toBe('0')
    expect(within(unassigned).queryByText('Unconfirmed Spot')).toBeNull()
  })

  it('shows no day columns when trip dates are not locked', () => {
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin1]}
        itineraryDays={[]}
        isOrganizer
      />
    )

    expect(screen.getByTestId('itinerary-no-locked-dates')).toBeTruthy()
    expect(screen.queryByTestId('itinerary-day-column-day-1')).toBeNull()
    expect(screen.getByText('Torre de Belém')).toBeTruthy()
  })

  it('renders unassigned confirmed spots on the left and locked days on the right', () => {
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin1, confirmedPin2, unconfirmedPin]}
        itineraryDays={sampleDays}
        isOrganizer
      />
    )

    const unassigned = screen.getByTestId('itinerary-column-unassigned')
    const day1 = screen.getByTestId('itinerary-day-column-day-1')
    const day2 = screen.getByTestId('itinerary-day-column-day-2')

    expect(within(unassigned).getByText('Torre de Belém')).toBeTruthy()
    expect(within(unassigned).queryByText('Pastéis de Belém')).toBeNull()
    expect(within(day1).getByText('Pastéis de Belém')).toBeTruthy()
    expect(within(day2).queryByTestId('itinerary-pin-card-pin-1')).toBeNull()
    expect(screen.queryByText('Unconfirmed Spot')).toBeNull()
  })

  it('shows a chronological timeline with event details and empty days', () => {
    const onSelectPin = vi.fn()
    const dayOnePin = { ...confirmedPin2, itineraryDayId: 'day-1' }
    const dayTwoPin = { ...confirmedPin1, itineraryDayId: 'day-2', startTime: '08:30' }
    const days = [
      { id: 'day-2', day: '2026-07-02' },
      { id: 'empty-day', day: '2026-07-03' },
      { id: 'day-1', day: '2026-07-01' },
    ]

    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[dayTwoPin, dayOnePin]}
        itineraryDays={days}
        onSelectPin={onSelectPin}
      />
    )

    fireEvent.click(screen.getByTestId('timeline-view-button'))

    const dayIds = Array.from(
      screen.getByTestId('itinerary-timeline').querySelectorAll('[data-testid^="timeline-day-"]')
    ).map((day) => day.getAttribute('data-testid'))
    expect(dayIds).toEqual([
      'timeline-day-day-1',
      'timeline-day-day-2',
      'timeline-day-empty-day',
    ])

    const event = screen.getByTestId('timeline-event-pin-2')
    expect(within(event).getByTestId('timeline-event-time-pin-2').textContent).toContain('No time set')
    expect(within(event).getByText('Food')).toBeTruthy()
    expect(screen.getByTestId('timeline-event-time-pin-1').textContent).toContain('08:30')
    fireEvent.click(within(event).getByTestId('timeline-event-name-pin-2'))
    expect(onSelectPin).toHaveBeenCalledWith(dayOnePin)

    expect(screen.getByTestId('timeline-empty-day-empty-day').textContent).toContain(
      'No events planned for this day.'
    )
  })

  it('allows the organizer to drag a confirmed spot from Unassigned to a day column', () => {
    const onAssignPin = vi.fn()
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin1, confirmedPin2]}
        itineraryDays={sampleDays}
        isOrganizer
        onAssignPin={onAssignPin}
      />
    )

    const card = screen.getByTestId('itinerary-pin-card-pin-1')
    const day2 = screen.getByTestId('itinerary-day-column-day-2')
    const dataTransfer = createDataTransfer('pin-1')

    expect(card.getAttribute('draggable')).toBe('true')

    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.dragOver(day2, { dataTransfer })
    fireEvent.drop(day2, { dataTransfer })

    expect(onAssignPin).toHaveBeenCalledWith('pin-1', 'day-2')
  })

  it('allows the organizer to drag a spot back to Unassigned', () => {
    const onAssignPin = vi.fn()
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin2]}
        itineraryDays={sampleDays}
        isOrganizer
        onAssignPin={onAssignPin}
      />
    )

    const card = screen.getByTestId('itinerary-pin-card-pin-2')
    const unassigned = screen.getByTestId('itinerary-column-unassigned')
    const dataTransfer = createDataTransfer('pin-2')

    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.dragOver(unassigned, { dataTransfer })
    fireEvent.drop(unassigned, { dataTransfer })

    expect(onAssignPin).toHaveBeenCalledWith('pin-2', null)
  })

  it('prevents non-organizers from dragging or dropping spots', () => {
    const onAssignPin = vi.fn()
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin1, confirmedPin2]}
        itineraryDays={sampleDays}
        isOrganizer={false}
        onAssignPin={onAssignPin}
      />
    )

    expect(screen.getByTestId('itinerary-readonly-badge')).toBeTruthy()
    const card = screen.getByTestId('itinerary-pin-card-pin-1')
    expect(card.getAttribute('draggable')).toBe('false')

    const day2 = screen.getByTestId('itinerary-day-column-day-2')
    const dataTransfer = createDataTransfer('pin-1')

    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.dragOver(day2, { dataTransfer })
    fireEvent.drop(day2, { dataTransfer })

    expect(onAssignPin).not.toHaveBeenCalled()
  })

  it('calls onSelectPin when clicking a spot name and clears drag state on dragLeave/dragEnd', () => {
    const onSelectPin = vi.fn()
    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={[confirmedPin1, confirmedPin2]}
        itineraryDays={sampleDays}
        isOrganizer
        onAssignPin={vi.fn()}
        onSelectPin={onSelectPin}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Torre de Belém' }))
    expect(onSelectPin).toHaveBeenCalledWith(confirmedPin1)

    const card = screen.getByTestId('itinerary-pin-card-pin-1')
    const unassigned = screen.getByTestId('itinerary-column-unassigned')
    const day2 = screen.getByTestId('itinerary-day-column-day-2')
    const dataTransfer = createDataTransfer('pin-1')

    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.dragOver(unassigned, { dataTransfer })
    fireEvent.dragLeave(unassigned)
    fireEvent.dragOver(day2, { dataTransfer })
    fireEvent.dragLeave(day2)
    fireEvent.dragEnd(card)
  })

  it('allows organizer to set and clear start time and reorder untimed events within a day', () => {
    const onSetPinStartTime = vi.fn()
    const onReorderDayPins = vi.fn()
    const day1Pins: Pin[] = [
      { ...confirmedPin2, id: 'pin-a', name: 'Stop A', itineraryDayId: 'day-1', itineraryOrder: 0 },
      { ...confirmedPin2, id: 'pin-b', name: 'Stop B', itineraryDayId: 'day-1', itineraryOrder: 1 },
      { ...confirmedPin2, id: 'pin-c', name: 'Stop C', itineraryDayId: 'day-1', startTime: '08:00', itineraryOrder: 2 },
    ]

    render(
      <ItineraryModal
        isOpen
        onClose={vi.fn()}
        pins={day1Pins}
        itineraryDays={sampleDays}
        isOrganizer
        onSetPinStartTime={onSetPinStartTime}
        onReorderDayPins={onReorderDayPins}
      />
    )

    fireEvent.change(screen.getByTestId('itinerary-pin-time-input-pin-a'), {
      target: { value: '10:30' },
    })
    expect(onSetPinStartTime).toHaveBeenCalledWith('pin-a', '10:30')

    fireEvent.click(screen.getByTestId('itinerary-pin-time-clear-pin-c'))
    expect(onSetPinStartTime).toHaveBeenCalledWith('pin-c', null)

    const cardB = screen.getByTestId('itinerary-pin-card-pin-b')
    const cardA = screen.getByTestId('itinerary-pin-card-pin-a')
    const dataTransfer = createDataTransfer('pin-b')

    fireEvent.dragStart(cardB, { dataTransfer })
    fireEvent.dragOver(cardA, { dataTransfer })
    fireEvent.dragLeave(cardA)
    fireEvent.dragOver(cardA, { dataTransfer })
    fireEvent.drop(cardA, { dataTransfer })

    expect(onReorderDayPins).toHaveBeenCalledWith('day-1', ['pin-b', 'pin-a'])
  })
})
