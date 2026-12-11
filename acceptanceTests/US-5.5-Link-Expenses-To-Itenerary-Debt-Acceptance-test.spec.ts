import { test, expect } from '@playwright/test'
import { makePin, setTestSession } from './helpers'

const members = [
  { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
  { user_id: 'ana-1', email: 'ana@planit.app', display_name: 'Ana', role: 'member' as const },
  { user_id: 'bruno-1', email: 'bruno@planit.app', display_name: 'Bruno', role: 'member' as const },
]

const trips = [
  {
    id: 'trip-505',
    name: 'Paris Trip',
    organizer_id: 'org-1',
    state: 'Dates locked',
    locked_start_date: '2026-12-10',
    locked_end_date: '2026-12-12',
  },
]

const itineraryDays = [
  { id: 'day-1', trip_id: 'trip-505', day: '2026-12-10' },
]

const pins = [
  makePin({
    id: 'pin-louvre',
    trip_id: 'trip-505',
    name: 'Louvre Museum',
    category: 'museum',
    lat: 48.8606,
    lng: 2.3376,
    is_confirmed: true,
    itinerary_day_id: 'day-1',
    start_time: '10:00',
  }),
  makePin({
    id: 'pin-eiffel',
    trip_id: 'trip-505',
    name: 'Eiffel Tower',
    category: 'landmark',
    lat: 48.8584,
    lng: 2.2945,
    is_confirmed: true,
    itinerary_day_id: 'day-1',
    start_time: '14:00',
  }),
]

const baseSession = {
  user: { id: 'ana-1', email: 'ana@planit.app' },
  profile: { username: 'Ana' },
  trips,
  members,
  itineraryDays,
  pins,
}

test.describe('US-5.5: Link an expense to an itinerary event', () => {
  test('Given I log an expense, then I can optionally choose the itinerary event it belongs to', async ({
    page,
    context,
  }) => {
    await setTestSession(context, baseSession)
    await page.goto('/trips/trip-505')

    await expect(page.getByTestId('expenses-section')).toBeVisible()
    await expect(page.getByTestId('expense-event-select')).toBeVisible()

    // Log an expense linked to an itinerary event
    await page.getByLabel('What was it for?').fill('Louvre tickets')
    await page.getByLabel('Amount (€)').fill('30')
    await page.getByTestId('expense-event-select').selectOption('pin-louvre')
    await page.getByRole('button', { name: 'Add expense' }).click()

    const linkedExpense = page.locator('[data-testid^="expense-expense-"]').filter({ hasText: 'Louvre tickets' })
    await expect(linkedExpense).toBeVisible()
    await expect(linkedExpense.locator('[data-testid^="expense-event-badge-"]')).toHaveText('Louvre Museum')

    // Log an expense without choosing an itinerary event (optional)
    await page.getByLabel('What was it for?').fill('Airport taxi')
    await page.getByLabel('Amount (€)').fill('15')
    await page.getByTestId('expense-event-select').selectOption('')
    await page.getByRole('button', { name: 'Add expense' }).click()

    const unlinkedExpense = page.locator('[data-testid^="expense-expense-"]').filter({ hasText: 'Airport taxi' })
    await expect(unlinkedExpense).toBeVisible()
    await expect(unlinkedExpense.locator('[data-testid^="expense-event-badge-"]')).toHaveCount(0)
  })

  test('Given an event has linked expenses, when I open the event, then I see its expenses and total cost', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...baseSession,
      expenses: [
        {
          id: 'expense-1',
          trip_id: 'trip-505',
          description: 'Entry tickets',
          amount_cents: 3000,
          paid_by: 'ana-1',
          created_at: '2026-12-10T10:00:00Z',
          pin_id: 'pin-louvre',
          trip_expense_participants: [
            { user_id: 'org-1', share_cents: 1000 },
            { user_id: 'ana-1', share_cents: 1000 },
            { user_id: 'bruno-1', share_cents: 1000 },
          ],
        },
        {
          id: 'expense-2',
          trip_id: 'trip-505',
          description: 'Audio guide',
          amount_cents: 550,
          paid_by: 'bruno-1',
          created_at: '2026-12-10T11:00:00Z',
          pin_id: 'pin-louvre',
          trip_expense_participants: [
            { user_id: 'bruno-1', share_cents: 550 },
          ],
        },
      ],
    })

    await page.goto('/trips/trip-505/map')

    // Open the itinerary event on the trip map
    await page.getByTitle('Louvre Museum').click({ force: true })
    await expect(page.getByTestId('pin-vote-card')).toBeVisible()

    const pinExpensesSection = page.getByTestId('pin-expenses-section')
    await expect(pinExpensesSection).toBeVisible()
    await expect(page.getByTestId('pin-expenses-total')).toHaveText('Total: €35.50')
    await expect(page.getByTestId('pin-expense-expense-1')).toContainText('Entry tickets')
    await expect(page.getByTestId('pin-expense-expense-1')).toContainText('€30.00')
    await expect(page.getByTestId('pin-expense-expense-2')).toContainText('Audio guide')
    await expect(page.getByTestId('pin-expense-expense-2')).toContainText('€5.50')
  })
})
