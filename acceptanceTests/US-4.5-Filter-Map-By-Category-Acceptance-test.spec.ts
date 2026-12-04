import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const baseSession = {
  user: { id: 'member-1', email: 'member@planit.app' },
  profile: { username: 'Member' },
  trips: [
    {
      id: 'trip-405',
      name: 'Portugal Food & Sights',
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
    { id: 'day-1', trip_id: 'trip-405', day: '2028-09-01' },
    { id: 'day-2', trip_id: 'trip-405', day: '2028-09-02' },
  ],
  pins: [
    makePin({
      id: 'pin-food-day1',
      trip_id: 'trip-405',
      name: 'Time Out Market',
      category: 'food',
      lat: 38.707,
      lng: -9.146,
      is_confirmed: true,
      itinerary_day_id: 'day-1',
    }),
    makePin({
      id: 'pin-visit-day1',
      trip_id: 'trip-405',
      name: 'Belém Tower',
      category: 'visit',
      lat: 38.6916,
      lng: -9.216,
      is_confirmed: true,
      itinerary_day_id: 'day-1',
    }),
    makePin({
      id: 'pin-food-day2',
      trip_id: 'trip-405',
      name: 'Ribeira Tasca',
      category: 'food',
      lat: 41.1406,
      lng: -8.613,
      is_confirmed: true,
      itinerary_day_id: 'day-2',
    }),
    makePin({
      id: 'pin-stay-unassigned',
      trip_id: 'trip-405',
      name: 'Alfama Loft',
      category: 'stay',
      lat: 38.712,
      lng: -9.13,
      is_confirmed: false,
      itinerary_day_id: null,
    }),
  ],
}

test.describe('US-4.5: Filter Map by Category', () => {
  test('Given I select one or more categories, then only pins of those categories are shown', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-405/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    await expect(page.getByTitle('★ Time Out Market (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Tasca (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('Alfama Loft')).toBeVisible()

    // Select Food category
    await page.getByTestId('category-filter-food').click()
    await expect(page.getByTitle('★ Time Out Market (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Tasca (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toHaveCount(0)
    await expect(page.getByTitle('Alfama Loft')).toHaveCount(0)

    // Also select Stay category -> Food + Stay shown
    await page.getByTestId('category-filter-stay').click()
    await expect(page.getByTitle('★ Time Out Market (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Tasca (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('Alfama Loft')).toBeVisible()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toHaveCount(0)

    // Clear filter -> all pins shown again
    await page.getByTestId('category-filter-clear').click()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toBeVisible()
  })

  test('Given a category filter and a day filter are both active, then only pins matching both are shown', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-405/map')
    await expect(page.locator('.leaflet-container')).toBeVisible()

    // Activate category filter first (Food)
    await page.getByTestId('category-filter-food').click()
    await expect(page.getByTitle('★ Time Out Market (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Ribeira Tasca (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toHaveCount(0)

    // Now activate Day 1 filter
    await page.getByTestId('toggle-itinerary-button').click()
    await page.getByTestId('view-day-spots-day-1').click()
    await expect(page.getByTestId('itinerary-modal')).toHaveCount(0)

    // Only Time Out Market (Day 1 + Food) should remain visible
    await expect(page.getByTitle('★ Time Out Market (Confirmed)')).toBeVisible()
    await expect(page.getByTitle('★ Belém Tower (Confirmed)')).toHaveCount(0)
    await expect(page.getByTitle('★ Ribeira Tasca (Confirmed)')).toHaveCount(0)
    await expect(page.getByTitle('Alfama Loft')).toHaveCount(0)
  })
})
