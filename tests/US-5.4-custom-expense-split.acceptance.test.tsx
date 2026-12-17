/**
 * @file tests/US-5.4-custom-expense-split.acceptance.test.tsx
 * @brief Acceptance tests for US-5.4: Custom Expense Split.
 *
 * The component and the server actions are the real ones. The database function is replaced by an
 * in-memory fake that stores the shares it receives, and revalidatePath re-renders the section with
 * the stored expenses, like the trip page does.
 */

import React, { useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import { Expenses } from '@/app/trips/[id]/expenses'
import { mapExpenseRows, splitEqually, type ExpenseRow } from '@/utils/expenses'

const store = vi.hoisted(() => ({
  rows: [] as ExpenseRow[],
  refresh: null as (() => void) | null,
  nextId: 1,
}))

vi.mock('next/cache', () => ({
  revalidatePath: () => store.refresh?.(),
}))

vi.mock('@/utils/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'ana' } }, error: null }) },
    rpc: async (_name: string, args: Record<string, unknown>) => {
      const custom = args.p_shares as Record<string, number> | undefined
      const shares = custom
        ? Object.entries(custom).map(([user_id, share_cents]) => ({ user_id, share_cents }))
        : splitEqually(args.p_amount_cents as number, args.p_participants as string[]).map((share) => ({
            user_id: share.userId,
            share_cents: share.shareCents,
          }))

      store.rows.push({
        id: `expense-${store.nextId++}`,
        created_at: new Date(2026, 10, 20, 10, store.nextId).toISOString(),
        description: args.p_description as string,
        amount_cents: args.p_amount_cents as number,
        paid_by: args.p_paid_by as string,
        trip_expense_participants: shares,
      })
      return { data: null, error: null }
    },
  }),
}))

const members = [
  { user_id: 'ana', display_name: 'Ana' },
  { user_id: 'bruno', display_name: 'Bruno' },
  { user_id: 'carla', display_name: 'Carla' },
]

function Harness() {
  const [expenses, setExpenses] = useState(() => mapExpenseRows(store.rows))
  useEffect(() => {
    store.refresh = () => setExpenses(mapExpenseRows(store.rows))
    return () => {
      store.refresh = null
    }
  }, [])

  return <Expenses tripId="trip-1" members={members} expenses={expenses} currentUserId="ana" isOrganizer={false} />
}

function fillExpense(amountText: string) {
  fireEvent.change(screen.getByLabelText('What was it for?'), { target: { value: 'Dinner' } })
  fireEvent.change(screen.getByLabelText('Amount (€)'), { target: { value: amountText } })
}

const chooseSplit = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Add expense' }))

describe('US-5.4 Acceptance Tests: Custom Expense Split', () => {
  beforeEach(() => {
    configure({ asyncUtilTimeout: 5000 })
    store.rows = []
    store.nextId = 1
    store.refresh = null
    render(<Harness />)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  // AC1: Given I log an expense, then I can choose between an equal split, custom amounts or percentages.
  it('AC1: I can choose between an equal split, custom amounts or percentages', () => {
    for (const name of ['Equally', 'Custom amounts', 'Percentages']) {
      expect(screen.getByRole('radio', { name })).toBeTruthy()
    }
    expect((screen.getByRole('radio', { name: 'Equally' }) as HTMLInputElement).checked).toBe(true)
  })

  it('AC1: an equal split is still the default', async () => {
    fillExpense('30')
    submit()

    const item = await screen.findByTestId('expense-expense-1')
    expect(item.textContent).toContain('Ana · €10.00')
    expect(item.textContent).toContain('Bruno · €10.00')
    expect(item.textContent).toContain('Carla · €10.00')
  })

  it('AC1: custom amounts are saved and every participant sees their own share', async () => {
    fillExpense('30')
    chooseSplit('Custom amounts')
    type('Amount for Ana', '5')
    type('Amount for Bruno', '10.50')
    type('Amount for Carla', '14.50')
    submit()

    const item = await screen.findByTestId('expense-expense-1')
    expect(item.textContent).toContain('Ana · €5.00')
    expect(item.textContent).toContain('Bruno · €10.50')
    expect(item.textContent).toContain('Carla · €14.50')
    expect(screen.getByTestId('expense-my-share').textContent).toBe(
      'You paid €30.00 and your share is €5.00, so you are owed €25.00.'
    )
  })

  it('AC1: percentages are converted to amounts', async () => {
    fillExpense('30')
    chooseSplit('Percentages')
    type('Percentage for Ana', '50')
    type('Percentage for Bruno', '30')
    type('Percentage for Carla', '20')
    submit()

    const item = await screen.findByTestId('expense-expense-1')
    expect(item.textContent).toContain('Ana · €15.00')
    expect(item.textContent).toContain('Bruno · €9.00')
    expect(item.textContent).toContain('Carla · €6.00')
  })

  it('AC1: percentages that do not divide the amount evenly still add up to the total', async () => {
    fillExpense('10')
    chooseSplit('Percentages')
    type('Percentage for Ana', '33.33')
    type('Percentage for Bruno', '33.33')
    type('Percentage for Carla', '33.34')
    submit()

    await screen.findByTestId('expense-expense-1')
    const shares = (store.rows[0].trip_expense_participants ?? []).map((p) => p.share_cents)
    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(1000)
  })

  // AC2: Given custom amounts, when they do not add up to the total, then I see a validation error.
  it('AC2: custom amounts that do not add up to the total show a validation error', async () => {
    fillExpense('30')
    chooseSplit('Custom amounts')
    type('Amount for Ana', '5')
    type('Amount for Bruno', '10')
    type('Amount for Carla', '10')
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The amounts add up to €25.00, but the expense is €30.00.'
    )
    expect(store.rows).toHaveLength(0)
  })

  it('AC2: a participant without an amount shows a validation error', async () => {
    fillExpense('30')
    chooseSplit('Custom amounts')
    type('Amount for Ana', '30')
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Enter an amount for every participant, with at most two decimals.'
    )
    expect(store.rows).toHaveLength(0)
  })

  it('AC2: the form shows how much of the total is assigned', () => {
    fillExpense('30')
    chooseSplit('Custom amounts')
    type('Amount for Ana', '5')

    expect(screen.getByTestId('split-total').textContent).toBe('€5.00 of €30.00 assigned')
  })

  // AC3: Given percentages, when they do not add up to 100%, then I see a validation error.
  it('AC3: percentages that do not add up to 100% show a validation error', async () => {
    fillExpense('30')
    chooseSplit('Percentages')
    type('Percentage for Ana', '50')
    type('Percentage for Bruno', '30')
    type('Percentage for Carla', '10')
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The percentages add up to 90%, but they must add up to 100%.'
    )
    expect(store.rows).toHaveLength(0)
  })

  it('AC3: percentages above 100% show a validation error too', async () => {
    fillExpense('30')
    chooseSplit('Percentages')
    type('Percentage for Ana', '60')
    type('Percentage for Bruno', '60')
    type('Percentage for Carla', '0')
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The percentages add up to 120%, but they must add up to 100%.'
    )
  })
})
