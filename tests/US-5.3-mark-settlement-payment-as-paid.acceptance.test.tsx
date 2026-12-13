/**
 * @file tests/US-5.3-mark-settlement-payment-as-paid.acceptance.test.tsx
 * @brief Acceptance tests for US-5.3: Mark Settlement Payment as Paid.
 *
 * The Balances component and the server actions are the real ones. The database functions are replaced by
 * an in-memory fake that follows the same rules (a payment waits as pending, only the receiver can answer
 * it, a rejected payment is deleted), and revalidatePath re-renders the section like the trip page does.
 */

import React, { useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Balances } from '@/app/trips/[id]/balances'
import { splitEqually, type Expense } from '@/utils/expenses'
import { mapPaymentRows, type SettlementPaymentRow } from '@/utils/settlements'

configure({ asyncUtilTimeout: 5000 })

const store = vi.hoisted(() => ({
  rows: [] as SettlementPaymentRow[],
  currentUser: 'bruno',
  refresh: null as (() => void) | null,
  nextId: 1,
}))

vi.mock('next/cache', () => ({
  revalidatePath: () => store.refresh?.(),
}))

vi.mock('@/utils/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: store.currentUser } }, error: null }),
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      const fail = (message: string) => ({ data: null, error: { code: 'P0001', message } })

      if (name === 'mark_settlement_paid') {
        const duplicate = store.rows.some(
          (row) => row.from_user === store.currentUser && row.to_user === args.p_to_user && row.status === 'pending'
        )
        if (duplicate) return fail('This payment is already waiting for confirmation.')

        store.rows.push({
          id: `payment-${store.nextId++}`,
          from_user: store.currentUser,
          to_user: args.p_to_user as string,
          amount_cents: args.p_amount_cents as number,
          status: 'pending',
        })
        return { data: null, error: null }
      }

      const payment = store.rows.find((row) => row.id === args.p_payment_id)
      if (!payment) return fail('The payment does not exist.')
      if (payment.to_user !== store.currentUser) {
        return fail('Only the receiver can confirm or reject this payment.')
      }

      if (args.p_confirm) payment.status = 'confirmed'
      else store.rows = store.rows.filter((row) => row.id !== payment.id)
      return { data: null, error: null }
    },
  }),
}))

const members = [
  { user_id: 'ana', display_name: 'Ana' },
  { user_id: 'bruno', display_name: 'Bruno' },
  { user_id: 'carla', display_name: 'Carla' },
]

// Ana paid 30.00 for the three of them: she is owed 20.00, Bruno and Carla owe 10.00 each.
const dinner: Expense = {
  id: 'dinner',
  description: 'Dinner',
  amountCents: 3000,
  paidBy: 'ana',
  createdAt: '',
  participants: splitEqually(3000, ['ana', 'bruno', 'carla']),
}

function Harness({ currentUserId }: { currentUserId: string }) {
  const [payments, setPayments] = useState(() => mapPaymentRows(store.rows))
  useEffect(() => {
    store.refresh = () => setPayments(mapPaymentRows(store.rows))
    return () => {
      store.refresh = null
    }
  }, [])

  return (
    <Balances
      tripId="trip-1"
      members={members}
      expenses={[dinner]}
      payments={payments}
      currentUserId={currentUserId}
    />
  )
}

function renderAs(userId: string) {
  store.currentUser = userId
  return render(<Harness currentUserId={userId} />)
}

// The buttons are disabled while a previous action is still being saved.
async function clickWhenReady(name: string | RegExp) {
  const button = (await screen.findByRole('button', { name })) as HTMLButtonElement
  await waitFor(() => expect(button.disabled).toBe(false))
  fireEvent.click(button)
}

const balanceText = (userId: string) => screen.getByTestId(`balance-${userId}`).textContent

describe('US-5.3 Acceptance Tests: Mark Settlement Payment as Paid', () => {
  beforeEach(() => {
    store.rows = []
    store.nextId = 1
  })

  afterEach(() => {
    cleanup()
  })

  it('AC1: when I mark a payment as paid, then it is shown as "Pending confirmation"', async () => {
    renderAs('bruno')
    expect(screen.getAllByTestId('settlement')).toHaveLength(2)

    await clickWhenReady('Mark payment to Ana as paid')

    const payment = await screen.findByTestId('payment')
    expect(payment.textContent).toContain('You paid Ana')
    expect(within(payment).getByTestId('payment-status').textContent).toBe('Pending confirmation')
    expect(screen.queryByRole('button', { name: 'Mark payment to Ana as paid' })).toBeNull()
    expect(screen.getByTestId('settlement-status').textContent).toBe('Pending confirmation')
    // Nothing is settled until the receiver confirms it.
    expect(balanceText('bruno')).toContain('owe €10.00')
  })

  it('AC1: I can only mark my own debts as paid', () => {
    renderAs('ana')

    expect(screen.queryByRole('button', { name: /Mark payment/ })).toBeNull()
  })

  it('AC2: when the receiver confirms a pending payment, then it is "Paid" and the balances are updated', async () => {
    renderAs('bruno')
    await clickWhenReady('Mark payment to Ana as paid')
    await screen.findByTestId('payment')
    cleanup()

    renderAs('ana')
    expect(within(screen.getByTestId('payment')).getByTestId('payment-status').textContent).toBe(
      'Pending confirmation'
    )

    await clickWhenReady('Confirm')

    await waitFor(() => expect(screen.getByTestId('payment-status').textContent).toBe('Paid'))
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull()
    expect(balanceText('bruno')).toContain('is settled up')
    expect(balanceText('ana')).toContain('are owed €10.00')
    expect(screen.getAllByTestId('settlement').map((item) => item.textContent)).toEqual([
      'Carla pays you€10.00',
    ])
  })

  it('AC3: when the receiver rejects a pending payment, then it goes back to unpaid', async () => {
    renderAs('bruno')
    await clickWhenReady('Mark payment to Ana as paid')
    await screen.findByTestId('payment')
    cleanup()

    renderAs('ana')
    await clickWhenReady('Reject')

    await waitFor(() => expect(screen.queryByTestId('payment')).toBeNull())
    expect(balanceText('bruno')).toContain('owes €10.00')
    cleanup()

    renderAs('bruno')
    expect(screen.getByRole('button', { name: 'Mark payment to Ana as paid' })).toBeTruthy()
    expect(screen.queryByTestId('settlement-status')).toBeNull()
  })

  it('only the receiver of a pending payment can confirm or reject it', async () => {
    renderAs('bruno')
    await clickWhenReady('Mark payment to Ana as paid')
    await screen.findByTestId('payment')

    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull()
    cleanup()

    renderAs('carla')
    expect(screen.getByTestId('payment').textContent).toContain('Bruno paid Ana')
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull()
  })
})
