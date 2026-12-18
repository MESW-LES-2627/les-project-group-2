/**
 * @file tests/expenses-utils.test.ts
 * @brief Unit tests for the shared expense helpers.
 */

import { describe, expect, it } from 'vitest'
import {
  MAX_EXPENSE_CENTS,
  canManageExpense,
  describeMemberPosition,
  formatCents,
  getMemberExpenseHistory,
  mapExpenseRows,
  formatPercentage,
  parseAmountToCents,
  parsePercentageToBasisPoints,
  percentagesToShares,
  splitEqually,
  validateExpense,
  type Expense,
} from '@/utils/expenses'

describe('parseAmountToCents', () => {
  it('converts whole and decimal amounts to cents', () => {
    expect(parseAmountToCents('12')).toBe(1200)
    expect(parseAmountToCents('12.5')).toBe(1250)
    expect(parseAmountToCents('12.50')).toBe(1250)
    expect(parseAmountToCents('0.05')).toBe(5)
    expect(parseAmountToCents('1000000')).toBe(100_000_000)
  })

  it('accepts a comma as the decimal separator and ignores surrounding spaces', () => {
    expect(parseAmountToCents(' 12,5 ')).toBe(1250)
  })

  it('does not suffer from floating point errors', () => {
    expect(parseAmountToCents('19.99')).toBe(1999)
    expect(parseAmountToCents('0.29')).toBe(29)
  })

  it('rejects text, negatives, more than two decimals and empty values', () => {
    for (const input of ['', 'abc', '-5', '1.234', '1.2.3', '1e3', '€5', '.5', '5.']) {
      expect(parseAmountToCents(input)).toBeNull()
    }
  })

  it('rejects amounts too large to be exact', () => {
    expect(parseAmountToCents('9'.repeat(30))).toBeNull()
  })

  it('parses zero so the validation can reject it with a clear message', () => {
    expect(parseAmountToCents('0')).toBe(0)
  })
})

describe('formatCents', () => {
  it('formats cents as euros', () => {
    expect(formatCents(1250)).toBe('€12.50')
    expect(formatCents(5)).toBe('€0.05')
    expect(formatCents(100)).toBe('€1.00')
    expect(formatCents(123456789)).toBe('€1,234,567.89')
  })

  it('formats negative amounts', () => {
    expect(formatCents(-250)).toBe('-€2.50')
  })
})

describe('splitEqually', () => {
  it('splits an amount that divides evenly', () => {
    expect(splitEqually(3000, ['b', 'a', 'c'])).toEqual([
      { userId: 'a', shareCents: 1000 },
      { userId: 'b', shareCents: 1000 },
      { userId: 'c', shareCents: 1000 },
    ])
  })

  it('gives the extra cents to the first participants so the shares add up', () => {
    const shares = splitEqually(1000, ['c', 'b', 'a'])

    expect(shares.map((share) => share.shareCents)).toEqual([334, 333, 333])
    expect(shares.reduce((sum, share) => sum + share.shareCents, 0)).toBe(1000)
    expect(splitEqually(1001, ['a', 'b', 'c']).map((s) => s.shareCents)).toEqual([334, 334, 333])
  })

  it('always adds up to the amount', () => {
    for (const amount of [1, 2, 7, 99, 1000, 12345]) {
      for (const count of [1, 2, 3, 4, 7]) {
        const ids = Array.from({ length: count }, (_, index) => `member-${index}`)
        const total = splitEqually(amount, ids).reduce((sum, share) => sum + share.shareCents, 0)
        expect(total).toBe(amount)
      }
    }
  })

  it('counts a repeated participant once', () => {
    expect(splitEqually(100, ['a', 'a', 'b']).map((share) => share.shareCents)).toEqual([50, 50])
  })

  it('returns nothing without participants', () => {
    expect(splitEqually(100, [])).toEqual([])
  })
})

describe('validateExpense', () => {
  const valid = {
    description: '  Dinner  ',
    amount: '12,50',
    paidBy: 'ana',
    participants: ['ana', 'bruno', 'ana'],
  }

  it('cleans a valid expense', () => {
    expect(validateExpense(valid)).toEqual({
      expense: {
        description: 'Dinner',
        amountCents: 1250,
        paidBy: 'ana',
        participants: ['ana', 'bruno'],
        pinId: null,
      },
    })
  })

  it('requires a description', () => {
    expect(validateExpense({ ...valid, description: '   ' })).toEqual({
      error: 'Describe what the expense was for.',
    })
  })

  it('limits the description to 200 characters', () => {
    expect(validateExpense({ ...valid, description: 'a'.repeat(201) })).toEqual({
      error: 'The description can have at most 200 characters.',
    })
  })

  it('requires an amount greater than zero with at most two decimals', () => {
    const expected = { error: 'Enter an amount greater than zero, with at most two decimals.' }

    expect(validateExpense({ ...valid, amount: '0' })).toEqual(expected)
    expect(validateExpense({ ...valid, amount: '0.00' })).toEqual(expected)
    expect(validateExpense({ ...valid, amount: '-3' })).toEqual(expected)
    expect(validateExpense({ ...valid, amount: 'ten' })).toEqual(expected)
    expect(validateExpense({ ...valid, amount: '1.999' })).toEqual(expected)
  })

  it('limits the amount', () => {
    expect(validateExpense({ ...valid, amount: String(MAX_EXPENSE_CENTS / 100 + 1) })).toEqual({
      error: 'The amount can be at most €1,000,000.00.',
    })
    expect('expense' in validateExpense({ ...valid, amount: String(MAX_EXPENSE_CENTS / 100) })).toBe(true)
  })

  it('requires a payer', () => {
    expect(validateExpense({ ...valid, paidBy: '' })).toEqual({ error: 'Choose who paid.' })
  })

  it('requires at least one participant', () => {
    expect(validateExpense({ ...valid, participants: [] })).toEqual({
      error: 'Choose at least one participant.',
    })
  })
})

describe('mapExpenseRows', () => {
  it('maps rows with their participants, newest first', () => {
    const expenses = mapExpenseRows([
      {
        id: 'old',
        description: 'Taxi',
        amount_cents: 999,
        paid_by: 'ana',
        created_at: '2026-11-19T10:00:00Z',
        trip_expense_participants: [{ user_id: 'ana', share_cents: 999 }],
      },
      {
        id: 'new',
        description: 'Dinner',
        amount_cents: 3000,
        paid_by: 'bruno',
        created_at: '2026-11-20T10:00:00Z',
        trip_expense_participants: [
          { user_id: 'ana', share_cents: 1500 },
          { user_id: 'bruno', share_cents: 1500 },
        ],
      },
    ])

    expect(expenses.map((expense) => expense.id)).toEqual(['new', 'old'])
    expect(expenses[0]).toEqual({
      id: 'new',
      description: 'Dinner',
      amountCents: 3000,
      paidBy: 'bruno',
      createdAt: '2026-11-20T10:00:00Z',
      participants: [
        { userId: 'ana', shareCents: 1500 },
        { userId: 'bruno', shareCents: 1500 },
      ],
    })
  })

  it('handles missing dates and participants', () => {
    const [expense] = mapExpenseRows([
      { id: 'x', description: 'Tickets', amount_cents: 100, paid_by: 'ana' },
    ])

    expect(expense.createdAt).toBe('')
    expect(expense.participants).toEqual([])
  })
})

describe('canManageExpense', () => {
  const expense: Expense = {
    id: 'e1',
    description: 'Dinner',
    amountCents: 3000,
    paidBy: 'ana',
    createdAt: '',
    participants: [],
  }

  it('lets the payer and the organizer manage an expense', () => {
    expect(canManageExpense(expense, 'ana', false)).toBe(true)
    expect(canManageExpense(expense, 'org', true)).toBe(true)
  })

  it('does not let another member manage it', () => {
    expect(canManageExpense(expense, 'bruno', false)).toBe(false)
  })
})

describe('parsePercentageToBasisPoints', () => {
  it('converts percentages to hundredths of a percent', () => {
    expect(parsePercentageToBasisPoints('50')).toBe(5000)
    expect(parsePercentageToBasisPoints('33,33')).toBe(3333)
    expect(parsePercentageToBasisPoints(' 12.5 ')).toBe(1250)
    expect(parsePercentageToBasisPoints('0')).toBe(0)
  })

  it('rejects text, negatives and more than two decimals', () => {
    expect(parsePercentageToBasisPoints('')).toBeNull()
    expect(parsePercentageToBasisPoints('half')).toBeNull()
    expect(parsePercentageToBasisPoints('-10')).toBeNull()
    expect(parsePercentageToBasisPoints('33.333')).toBeNull()
  })
})

describe('formatPercentage', () => {
  it('drops needless decimals', () => {
    expect(formatPercentage(10000)).toBe('100%')
    expect(formatPercentage(3333)).toBe('33.33%')
    expect(formatPercentage(1250)).toBe('12.5%')
    expect(formatPercentage(0)).toBe('0%')
  })
})

describe('percentagesToShares', () => {
  it('converts exact percentages', () => {
    expect(percentagesToShares(1000, { ana: 7000, bruno: 3000 })).toEqual({ ana: 700, bruno: 300 })
  })

  it('shares out the cents lost to rounding so the shares add up to the amount', () => {
    const shares = percentagesToShares(100, { ana: 3333, bruno: 3333, carla: 3334 })

    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(100)
    expect(shares).toEqual({ ana: 33, bruno: 33, carla: 34 })
  })

  it('gives the extra cent to the largest fraction, and to the first id on a tie', () => {
    expect(percentagesToShares(1, { bruno: 5000, ana: 5000 })).toEqual({ ana: 1, bruno: 0 })
    expect(percentagesToShares(10, { ana: 3333, bruno: 3333, carla: 3334 })).toEqual({
      ana: 3,
      bruno: 3,
      carla: 4,
    })
  })
})

describe('validateExpense with a custom split (US-5.4)', () => {
  const base = { description: 'Dinner', amount: '10', paidBy: 'ana', participants: ['ana', 'bruno'] }

  it('treats a missing or equal split mode as an equal split', () => {
    expect('shares' in (validateExpense(base) as { expense: object }).expense).toBe(false)
    expect(validateExpense({ ...base, splitMode: 'equal', shares: { ana: '9' } })).toEqual({
      expense: { description: 'Dinner', amountCents: 1000, paidBy: 'ana', participants: ['ana', 'bruno'], pinId: null },
    })
  })

  it('accepts custom amounts that add up to the total', () => {
    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '7', bruno: '3,00' } })).toEqual({
      expense: {
        description: 'Dinner',
        amountCents: 1000,
        paidBy: 'ana',
        participants: ['ana', 'bruno'],
        pinId: null,
        shares: { ana: 700, bruno: 300 },
      },
    })
  })

  it('rejects custom amounts that do not add up to the total', () => {
    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '7', bruno: '2' } })).toEqual({
      error: 'The amounts add up to €9.00, but the expense is €10.00.',
    })
    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '8', bruno: '3' } })).toEqual({
      error: 'The amounts add up to €11.00, but the expense is €10.00.',
    })
  })

  it('asks for an amount for every participant', () => {
    const expected = { error: 'Enter an amount for every participant, with at most two decimals.' }

    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '10' } })).toEqual(expected)
    expect(validateExpense({ ...base, splitMode: 'amounts' })).toEqual(expected)
    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '5', bruno: 'x' } })).toEqual(expected)
    expect(validateExpense({ ...base, splitMode: 'amounts', shares: { ana: '5', bruno: '2.555' } })).toEqual(
      expected
    )
  })

  it('accepts percentages that add up to 100% and converts them to cents', () => {
    expect(
      validateExpense({ ...base, amount: '10.01', splitMode: 'percentages', shares: { ana: '50', bruno: '50' } })
    ).toEqual({
      expense: {
        description: 'Dinner',
        amountCents: 1001,
        paidBy: 'ana',
        participants: ['ana', 'bruno'],
        pinId: null,
        shares: { ana: 501, bruno: 500 },
      },
    })
  })

  it('rejects percentages that do not add up to 100%', () => {
    expect(validateExpense({ ...base, splitMode: 'percentages', shares: { ana: '50', bruno: '40' } })).toEqual({
      error: 'The percentages add up to 90%, but they must add up to 100%.',
    })
    expect(
      validateExpense({ ...base, splitMode: 'percentages', shares: { ana: '60.5', bruno: '50' } })
    ).toEqual({ error: 'The percentages add up to 110.5%, but they must add up to 100%.' })
  })

  it('asks for a percentage for every participant', () => {
    expect(validateExpense({ ...base, splitMode: 'percentages', shares: { ana: '100' } })).toEqual({
      error: 'Enter a percentage for every participant, with at most two decimals.',
    })
  })

  it('still validates the rest of the expense first', () => {
    expect(validateExpense({ ...base, amount: '0', splitMode: 'amounts', shares: {} })).toEqual({
      error: 'Enter an amount greater than zero, with at most two decimals.',
    })
  })
})

describe('getMemberExpenseHistory', () => {
  const expenses: Expense[] = [
    {
      id: 'e1',
      description: 'Dinner',
      amountCents: 3000,
      paidBy: 'ana',
      createdAt: '2026-11-20T19:00:00Z',
      participants: [
        { userId: 'ana', shareCents: 1500 },
        { userId: 'bruno', shareCents: 1500 },
      ],
    },
    {
      id: 'e2',
      description: 'Museum',
      amountCents: 2000,
      paidBy: 'bruno',
      createdAt: '2026-11-21T10:00:00Z',
      participants: [
        { userId: 'ana', shareCents: 1000 },
        { userId: 'bruno', shareCents: 1000 },
      ],
    },
    {
      id: 'e3',
      description: 'Gift for Carla',
      amountCents: 1200,
      paidBy: 'ana',
      createdAt: '2026-11-22T12:00:00Z',
      participants: [{ userId: 'carla', shareCents: 1200 }],
    },
    {
      id: 'e4',
      description: 'Taxi',
      amountCents: 1800,
      paidBy: 'bruno',
      createdAt: '2026-11-23T08:00:00Z',
      participants: [
        { userId: 'bruno', shareCents: 900 },
        { userId: 'carla', shareCents: 900 },
      ],
    },
  ]

  it('includes expenses paid by or shared with the member and computes totals', () => {
    const history = getMemberExpenseHistory(expenses, 'ana')

    expect(history.items.map((item) => item.expense.id)).toEqual(['e1', 'e2', 'e3'])
    expect(history.items.map((item) => item.myShareCents)).toEqual([1500, 1000, 0])
    expect(history.items.map((item) => item.paidByMe)).toEqual([true, false, true])
    expect(history.totalPaidCents).toBe(4200)
    expect(history.totalShareCents).toBe(2500)
  })

  it('returns empty history and zero totals when member has no expenses', () => {
    const history = getMemberExpenseHistory(expenses, 'david')

    expect(history.items).toEqual([])
    expect(history.totalPaidCents).toBe(0)
    expect(history.totalShareCents).toBe(0)
  })
})

describe('describeMemberPosition', () => {
  const dinner: Expense = {
    id: 'e1',
    description: 'Dinner',
    amountCents: 5000,
    paidBy: 'ana',
    createdAt: '',
    participants: [
      { userId: 'ana', shareCents: 1000 },
      { userId: 'bruno', shareCents: 4000 },
    ],
  }

  it('tells the payer what they are owed', () => {
    expect(describeMemberPosition(dinner, 'ana', 'Ana')).toBe(
      'You paid €50.00 and your share is €10.00, so you are owed €40.00.'
    )
  })

  it('tells a participant what they owe the payer', () => {
    expect(describeMemberPosition(dinner, 'bruno', 'Ana')).toBe(
      'Ana paid €50.00 and your share is €40.00, so you owe Ana €40.00.'
    )
  })

  it('handles a payer who is not part of the expense', () => {
    const forOthers = { ...dinner, participants: [{ userId: 'bruno', shareCents: 5000 }] }

    expect(describeMemberPosition(forOthers, 'ana', 'Ana')).toBe(
      'You paid €50.00 for others, so you are owed €50.00.'
    )
  })

  it('handles a payer who keeps the whole amount', () => {
    const mine = { ...dinner, participants: [{ userId: 'ana', shareCents: 5000 }] }

    expect(describeMemberPosition(mine, 'ana', 'Ana')).toBe(
      'You paid €50.00 and it is all yours, so nobody owes you.'
    )
  })

  it('handles a member who is not part of the expense', () => {
    expect(describeMemberPosition(dinner, 'carla', 'Ana')).toBe(
      'Ana paid €50.00. You are not part of this expense.'
    )
  })

  it('handles a participant with a zero share', () => {
    const zero = { ...dinner, participants: [...dinner.participants, { userId: 'carla', shareCents: 0 }] }

    expect(describeMemberPosition(zero, 'carla', 'Ana')).toBe(
      'Ana paid €50.00 and your share is €0.00, so you owe nothing.'
    )
  })
})
