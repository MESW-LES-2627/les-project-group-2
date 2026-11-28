import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const baseSession = {
  user: { id: 'org-1', email: 'organizer@planit.app' },
  profile: { username: 'Organizer' },
  trips: [
    {
      id: 'trip-401',
      name: 'Lisbon Adventure',
      destination: 'Portugal',
      organizer_id: 'org-1',
      state: 'Dates locked',
      locked_start_date: '2028-09-01',
      locked_end_date: '2028-09-03',
    },
  ],
  members: [
    { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
    { user_id: 'member-1', email: 'member@planit.app', display_name: 'Member', role: 'member' as const },
  ],
  itineraryDays: [
    { id: 'day-1', trip_id: 'trip-401', day: '2028-09-01' },
    { id: 'day-2', trip_id: 'trip-401', day: '2028-09-02' },
    { id: 'day-3', trip_id: 'trip-401', day: '2028-09-03' },
  ],
}

test.describe('US-4.1: Assign Confirmed Spots to Itinerary Days', () => {
  test('Given the dates are locked and there are confirmed spots, when I assign a spot to a day, then it appears in that day\'s itinerary', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      pins: [
        makePin({
          id: 'pin-1',
          trip_id: 'trip-401',
          name: 'Belém Tower',
          is_confirmed: true,
          itinerary_day_id: null,
        }),
      ],
    })

    await page.goto('/trips/trip-401/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    const unassignedCol = page.getByTestId('itinerary-column-unassigned')
    const day1Col = page.getByTestId('itinerary-day-column-day-1')
    const pinCard = page.getByTestId('itinerary-pin-card-pin-1')

    await expect(unassignedCol.getByTestId('itinerary-pin-card-pin-1')).toBeVisible()

    await pinCard.dragTo(day1Col)

    await expect(day1Col.getByTestId('itinerary-pin-card-pin-1')).toBeVisible()
    await expect(day1Col).toContainText('Belém Tower')
    await expect(unassignedCol.getByTestId('itinerary-pin-card-pin-1')).toHaveCount(0)
    await expect(page.getByTestId('itinerary-unassigned-count')).toHaveText('0')
  })

  test('Given a spot is assigned to a day, when I move it to another day, then both days are updated', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      pins: [
        makePin({
          id: 'pin-1',
          trip_id: 'trip-401',
          name: 'Belém Tower',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
        }),
      ],
    })

    await page.goto('/trips/trip-401/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    const day1Col = page.getByTestId('itinerary-day-column-day-1')
    const day2Col = page.getByTestId('itinerary-day-column-day-2')

    await expect(day1Col.getByTestId('itinerary-pin-card-pin-1')).toBeVisible()
    await expect(day2Col.getByTestId('itinerary-pin-card-pin-1')).toHaveCount(0)

    await day1Col.getByTestId('itinerary-pin-card-pin-1').dragTo(day2Col)

    await expect(day2Col.getByTestId('itinerary-pin-card-pin-1')).toBeVisible()
    await expect(day2Col).toContainText('Belém Tower')
    await expect(day1Col.getByTestId('itinerary-pin-card-pin-1')).toHaveCount(0)
  })

  test('Given confirmed spots that are not assigned to any day, then they are shown in a separate "Unassigned" list', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      pins: [
        makePin({
          id: 'pin-1',
          trip_id: 'trip-401',
          name: 'Belém Tower',
          is_confirmed: true,
          itinerary_day_id: null,
        }),
        makePin({
          id: 'pin-2',
          trip_id: 'trip-401',
          name: 'Jerónimos Monastery',
          is_confirmed: true,
          itinerary_day_id: null,
        }),
        makePin({
          id: 'pin-3',
          trip_id: 'trip-401',
          name: 'Castelo de São Jorge',
          is_confirmed: true,
          itinerary_day_id: 'day-1',
        }),
      ],
    })

    await page.goto('/trips/trip-401/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    const unassignedCol = page.getByTestId('itinerary-column-unassigned')
    const day1Col = page.getByTestId('itinerary-day-column-day-1')

    await expect(unassignedCol).toContainText('Unassigned')
    await expect(page.getByTestId('itinerary-unassigned-count')).toHaveText('2')
    await expect(unassignedCol.getByTestId('itinerary-pin-card-pin-1')).toBeVisible()
    await expect(unassignedCol.getByTestId('itinerary-pin-card-pin-2')).toBeVisible()
    await expect(unassignedCol.getByTestId('itinerary-pin-card-pin-3')).toHaveCount(0)

    await expect(day1Col.getByTestId('itinerary-pin-card-pin-3')).toBeVisible()
  })

  test('Given the dates are not locked yet, then assigning spots to days is not available', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      trips: [
        {
          id: 'trip-401',
          name: 'Lisbon Adventure',
          destination: 'Portugal',
          organizer_id: 'org-1',
          state: 'Planning',
          locked_start_date: null,
          locked_end_date: null,
        },
      ],
      itineraryDays: [],
      pins: [
        makePin({
          id: 'pin-1',
          trip_id: 'trip-401',
          name: 'Belém Tower',
          is_confirmed: true,
          itinerary_day_id: null,
        }),
      ],
    })

    await page.goto('/trips/trip-401/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await page.getByTestId('toggle-itinerary-button').click()
    await expect(page.getByTestId('itinerary-modal')).toBeVisible()

    await expect(page.getByTestId('itinerary-no-locked-dates')).toBeVisible()
    await expect(page.getByTestId('itinerary-no-locked-dates')).toContainText('Trip dates are not locked')
    await expect(page.locator('[data-testid^="itinerary-day-column-"]')).toHaveCount(0)
  })
})
