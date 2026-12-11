import { test, expect } from '@playwright/test'
import { setTestSession } from './helpers'

const members = [
  { user_id: 'ana-1', email: 'ana@planit.app', display_name: 'Ana', role: 'organizer' as const },
  { user_id: 'bruno-1', email: 'bruno@planit.app', display_name: 'Bruno', role: 'member' as const },
  { user_id: 'carla-1', email: 'carla@planit.app', display_name: 'Carla', role: 'member' as const },
]

const trips = [{ id: 'trip-506', name: 'History Trip', organizer_id: 'ana-1', state: 'Planning' }]

const expense = (
  id: string,
  description: string,
  amount_cents: number,
  paid_by: string,
  created_at: string,
  shares: Array<[string, number]>
) => ({
  id,
  trip_id: 'trip-506',
  description,
  amount_cents,
  paid_by,
  created_at,
  trip_expense_participants: shares.map(([user_id, share_cents]) => ({ user_id, share_cents })),
})

// Ana paid 30.00 for Dinner (her share 10.00), took part in Museum paid by Bruno (her share 10.00),
// and was not involved in Taxi.
const expenses = [
  expense('dinner', 'Dinner', 3000, 'ana-1', '2026-11-20T20:00:00Z', [
    ['ana-1', 1000],
    ['bruno-1', 1000],
    ['carla-1', 1000],
  ]),
  expense('museum', 'Museum', 2000, 'bruno-1', '2026-11-21T10:00:00Z', [
    ['ana-1', 1000],
    ['bruno-1', 1000],
  ]),
  expense('taxi', 'Taxi', 1200, 'bruno-1', '2026-11-22T15:00:00Z', [
    ['bruno-1', 600],
    ['carla-1', 600],
  ]),
]

const session = {
  user: { id: 'ana-1', email: 'ana@planit.app' },
  profile: { username: 'Ana' },
  trips,
  members,
  expenses,
}

test.describe('US-5.6: Expense History Per Member', () => {
  test('Given I open my expense history, then I see every expense I paid or took part in, with the date, amount and my share', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-506')

    await page.getByRole('button', { name: 'My expenses' }).click()
    await expect(page.getByTestId('my-expenses-panel')).toBeVisible()

    const dinnerItem = page.getByTestId('my-expense-dinner')
    await expect(dinnerItem).toBeVisible()
    await expect(dinnerItem).toContainText('Dinner')
    await expect(dinnerItem).toContainText('20 Nov 2026')
    await expect(dinnerItem.getByTestId('my-expense-amount')).toHaveText('€30.00')
    await expect(dinnerItem.getByTestId('my-expense-share')).toHaveText('€10.00')

    const museumItem = page.getByTestId('my-expense-museum')
    await expect(museumItem).toBeVisible()
    await expect(museumItem).toContainText('Museum')
    await expect(museumItem).toContainText('21 Nov 2026')
    await expect(museumItem.getByTestId('my-expense-amount')).toHaveText('€20.00')
    await expect(museumItem.getByTestId('my-expense-share')).toHaveText('€10.00')

    await expect(page.getByTestId('my-expense-taxi')).toHaveCount(0)
  })

  test('Given my expense history, then I see the total I paid and the total of my shares', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-506')

    await page.getByRole('button', { name: 'My expenses' }).click()
    await expect(page.getByTestId('my-expenses-panel')).toBeVisible()

    await expect(page.getByTestId('my-expenses-total-paid')).toHaveText('€30.00')
    await expect(page.getByTestId('my-expenses-total-shares')).toHaveText('€20.00')
  })
})
