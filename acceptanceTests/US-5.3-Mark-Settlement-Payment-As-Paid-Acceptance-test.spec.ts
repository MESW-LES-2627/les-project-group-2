import { test, expect } from '@playwright/test'
import { setTestSession } from './helpers'
import type { PlanitTestSession } from '../utils/supabase/test-session'

type Payments = NonNullable<PlanitTestSession['settlementPayments']>

const members = [
  { user_id: 'ana-1', email: 'ana@planit.app', display_name: 'Ana', role: 'organizer' as const },
  { user_id: 'bruno-1', email: 'bruno@planit.app', display_name: 'Bruno', role: 'member' as const },
  { user_id: 'carla-1', email: 'carla@planit.app', display_name: 'Carla', role: 'member' as const },
]

const trips = [{ id: 'trip-503', name: 'Payment Trip', organizer_id: 'ana-1', state: 'Planning' }]

// Ana paid 30.00 for the three of them: she is owed 20.00, Bruno and Carla owe 10.00 each.
const expenses = [
  {
    id: 'dinner',
    trip_id: 'trip-503',
    description: 'Dinner',
    amount_cents: 3000,
    paid_by: 'ana-1',
    created_at: '2026-11-20T20:00:00Z',
    trip_expense_participants: [
      { user_id: 'ana-1', share_cents: 1000 },
      { user_id: 'bruno-1', share_cents: 1000 },
      { user_id: 'carla-1', share_cents: 1000 },
    ],
  },
]

const pendingPayment = {
  id: 'payment-1',
  trip_id: 'trip-503',
  from_user: 'bruno-1',
  to_user: 'ana-1',
  amount_cents: 1000,
  status: 'pending' as const,
  created_at: '2026-11-21T10:00:00Z',
}

const sessionFor = (user: { id: string; email: string }, name: string, settlementPayments: Payments = []) => ({
  user,
  profile: { username: name },
  trips,
  members,
  expenses,
  settlementPayments,
})

const bruno = sessionFor({ id: 'bruno-1', email: 'bruno@planit.app' }, 'Bruno')
const ana = (settlementPayments: Payments) =>
  sessionFor({ id: 'ana-1', email: 'ana@planit.app' }, 'Ana', settlementPayments)

test.describe('US-5.3: Mark Settlement Payment as Paid', () => {
  test('Given I owe a member money, when I mark the payment as paid, then it is shown as "Pending confirmation"', async ({
    page,
    context,
  }) => {
    await setTestSession(context, bruno)
    await page.goto('/trips/trip-503')

    await expect(page.getByTestId('settlement')).toHaveCount(2)
    await expect(page.getByLabel('Who did you pay?')).toHaveValue('ana-1')
    await expect(page.getByLabel('Payment amount (€)')).toHaveValue('10.00')
    await page.getByRole('button', { name: 'Mark as paid' }).click()

    const payment = page.getByTestId('payment')
    await expect(payment).toContainText('You paid Ana')
    await expect(payment).toContainText('€10.00')
    await expect(payment.getByTestId('payment-status')).toHaveText('Pending confirmation')
    await expect(page.getByTestId('payment-form')).toHaveCount(0)
    // Nothing is settled until Ana confirms it.
    await expect(page.getByTestId('balance-bruno-1')).toContainText('owe €10.00')
  })

  test('Given a payment to me is pending, when I confirm it, then it is shown as "Paid" and the balances are updated', async ({
    page,
    context,
  }) => {
    await setTestSession(context, ana([pendingPayment]))
    await page.goto('/trips/trip-503')

    await expect(page.getByTestId('payment-status')).toHaveText('Pending confirmation')
    await page.getByRole('button', { name: 'Confirm' }).click()

    await expect(page.getByTestId('payment-status')).toHaveText('Paid')
    await expect(page.getByRole('button', { name: 'Confirm' })).toHaveCount(0)
    await expect(page.getByTestId('balance-bruno-1')).toContainText('is settled up')
    await expect(page.getByTestId('balance-ana-1')).toContainText('are owed €10.00')
    await expect(page.getByTestId('settlement')).toHaveCount(1)
    await expect(page.getByTestId('settlement')).toContainText('Carla pays you')
  })

  test('Given a payment to me is pending, when I reject it, then it goes back to unpaid', async ({
    page,
    context,
  }) => {
    await setTestSession(context, ana([pendingPayment]))
    await page.goto('/trips/trip-503')

    await page.getByRole('button', { name: 'Reject' }).click()

    await expect(page.getByTestId('payment')).toHaveCount(0)
    await expect(page.getByTestId('balance-bruno-1')).toContainText('owes €10.00')
    await expect(page.getByTestId('settlement')).toHaveCount(2)
  })

  test('Given I am not the receiver, then I cannot confirm or reject the payment', async ({ page, context }) => {
    await setTestSession(context, { ...bruno, settlementPayments: [pendingPayment] })
    await page.goto('/trips/trip-503')

    await expect(page.getByTestId('payment-status')).toHaveText('Pending confirmation')
    await expect(page.getByRole('button', { name: 'Confirm' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Reject' })).toHaveCount(0)
  })
})
