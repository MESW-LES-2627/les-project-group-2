import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const baseSession = {
  user: { id: 'org-1', email: 'organizer@planit.app' },
  profile: { username: 'Organizer' },
  trips: [
    {
      id: 'trip-404',
      name: 'Lisbon Schedule',
      destination: 'Portugal',
      organizer_id: 'org-1',
      state: 'Dates locked',
      locked_start_date: '2028-09-01',
      locked_end_date: '2028-09-02',
    },
  ],
  members: [
    { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
    { user_id: 'member-1', email: 'member@planit.app', display_name: 'Member', role: 'member' as const },
  ],
  itineraryDays: [
    { id: 'day-1', trip_id: 'trip-404', day: '2028-09-01' },
    { id: 'day-2', trip_id: 'trip-404', day: '2028-09-02' },
  ],
}

test.describe('US-4.4: Schedule and Reorder Events Within a Day', () => {
  test('Given an event in a day, when I set its start time, then the day\'s events are sorted by time', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      pins: [
        makePin({
          id: 'pin-lunch',
          trip_id: 'trip-404',
          name: 'Time Out Market',
          category: 'food',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
          start_time: '13:00',
          itinerary_order: 0,
        }),
        makePin({
          id: 'pin-tower',
          trip_id: 'trip-404',
          name: 'Belém Tower',
          category: 'visit',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
          start_time: null,
          itinerary_order: 1,
        }),
      ],
    })

    await page.goto('/trips/trip-404/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    const day1Col = page.getByTestId('itinerary-day-column-day-1')
    const cardsBefore = day1Col.locator('[data-testid^="itinerary-pin-card-"]')
    await expect(cardsBefore.nth(0)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-lunch')
    await expect(cardsBefore.nth(1)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-tower')

    const saveResponse = page.waitForResponse(
      (res) => res.request().method() === 'POST' && res.status() === 200
    )
    await page.getByTestId('itinerary-pin-time-input-pin-tower').fill('09:30')
    await saveResponse

    const cardsAfter = day1Col.locator('[data-testid^="itinerary-pin-card-"]')
    await expect(cardsAfter.nth(0)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-tower')
    await expect(cardsAfter.nth(1)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-lunch')
    await expect(page.getByTestId('itinerary-pin-time-badge-pin-tower')).toContainText('09:30')
  })

  test('Given events without a start time, when I drag them to a new position, then the new order is saved and shown to every member', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      pins: [
        makePin({
          id: 'pin-1',
          trip_id: 'trip-404',
          name: 'Belém Tower',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
          start_time: null,
          itinerary_order: 0,
        }),
        makePin({
          id: 'pin-2',
          trip_id: 'trip-404',
          name: 'Jerónimos Monastery',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
          start_time: null,
          itinerary_order: 1,
        }),
        makePin({
          id: 'pin-3',
          trip_id: 'trip-404',
          name: 'Castelo de São Jorge',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
          start_time: null,
          itinerary_order: 2,
        }),
      ],
    })

    await page.goto('/trips/trip-404/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    const day1Col = page.getByTestId('itinerary-day-column-day-1')
    const saveOrderResponse = page.waitForResponse(
      (res) => res.request().method() === 'POST' && res.status() === 200
    )
    await day1Col
      .getByTestId('itinerary-pin-card-pin-3')
      .dragTo(day1Col.getByTestId('itinerary-pin-card-pin-1'))
    await saveOrderResponse

    const cards = day1Col.locator('[data-testid^="itinerary-pin-card-"]')
    await expect(cards.nth(0)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-3')
    await expect(cards.nth(1)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-1')
    await expect(cards.nth(2)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-2')

    // Reload to confirm persistence across page loads
    await page.reload()
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await page.getByTestId('toggle-itinerary-button').click()
    const reloadedCards = page
      .getByTestId('itinerary-day-column-day-1')
      .locator('[data-testid^="itinerary-pin-card-"]')
    await expect(reloadedCards.nth(0)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-3')
    await expect(reloadedCards.nth(1)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-1')
    await expect(reloadedCards.nth(2)).toHaveAttribute('data-testid', 'itinerary-pin-card-pin-2')
  })
})
