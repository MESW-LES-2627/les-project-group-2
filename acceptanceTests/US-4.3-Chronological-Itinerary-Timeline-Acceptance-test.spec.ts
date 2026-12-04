import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const baseSession = {
  user: { id: 'org-1', email: 'organizer@planit.app' },
  profile: { username: 'Organizer' },
  trips: [
    {
      id: 'trip-403',
      name: 'Portugal Highlights',
      destination: 'Portugal',
      organizer_id: 'org-1',
      state: 'Dates locked',
      locked_start_date: '2028-09-01',
      locked_end_date: '2028-09-03',
    },
  ],
  members: [
    { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
  ],
  itineraryDays: [
    { id: 'day-3', trip_id: 'trip-403', day: '2028-09-03' },
    { id: 'day-1', trip_id: 'trip-403', day: '2028-09-01' },
    { id: 'day-2', trip_id: 'trip-403', day: '2028-09-02' },
  ],
  pins: [
    makePin({
      id: 'pin-porto',
      trip_id: 'trip-403',
      name: 'Porto Dinner',
      category: 'food',
      lat: 41.1406,
      lng: -8.613,
      is_confirmed: true,
      itinerary_day_id: 'day-1',
    }),
    makePin({
      id: 'pin-faro',
      trip_id: 'trip-403',
      name: 'Faro Stay',
      category: 'stay',
      lat: 37.0194,
      lng: -7.9304,
      is_confirmed: true,
      itinerary_day_id: 'day-3',
    }),
  ],
}

async function openTimeline(page: import('@playwright/test').Page) {
  await page.goto('/trips/trip-403/map')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await page.getByTestId('toggle-itinerary-button').click()
  await expect(page.getByTestId('itinerary-modal')).toBeVisible()
  await page.getByTestId('timeline-view-button').click()
  await expect(page.getByTestId('itinerary-timeline')).toBeVisible()
}

test.describe('US-4.3: Chronological Itinerary Timeline', () => {
  test('Given the trip has events, then the timeline groups them by chronological day and shows empty days and event details', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await openTimeline(page)

    const days = page.locator('[data-testid^="timeline-day-"]')
    await expect(days).toHaveCount(3)
    await expect(days.nth(0)).toHaveAttribute('data-testid', 'timeline-day-day-1')
    await expect(days.nth(1)).toHaveAttribute('data-testid', 'timeline-day-day-2')
    await expect(days.nth(2)).toHaveAttribute('data-testid', 'timeline-day-day-3')

    const firstDay = page.getByTestId('timeline-day-day-1')
    const emptyDay = page.getByTestId('timeline-day-day-2')
    const thirdDay = page.getByTestId('timeline-day-day-3')

    await expect(firstDay.getByTestId('timeline-event-name-pin-porto')).toHaveText('Porto Dinner')
    await expect(firstDay.getByTestId('timeline-event-time-pin-porto')).toContainText('No time set')
    await expect(firstDay).toContainText('Food')
    await expect(emptyDay.getByTestId('timeline-empty-day-day-2')).toHaveText(
      'No events planned for this day.'
    )
    await expect(thirdDay.getByTestId('timeline-event-name-pin-faro')).toHaveText('Faro Stay')
    await expect(thirdDay).toContainText('Stay')
  })

  test('Given I click a timeline event, then the map centers on that spot', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await openTimeline(page)

    await page.getByTestId('timeline-event-name-pin-porto').click()
    await expect(page.getByTestId('itinerary-modal')).toHaveCount(0)

    const map = page.locator('.leaflet-container')
    const marker = page.getByTitle('★ Porto Dinner (Confirmed)')
    await expect.poll(async () => {
      const [mapBounds, markerBounds] = await Promise.all([
        map.boundingBox(),
        marker.boundingBox(),
      ])
      if (!mapBounds || !markerBounds) return Number.POSITIVE_INFINITY

      const markerTipX = markerBounds.x + markerBounds.width / 2
      const markerTipY = markerBounds.y + markerBounds.height
      const mapCenterX = mapBounds.x + mapBounds.width / 2
      const mapCenterY = mapBounds.y + mapBounds.height / 2
      return Math.hypot(markerTipX - mapCenterX, markerTipY - mapCenterY)
    }).toBeLessThan(30)
  })
})
