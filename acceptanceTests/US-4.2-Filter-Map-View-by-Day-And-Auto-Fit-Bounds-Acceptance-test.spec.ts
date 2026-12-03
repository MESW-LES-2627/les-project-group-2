import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const baseSession = {
  user: { id: 'org-1', email: 'organizer@planit.app' },
  profile: { username: 'Organizer' },
  trips: [
    {
      id: 'trip-402',
      name: 'Portugal Highlights',
      destination: 'Portugal',
      organizer_id: 'org-1',
      state: 'Dates locked',
      locked_start_date: '2028-09-01',
      locked_end_date: '2028-09-02',
    },
  ],
  members: [
    { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
  ],
  itineraryDays: [
    { id: 'day-1', trip_id: 'trip-402', day: '2028-09-01' },
    { id: 'day-2', trip_id: 'trip-402', day: '2028-09-02' },
  ],
  pins: [
    makePin({
      id: 'pin-lisbon-1',
      trip_id: 'trip-402',
      name: 'Belém Tower',
      lat: 38.6916,
      lng: -9.216,
      is_confirmed: true,
      itinerary_day_id: 'day-1',
    }),
    makePin({
      id: 'pin-lisbon-2',
      trip_id: 'trip-402',
      name: 'Jerónimos Monastery',
      lat: 38.6979,
      lng: -9.2067,
      is_confirmed: true,
      itinerary_day_id: 'day-1',
    }),
    makePin({
      id: 'pin-porto-1',
      trip_id: 'trip-402',
      name: 'Ribeira Square',
      lat: 41.1406,
      lng: -8.613,
      is_confirmed: true,
      itinerary_day_id: 'day-2',
    }),
  ],
}

test.describe('US-4.2: Filter Map View by Day and Auto-Fit Bounds', () => {
  test('Given I select a day, then only the spots assigned to that day are shown on the map', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-402/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Jerónimos Monastery (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Square (Confirmed)')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    await page.getByTestId('view-day-spots-day-1').click()
    await expect(page.getByTestId('itinerary-modal')).toHaveCount(0)

    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Jerónimos Monastery (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Square (Confirmed)')).toHaveCount(0)
  })

  test('Given a day is selected, then the map zooms and pans to fit all of its spots', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-402/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    const markerDistance = async () => {
      const [box1, box2] = await Promise.all([
        page.getByTitle('★ Belém Tower (Confirmed)').boundingBox(),
        page.getByTitle('★ Jerónimos Monastery (Confirmed)').boundingBox(),
      ])
      if (!box1 || !box2) return 0
      return Math.round(Math.hypot(box2.x - box1.x, box2.y - box1.y))
    }

    let previousDistance: number | null = null
    let stableSamples = 0
    await expect.poll(async () => {
      const distance = await markerDistance()
      stableSamples =
        previousDistance !== null && Math.abs(distance - previousDistance) < 1
          ? stableSamples + 1
          : 0
      previousDistance = distance
      return stableSamples
    }, { timeout: 10_000, intervals: [100, 100, 200] }).toBeGreaterThanOrEqual(3)

    const initialDistance = await markerDistance()

    await page.getByTestId('toggle-itinerary-button').click()
    await page.getByTestId('view-day-spots-day-1').click()
    await expect(page.getByTestId('itinerary-modal')).toHaveCount(0)

    await expect.poll(markerDistance, { timeout: 10_000 }).toBeGreaterThan(initialDistance)

    const viewport = page.viewportSize()!
    const fittedBox1 = await page.getByTitle('★ Belém Tower (Confirmed)').boundingBox()
    const fittedBox2 = await page.getByTitle('★ Jerónimos Monastery (Confirmed)').boundingBox()
    expect(fittedBox1).not.toBeNull()
    expect(fittedBox2).not.toBeNull()

    // Both spots are inside the visible map viewport and spaced apart at the zoomed-in level
    for (const box of [fittedBox1!, fittedBox2!]) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
    }

    const fittedDistance = Math.hypot(
      fittedBox2!.x - fittedBox1!.x,
      fittedBox2!.y - fittedBox1!.y
    )
    expect(fittedDistance).toBeGreaterThan(initialDistance)
  })

  test('Given I select "All days", then every confirmed spot is shown again', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-402/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    // Filter to Day 1 first
    await page.getByTestId('toggle-itinerary-button').click()
    await page.getByTestId('view-day-spots-day-1').click()
    await expect(page.getByTitle('★ Ribeira Square (Confirmed)')).toHaveCount(0)

    // Reopen ItineraryModal and click "All days" at the bottom of Unassigned
    await page.getByTestId('toggle-itinerary-button').click()
    const unassignedCol = page.getByTestId('itinerary-column-unassigned')
    await expect(unassignedCol.getByTestId('view-all-days-button')).toHaveText('All days')
    await unassignedCol.getByTestId('view-all-days-button').click()

    await expect(page.getByTestId('itinerary-modal')).toHaveCount(0)
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Jerónimos Monastery (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Square (Confirmed)')).toBeVisible()
  })
})
