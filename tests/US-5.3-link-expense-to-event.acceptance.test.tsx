import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { Expenses } from '@/app/trips/[id]/expenses'
import { PinVoteCard } from '@/components/map/PinVoteCard'
import {
  getEventExpenses,
  getEventExpensesTotalCents,
  mapExpenseRows,
  validateExpense,
  type Expense,
} from '@/utils/expenses'
import type { Pin } from '@/types/map'

const mockSaveExpense = vi.fn()
const mockDeleteExpense = vi.fn()

vi.mock('@/app/trips/actions/expenses', () => ({
  saveExpense: (...args: unknown[]) => mockSaveExpense(...args),
  deleteExpense: (...args: unknown[]) => mockDeleteExpense(...args),
}))

describe('US-5.3: Link an expense to an itinerary event', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSaveExpense.mockResolvedValue({ success: true })
  })

  it('validates, maps, filters, and sums expenses linked to an itinerary event', () => {
    const valid = validateExpense({
      description: 'Museum tickets',
      amount: '24.50',
      paidBy: 'u1',
      participants: ['u1', 'u2'],
      pinId: 'pin-1',
    })
    expect('expense' in valid).toBe(true)
    if ('expense' in valid) {
      expect(valid.expense.pinId).toBe('pin-1')
    }

    const validNoEvent = validateExpense({
      description: 'Taxi',
      amount: '10',
      paidBy: 'u1',
      participants: ['u1'],
      pinId: '  ',
    })
    expect('expense' in validNoEvent).toBe(true)
    if ('expense' in validNoEvent) {
      expect(validNoEvent.expense.pinId).toBeUndefined()
    }

    const mapped = mapExpenseRows([
      {
        id: 'e1',
        description: 'Museum tickets',
        amount_cents: 2450,
        paid_by: 'u1',
        created_at: '2026-12-10T10:00:00Z',
        pin_id: 'pin-1',
        trip_expense_participants: [{ user_id: 'u1', share_cents: 1225 }],
      },
      {
        id: 'e2',
        description: 'Audio guide',
        amount_cents: 550,
        paid_by: 'u2',
        created_at: '2026-12-10T11:00:00Z',
        pin_id: 'pin-1',
        trip_expense_participants: [{ user_id: 'u2', share_cents: 550 }],
      },
      {
        id: 'e3',
        description: 'Airport bus',
        amount_cents: 1200,
        paid_by: 'u1',
        created_at: '2026-12-10T12:00:00Z',
        pin_id: null,
        trip_expense_participants: [{ user_id: 'u1', share_cents: 1200 }],
      },
    ])

    const eventExpenses = getEventExpenses(mapped, 'pin-1')
    expect(eventExpenses).toHaveLength(2)
    expect(getEventExpensesTotalCents(eventExpenses)).toBe(3000)
  })

  it('Given I log an expense, then I can optionally choose the itinerary event it belongs to', async () => {
    const members = [
      { user_id: 'u1', display_name: 'Alice' },
      { user_id: 'u2', display_name: 'Bob' },
    ]
    const events = [
      { id: 'pin-1', name: 'Louvre Museum' },
      { id: 'pin-2', name: 'Eiffel Tower' },
    ]
    const existingExpenses: Expense[] = [
      {
        id: 'e1',
        description: 'Entry tickets',
        amountCents: 3000,
        paidBy: 'u1',
        createdAt: '2026-12-10T10:00:00Z',
        pinId: 'pin-1',
        participants: [
          { userId: 'u1', shareCents: 1500 },
          { userId: 'u2', shareCents: 1500 },
        ],
      },
    ]

    render(
      <Expenses
        tripId="trip-1"
        members={members}
        expenses={existingExpenses}
        events={events}
        currentUserId="u1"
        isOrganizer={true}
      />
    )

    expect(screen.getByTestId('expense-event-badge-e1')).toHaveTextContent('Louvre Museum')

    fireEvent.change(screen.getByLabelText('What was it for?'), {
      target: { value: 'Summit tickets' },
    })
    fireEvent.change(screen.getByLabelText('Amount (€)'), {
      target: { value: '40.00' },
    })
    fireEvent.change(screen.getByTestId('expense-event-select'), {
      target: { value: 'pin-2' },
    })
    fireEvent.submit(screen.getByTestId('expense-form'))

    await waitFor(() => {
      expect(mockSaveExpense).toHaveBeenCalledWith(
        'trip-1',
        expect.objectContaining({
          description: 'Summit tickets',
          amount: '40.00',
          pinId: 'pin-2',
        }),
        undefined
      )
    })
  })

  it('Given an event has linked expenses, when I open the event, then I see its expenses and total cost', () => {
    const pin: Pin = {
      id: 'pin-1',
      tripId: 'trip-1',
      name: 'Louvre Museum',
      category: 'visit',
      lat: 48.8606,
      lng: 2.3376,
      proposedBy: 'u1',
      createdAt: '2026-12-10T10:00:00Z',
      isConfirmed: true,
      votes: [],
    }
    const linkedExpenses: Expense[] = [
      {
        id: 'e1',
        description: 'Entry tickets',
        amountCents: 3000,
        paidBy: 'u1',
        createdAt: '2026-12-10T10:00:00Z',
        pinId: 'pin-1',
        participants: [{ userId: 'u1', shareCents: 3000 }],
      },
      {
        id: 'e2',
        description: 'Audio guide',
        amountCents: 550,
        paidBy: 'u2',
        createdAt: '2026-12-10T11:00:00Z',
        pinId: 'pin-1',
        participants: [{ userId: 'u2', shareCents: 550 }],
      },
    ]

    render(<PinVoteCard pin={pin} expenses={linkedExpenses} />)

    expect(screen.getByTestId('pin-expenses-section')).toBeInTheDocument()
    expect(screen.getByTestId('pin-expenses-total')).toHaveTextContent('Total: €35.50')
    expect(screen.getByTestId('pin-expense-e1')).toHaveTextContent('Entry tickets')
    expect(screen.getByTestId('pin-expense-e1')).toHaveTextContent('€30.00')
    expect(screen.getByTestId('pin-expense-e2')).toHaveTextContent('Audio guide')
    expect(screen.getByTestId('pin-expense-e2')).toHaveTextContent('€5.50')
  })
})
