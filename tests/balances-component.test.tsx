/**
 * @file tests/balances-component.test.tsx
 * @brief Unit tests for the Balances component.
 */

import React from 'react'
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Balances } from '@/app/trips/[id]/balances'
import { splitEqually, type Expense } from '@/utils/expenses'
import * as settlementsAction from '@/app/trips/actions/settlements'

vi.mock('@/app/trips/actions/settlements', () => ({
  markPaymentAsPaid: vi.fn().mockResolvedValue({ success: true }),
  confirmSettlementPayment: vi.fn().mockResolvedValue({ success: true }),
  rejectSettlementPayment: vi.fn().mockResolvedValue({ success: true }),
}))

vi.mock('@/app/trips/actions/settlements', () => ({
  markPaymentAsPaid: vi.fn(),
  respondToPayment: vi.fn(),
}))

const members = [
  { user_id: 'ana', display_name: 'Ana' },
  { user_id: 'bruno', display_name: 'Bruno' },
  { user_id: 'carla', display_name: 'Carla' },
]

function expense(id: string, amountCents: number, paidBy: string, participants: string[]): Expense {
  return {
    id,
    description: id,
    amountCents,
    paidBy,
    createdAt: '',
    participants: splitEqually(amountCents, participants),
  }
}

function renderBalances(props: Partial<React.ComponentProps<typeof Balances>> = {}) {
  return render(
    <Balances
      tripId="trip-1"
      members={members}
      expenses={[expense('dinner', 3000, 'ana', ['ana', 'bruno', 'carla'])]}
      currentUserId="ana"
      {...props}
    />
  )
}

/** The text of a suggested payment, without its status badge or button. */
const summaryOf = (item: HTMLElement) =>
  (item.textContent ?? '').replace(/(Mark as paid|Pending confirmation)$/, '')

const balanceOf = (userId: string) => screen.getByTestId(`balance-${userId}`).textContent

describe('Balances', () => {
  beforeEach(() => {
    vi.mocked(settlementsAction.markPaymentAsPaid).mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('invites the group to add an expense when there are none', () => {
    renderBalances({ expenses: [] })

    expect(screen.getByTestId('balances-empty').textContent).toBe('Add an expense to see who owes whom.')
    expect(screen.queryByTestId('settlement')).toBeNull()
  })

  it('shows the net balance of every member', () => {
    renderBalances({ currentUserId: 'bruno' })

    expect(balanceOf('ana')).toBe('Anais owed €20.00')
    expect(balanceOf('bruno')).toBe('Youowe €10.00')
    expect(balanceOf('carla')).toBe('Carlaowes €10.00')
  })

  it('uses the second person for the current user', () => {
    renderBalances({ currentUserId: 'ana' })

    expect(balanceOf('ana')).toBe('Youare owed €20.00')
  })

  it('lists members without expenses as settled up', () => {
    renderBalances({ expenses: [expense('coffee', 250, 'ana', ['ana', 'bruno'])] })

    expect(balanceOf('carla')).toBe('Carlais settled up')
  })

  it('shows the payments that settle everything', () => {
    renderBalances({ currentUserId: 'bruno' })

    const payments = screen.getAllByTestId('settlement').map(summaryOf)
    expect(payments).toEqual(['You pay Ana€10.00', 'Carla pays Ana€10.00'])
  })

  it('says "pays you" when the current user receives the payment', () => {
    renderBalances({ currentUserId: 'ana' })

    expect(screen.getAllByTestId('settlement').map(summaryOf)).toEqual([
      'Bruno pays you€10.00',
      'Carla pays you€10.00',
    ])
  })

  it('says everyone is settled up when the balances are all zero', () => {
    renderBalances({ expenses: [expense('coffee', 250, 'ana', ['ana'])] })

    expect(screen.getByTestId('settlements-empty').textContent).toBe('Everyone is settled up.')
    expect(balanceOf('ana')).toBe('Youare settled up')
  })

  it('recalculates when the expenses change', () => {
    const { rerender } = renderBalances()
    expect(screen.getAllByTestId('settlement')).toHaveLength(2)

    rerender(
      <Balances
        tripId="trip-1"
        members={members}
        expenses={[
          expense('dinner', 3000, 'ana', ['ana', 'bruno', 'carla']),
          expense('refund', 1000, 'bruno', ['ana']),
          expense('refund-carla', 1000, 'carla', ['ana']),
        ]}
        currentUserId="ana"
      />
    )

    // Bruno and Carla paid Ana's part back, so every balance is back to zero.
    expect(balanceOf('ana')).toBe('Youare settled up')
    expect(balanceOf('bruno')).toBe('Brunois settled up')
    expect(within(screen.getByTestId('balances-section')).queryAllByTestId('settlement')).toHaveLength(0)
    expect(screen.getByTestId('settlements-empty')).toBeTruthy()
  })

  it('applies recorded payments to the displayed balances', () => {
    renderBalances({
      payments: [{ id: 'pay-1', from: 'bruno', to: 'ana', cents: 1000, status: 'confirmed' }],
    })

    expect(balanceOf('ana')).toBe('Youare owed €10.00')
    expect(balanceOf('bruno')).toBe('Brunois settled up')
    expect(screen.getAllByTestId('settlement').map((item) => item.textContent)).toEqual([
      'Carla pays you€10.00',
    ])
  })

  it('lets the debtor mark their suggested payment as paid', async () => {
    renderBalances({ currentUserId: 'bruno', tripId: 'trip-1', allowMarkPaid: true })

    fireEvent.click(screen.getByRole('button', { name: 'Mark as paid' }))

    await waitFor(() =>
      expect(settlementsAction.markPaymentAsPaid).toHaveBeenCalledWith('trip-1', 'ana', 1000)
    )
  })

  it("does not let the recipient mark someone else's payment as paid", () => {
    renderBalances({ currentUserId: 'ana', tripId: 'trip-1', allowMarkPaid: true })

    expect(screen.queryByRole('button', { name: 'Mark paid' })).toBeNull()
  })

  it('keeps the balance of someone who left the trip so the total still adds up', () => {
    renderBalances({
      members: members.slice(0, 2),
      expenses: [expense('dinner', 3000, 'ana', ['ana', 'bruno', 'carla'])],
    })

    expect(balanceOf('carla')).toBe('A former memberowes €10.00')
    expect(screen.getAllByTestId('settlement').map(summaryOf)).toContain(
      'A former member pays you€10.00'
    )
  })

  describe('payments', () => {
    const pending = { id: 'p1', from: 'bruno', to: 'ana', cents: 1000, status: 'pending' as const }
    const paid = { id: 'p2', from: 'carla', to: 'ana', cents: 1000, status: 'confirmed' as const }

    it('offers the payment form only to a member who owes money', () => {
      renderBalances({ currentUserId: 'ana' })
      expect(screen.queryByTestId('payment-form')).toBeNull()
      cleanup()

      renderBalances({ currentUserId: 'bruno' })
      expect(screen.getByTestId('payment-form')).toBeTruthy()
      expect(screen.queryAllByRole('button').map((button) => button.textContent)).toEqual(['Mark as paid'])
    })

    it('lets a member who owes several people choose who they paid, from those who are owed', () => {
      renderBalances({
        currentUserId: 'bruno',
        expenses: [
          expense('dinner', 3000, 'ana', ['ana', 'bruno']),
          expense('taxi', 2000, 'carla', ['carla', 'bruno']),
        ],
      })

      const receiver = screen.getByLabelText('Who did you pay?') as HTMLSelectElement
      expect([...receiver.options].map((option) => option.text)).toEqual(['Ana', 'Carla'])
      expect((screen.getByLabelText('Payment amount (€)') as HTMLInputElement).value).toBe('15.00')
    })

    it('does not offer someone the member already paid, nor someone who owes money', () => {
      renderBalances({
        currentUserId: 'bruno',
        expenses: [
          expense('dinner', 3000, 'ana', ['ana', 'bruno']),
          expense('taxi', 2000, 'carla', ['carla', 'bruno']),
        ],
        payments: [{ id: 'p1', from: 'bruno', to: 'ana', cents: 500, status: 'pending' }],
      })

      const receiver = screen.getByLabelText('Who did you pay?') as HTMLSelectElement
      expect([...receiver.options].map((option) => option.text)).toEqual(['Carla'])
    })

    it('limits the payment to what the member owes when that is less than what the other is owed', () => {
      renderBalances({
        currentUserId: 'bruno',
        expenses: [expense('dinner', 3000, 'ana', ['ana', 'bruno', 'carla'])],
      })

      // Ana is owed €20.00 but Bruno only owes €10.00.
      expect((screen.getByLabelText('Payment amount (€)') as HTMLInputElement).value).toBe('10.00')
    })

    it('hides the form when every member the user owes already has a pending payment', () => {
      renderBalances({
        currentUserId: 'bruno',
        payments: [{ id: 'p1', from: 'bruno', to: 'ana', cents: 1000, status: 'pending' }],
      })

      expect(screen.queryByTestId('payment-form')).toBeNull()
    })

    it('shows a pending payment as pending and offers the receiver to confirm or reject it', () => {
      renderBalances({ payments: [pending] })

      expect(screen.getByTestId('payment').textContent).toContain('Bruno paid you')
      expect(screen.getByTestId('payment-status').textContent).toBe('Pending confirmation')
      expect(screen.getByTestId('settlement-status').textContent).toBe('Pending confirmation')
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Reject' })).toBeTruthy()
      // Pending payments do not move the balances.
      expect(balanceOf('bruno')).toBe('Brunoowes €10.00')
    })

    it('shows how much is pending when the payment covers only part of the suggested one', () => {
      renderBalances({ payments: [{ ...pending, cents: 400 }] })

      expect(screen.getByTestId('settlement-status').textContent).toBe('€4.00 pending confirmation')
      expect(screen.getByTestId('payment-status').textContent).toBe('Pending confirmation')
    })

    it('does not offer the payer to confirm their own payment, nor to mark it twice', () => {
      renderBalances({ payments: [pending], currentUserId: 'bruno' })

      expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull()
      expect(screen.queryByTestId('payment-form')).toBeNull()
      expect(screen.getByTestId('payment').textContent).toContain('You paid Ana')
    })

    it('updates the balances and the payments once a payment is confirmed', () => {
      renderBalances({ payments: [paid] })

      expect(screen.getByTestId('payment-status').textContent).toBe('Paid')
      expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull()
      expect(balanceOf('carla')).toBe('Carlais settled up')
      expect(balanceOf('ana')).toBe('Youare owed €10.00')
      expect(screen.getAllByTestId('settlement')).toHaveLength(1)
    })

    it('says everyone is settled up after the last payment is confirmed', () => {
      renderBalances({ payments: [paid, { ...pending, status: 'confirmed' }] })

      expect(screen.getByTestId('settlements-empty').textContent).toBe('Everyone is settled up.')
      expect(screen.getAllByTestId('payment')).toHaveLength(2)
    })

    it('names a former member that is part of a payment', () => {
      renderBalances({ payments: [{ ...paid, from: 'gone' }] })

      expect(screen.getByTestId('payment').textContent).toContain('A former member paid you')
    })

    it('still shows the payments when there are no expenses left', () => {
      renderBalances({ expenses: [], payments: [paid] })

      expect(screen.queryByTestId('balances-empty')).toBeNull()
      expect(screen.getByTestId('payment')).toBeTruthy()
    })
  })
})
