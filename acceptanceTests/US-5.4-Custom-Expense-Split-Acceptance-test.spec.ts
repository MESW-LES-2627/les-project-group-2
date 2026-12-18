import { test, expect } from '@playwright/test'
import { setTestSession } from './helpers'

const members = [
  { user_id: 'org-1', email: 'organizer@planit.app', display_name: 'Organizer', role: 'organizer' as const },
  { user_id: 'ana-1', email: 'ana@planit.app', display_name: 'Ana', role: 'member' as const },
  { user_id: 'bruno-1', email: 'bruno@planit.app', display_name: 'Bruno', role: 'member' as const },
]

const trips = [{ id: 'trip-541', name: 'Split Trip', organizer_id: 'org-1', state: 'Planning' }]

const session = {
  user: { id: 'ana-1', email: 'ana@planit.app' },
  profile: { username: 'Ana' },
  trips,
  members,
}

test.describe('US-5.4: Custom Expense Split', () => {
  test('Given I log an expense, then I can choose between an equal split, custom amounts or percentages', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-541')

    await expect(page.getByRole('radio', { name: 'Equally' })).toBeChecked()
    await expect(page.getByRole('radio', { name: 'Custom amounts' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Percentages' })).toBeVisible()

    await page.getByLabel('What was it for?').fill('Dinner')
    await page.getByLabel('Amount (€)').fill('30')
    await page.getByRole('radio', { name: 'Custom amounts' }).check()
    await page.getByLabel('Amount for Organizer').fill('5')
    await page.getByLabel('Amount for Ana').fill('10.50')
    await page.getByLabel('Amount for Bruno').fill('14.50')
    await expect(page.getByTestId('split-total')).toHaveText('€30.00 of €30.00 assigned')
    await page.getByRole('button', { name: 'Add expense' }).click()

    const expense = page.locator('[data-testid^="expense-expense-"]')
    await expect(expense).toContainText('Organizer · €5.00')
    await expect(expense).toContainText('Ana · €10.50')
    await expect(expense).toContainText('Bruno · €14.50')
    await expect(expense.getByTestId('expense-my-share')).toHaveText(
      'You paid €30.00 and your share is €10.50, so you are owed €19.50.'
    )
  })

  test('Given I split by percentages, then the percentages are turned into amounts', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-541')

    await page.getByLabel('What was it for?').fill('Hotel')
    await page.getByLabel('Amount (€)').fill('200')
    await page.getByRole('radio', { name: 'Percentages' }).check()
    await page.getByLabel('Percentage for Organizer').fill('50')
    await page.getByLabel('Percentage for Ana').fill('25')
    await page.getByLabel('Percentage for Bruno').fill('25')
    await page.getByRole('button', { name: 'Add expense' }).click()

    const expense = page.locator('[data-testid^="expense-expense-"]')
    await expect(expense).toContainText('Organizer · €100.00')
    await expect(expense).toContainText('Ana · €50.00')
    await expect(expense).toContainText('Bruno · €50.00')
  })

  test('Given custom amounts, when they do not add up to the total, then I see a validation error', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-541')

    await page.getByLabel('What was it for?').fill('Dinner')
    await page.getByLabel('Amount (€)').fill('30')
    await page.getByRole('radio', { name: 'Custom amounts' }).check()
    await page.getByLabel('Amount for Organizer').fill('5')
    await page.getByLabel('Amount for Ana').fill('10')
    await page.getByLabel('Amount for Bruno').fill('10')
    await page.getByRole('button', { name: 'Add expense' }).click()

    await expect(page.getByTestId('expenses-section').getByRole('alert')).toHaveText(
      'The amounts add up to €25.00, but the expense is €30.00.'
    )
    await expect(page.getByTestId('expenses-empty')).toBeVisible()
  })

  test('Given percentages, when they do not add up to 100%, then I see a validation error', async ({
    page,
    context,
  }) => {
    await setTestSession(context, session)
    await page.goto('/trips/trip-541')

    await page.getByLabel('What was it for?').fill('Dinner')
    await page.getByLabel('Amount (€)').fill('30')
    await page.getByRole('radio', { name: 'Percentages' }).check()
    await page.getByLabel('Percentage for Organizer').fill('50')
    await page.getByLabel('Percentage for Ana').fill('30')
    await page.getByLabel('Percentage for Bruno').fill('10')
    await page.getByRole('button', { name: 'Add expense' }).click()

    await expect(page.getByTestId('expenses-section').getByRole('alert')).toHaveText(
      'The percentages add up to 90%, but they must add up to 100%.'
    )
    await expect(page.getByTestId('expenses-empty')).toBeVisible()
  })

  test('Given an expense with custom shares, when I edit it, then the shares are filled in', async ({
    page,
    context,
  }) => {
    await setTestSession(context, {
      ...session,
      expenses: [
        {
          id: 'expense-custom',
          trip_id: 'trip-541',
          description: 'Dinner',
          amount_cents: 3000,
          paid_by: 'ana-1',
          created_at: '2026-11-20T20:00:00Z',
          trip_expense_participants: [
            { user_id: 'ana-1', share_cents: 2000 },
            { user_id: 'bruno-1', share_cents: 1000 },
          ],
        },
      ],
    })
    await page.goto('/trips/trip-541')

    await page.getByTestId('edit-expense-expense-custom').click()

    await expect(page.getByRole('radio', { name: 'Custom amounts' })).toBeChecked()
    await expect(page.getByLabel('Amount for Ana')).toHaveValue('20.00')
    await expect(page.getByLabel('Amount for Bruno')).toHaveValue('10.00')
  })
})
