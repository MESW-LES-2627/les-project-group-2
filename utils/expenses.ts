/**
 * @file utils/expenses.ts
 * @brief Pure helpers for shared trip expenses (US-5.1): amount parsing, equal splitting and validation.
 */

/** Smallest amount, in cents, of an expense. */
export const MIN_EXPENSE_CENTS = 1

/** Largest amount, in cents, of an expense (1,000,000.00). */
export const MAX_EXPENSE_CENTS = 100_000_000

/** Longest description of an expense. */
export const MAX_DESCRIPTION_LENGTH = 200

/** How an expense is split between its participants (US-5.4). */
export type SplitMode = 'equal' | 'amounts' | 'percentages'

/** A percentage is stored in hundredths of a percent, so 100% is 10,000. */
export const FULL_PERCENTAGE = 10_000

/**
 * @brief An expense of a trip with what each participant owes.
 */
export interface Expense {
  id: string
  description: string
  amountCents: number
  paidBy: string
  createdAt: string
  pinId?: string | null
  participants: Array<{ userId: string; shareCents: number }>
}

/**
 * @brief Database shape of an expense with its nested participants.
 */
export interface ExpenseRow {
  id: string
  description: string
  amount_cents: number
  paid_by: string
  created_at?: string | null
  pin_id?: string | null
  trip_expense_participants?: Array<{ user_id: string; share_cents: number }> | null
}

/**
 * @brief The values collected by the expense form, before validation.
 */
export interface ExpenseInput {
  description: string
  amount: string
  paidBy: string
  participants: string[]
  pinId?: string | null
  /** How the expense is split. Defaults to an equal split. */
  splitMode?: SplitMode
  /** What each participant typed: an amount in euros or a percentage, depending on the split mode. */
  shares?: Record<string, string>
}

/**
 * @brief Expense values that passed validation, ready to be saved.
 */
export interface ValidExpense {
  description: string
  amountCents: number
  paidBy: string
  participants: string[]
  pinId: string | null
  /** The share of every participant in cents. Only present for custom splits (US-5.4). */
  shares?: Record<string, number>
}

/**
 * @brief Converts the amount typed by a member (e.g. "12.5" or "12,50") to cents.
 * @param input The text of the amount field.
 * @return The amount in cents, or null when it is not a positive amount with at most two decimals.
 */
export function parseAmountToCents(input: string): number | null {
  const text = input.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null

  const [euros, cents = ''] = text.split('.')
  const total = Number(euros) * 100 + Number(cents.padEnd(2, '0'))
  return Number.isSafeInteger(total) ? total : null
}

/**
 * @brief Formats an amount in cents as euros, e.g. 1250 becomes "€12.50".
 * @param cents The amount in cents.
 * @return The formatted amount.
 */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  const euros = Math.floor(absolute / 100)
  const rest = String(absolute % 100).padStart(2, '0')
  return `${sign}€${euros.toLocaleString('en-GB')}.${rest}`
}

/**
 * @brief Splits an amount equally between the participants. Cents that do not divide evenly go to the
 * first participants in alphabetical order of their ids, exactly as the database does.
 * @param amountCents The amount to split.
 * @param participants The ids of the participants.
 * @return The share of every participant. The shares add up to the amount.
 */
export function splitEqually(
  amountCents: number,
  participants: string[]
): Array<{ userId: string; shareCents: number }> {
  const ids = [...new Set(participants)].sort()
  if (ids.length === 0) return []

  const base = Math.floor(amountCents / ids.length)
  const remainder = amountCents % ids.length
  return ids.map((userId, index) => ({
    userId,
    shareCents: base + (index < remainder ? 1 : 0),
  }))
}

function validateDescription(raw: string): { value: string } | { error: string } {
  const description = raw.trim()
/**
 * @brief Converts a percentage typed by a member (e.g. "33.33" or "50") to hundredths of a percent.
 * @param input The text of the percentage field.
 * @return The percentage in hundredths (3333), or null when it is not a number with at most two decimals.
 */
export function parsePercentageToBasisPoints(input: string): number | null {
  const text = input.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null

  const [whole, decimals = ''] = text.split('.')
  return Number(whole) * 100 + Number(decimals.padEnd(2, '0'))
}

/**
 * @brief Formats hundredths of a percent for display, e.g. 3333 becomes "33.33%" and 5000 becomes "50%".
 * @param basisPoints The percentage in hundredths of a percent.
 * @return The formatted percentage.
 */
export function formatPercentage(basisPoints: number): string {
  return `${Number((basisPoints / 100).toFixed(2))}%`
}

/**
 * @brief Turns percentages into amounts in cents. Cents lost to rounding go to the participants with the
 * largest fractions, so the shares always add up to the amount.
 * @param amountCents The amount of the expense.
 * @param percentages The percentage of every participant, in hundredths of a percent. They must add up to 100%.
 * @return The share of every participant in cents.
 */
export function percentagesToShares(
  amountCents: number,
  percentages: Record<string, number>
): Record<string, number> {
  const entries = Object.entries(percentages).sort(([a], [b]) => a.localeCompare(b))
  const parts = entries.map(([userId, basisPoints]) => {
    const exact = amountCents * basisPoints
    return { userId, cents: Math.floor(exact / FULL_PERCENTAGE), fraction: exact % FULL_PERCENTAGE }
  })

  const missing = amountCents - parts.reduce((sum, part) => sum + part.cents, 0)
  const byFraction = [...parts].sort((a, b) => b.fraction - a.fraction)
  for (let i = 0; i < missing; i++) byFraction[i].cents += 1

  return Object.fromEntries(parts.map((part) => [part.userId, part.cents]))
}

/**
 * @brief Reads what each participant typed, one parsed value per participant.
 * @param participants The participants of the expense.
 * @param typed What each participant typed.
 * @param parse Parser of a single value.
 * @return The parsed values, or null when a participant has no valid value.
 */
function parseTypedShares(
  participants: string[],
  typed: Record<string, string>,
  parse: (text: string) => number | null
): Record<string, number> | null {
  const parsed: Record<string, number> = {}
  for (const userId of participants) {
    const value = parse(typed[userId] ?? '')
    if (value === null) return null
    parsed[userId] = value
  }
  return parsed
}

const sumOf = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)

/**
 * @brief Validates a split by custom amounts.
 * @param amountCents The amount of the expense.
 * @param participants The participants of the expense.
 * @param typed What each participant typed, in euros.
 * @return The shares in cents, or an error message.
 */
function validateAmountShares(
  amountCents: number,
  participants: string[],
  typed: Record<string, string>
): { shares: Record<string, number> } | { error: string } {
  const shares = parseTypedShares(participants, typed, parseAmountToCents)
  if (!shares) return { error: 'Enter an amount for every participant, with at most two decimals.' }

  const total = sumOf(shares)
  if (total !== amountCents) {
    return {
      error: `The amounts add up to ${formatCents(total)}, but the expense is ${formatCents(amountCents)}.`,
    }
  }
  return { shares }
}

/**
 * @brief Validates a split by percentages and converts it to amounts.
 * @param amountCents The amount of the expense.
 * @param participants The participants of the expense.
 * @param typed What each participant typed, in percent.
 * @return The shares in cents, or an error message.
 */
function validatePercentageShares(
  amountCents: number,
  participants: string[],
  typed: Record<string, string>
): { shares: Record<string, number> } | { error: string } {
  const percentages = parseTypedShares(participants, typed, parsePercentageToBasisPoints)
  if (!percentages) return { error: 'Enter a percentage for every participant, with at most two decimals.' }

  const total = sumOf(percentages)
  if (total !== FULL_PERCENTAGE) {
    return {
      error: `The percentages add up to ${formatPercentage(total)}, but they must add up to 100%.`,
    }
  }
  return { shares: percentagesToShares(amountCents, percentages) }
}

/**
 * @brief Validates how the expense is split.
 * @param input The values typed by the member.
 * @param amountCents The amount of the expense.
 * @param participants The participants of the expense.
 * @return The custom shares in cents (nothing for an equal split), or an error message.
 */
function validateSplit(
  input: ExpenseInput,
  amountCents: number,
  participants: string[]
): { shares?: Record<string, number> } | { error: string } {
  if (!input.splitMode || input.splitMode === 'equal') return {}

  const typed = input.shares ?? {}
  return input.splitMode === 'amounts'
    ? validateAmountShares(amountCents, participants, typed)
    : validatePercentageShares(amountCents, participants, typed)
}

function validateDescription(raw: string): { value: string } | { error: string } {
  const description = raw.trim()
  if (!description) return { error: 'Describe what the expense was for.' }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return { error: `The description can have at most ${MAX_DESCRIPTION_LENGTH} characters.` }
  }
  return { value: description }
}

function validateAmount(raw: string): { value: number } | { error: string } {
  const amountCents = parseAmountToCents(raw)
  if (amountCents === null || amountCents < MIN_EXPENSE_CENTS) {
    return { error: 'Enter an amount greater than zero, with at most two decimals.' }
  }
  if (amountCents > MAX_EXPENSE_CENTS) {
    return { error: `The amount can be at most ${formatCents(MAX_EXPENSE_CENTS)}.` }
  }
  return { value: amountCents }
}

/**
 * @brief Validates the values of the expense form.
 * @param input The values typed by the member.
 * @return The cleaned expense, or an error message to show to the member.
 */
export function validateExpense(input: ExpenseInput): { expense: ValidExpense } | { error: string } {
  const descResult = validateDescription(input.description)
  if ('error' in descResult) return descResult

  const amountResult = validateAmount(input.amount)
  if ('error' in amountResult) return amountResult

  if (!input.paidBy) return { error: 'Choose who paid.' }

  const participants = [...new Set(input.participants)]
  if (participants.length === 0) return { error: 'Choose at least one participant.' }

  const pinId = input.pinId?.trim() || null
  const split = validateSplit(input, amountResult.value, participants)
  if ('error' in split) return { error: split.error }

  return {
    expense: {
      description: descResult.value,
      amountCents: amountResult.value,
      paidBy: input.paidBy,
      participants,
      pinId,
      ...split,
    },
  }
}

/**
 * @brief Maps the expense rows of the database to the client model, newest first.
 * @param rows Expense rows with their nested participants.
 * @return The expenses.
 */
export function mapExpenseRows(rows: ExpenseRow[]): Expense[] {
  return rows
    .map((row) => ({
      id: row.id,
      description: row.description,
      amountCents: row.amount_cents,
      paidBy: row.paid_by,
      createdAt: row.created_at ?? '',
      ...(row.pin_id ? { pinId: row.pin_id } : {}),
      participants: (row.trip_expense_participants ?? []).map((participant) => ({
        userId: participant.user_id,
        shareCents: participant.share_cents,
      })),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/**
 * @brief Checks whether a member can edit or delete an expense: its payer or the trip organizer.
 * @param expense The expense.
 * @param userId The current user.
 * @param isOrganizer Whether the current user is the trip organizer.
 * @return True when the member may edit or delete it.
 */
export function canManageExpense(expense: Expense, userId: string, isOrganizer: boolean): boolean {
  return isOrganizer || expense.paidBy === userId
}

/**
 * @brief Returns all expenses linked to a specific itinerary event (pin).
 * @param expenses All trip expenses.
 * @param pinId The itinerary event (pin) id.
 */
export function getEventExpenses(expenses: Expense[], pinId: string): Expense[] {
  return expenses.filter((expense) => expense.pinId === pinId)
}

/**
 * @brief Sums the total cost in cents for a list of expenses.
 * @param expenses The expenses to sum.
 */
export function getEventExpensesTotalCents(expenses: Expense[]): number {
  return expenses.reduce((sum, expense) => sum + expense.amountCents, 0) 
}

export interface MemberExpenseHistoryItem {
  expense: Expense
  myShareCents: number
  paidByMe: boolean
}

export interface MemberExpenseHistory {
  items: MemberExpenseHistoryItem[]
  totalPaidCents: number
  totalShareCents: number
}

/**
 * @brief Filters expenses to those paid by or shared with a member, and computes total paid and total shares.
 * @param expenses All trip expenses.
 * @param userId The member's user ID.
 * @return History items with per-expense share plus total paid and total share in cents.
 */
export function getMemberExpenseHistory(expenses: Expense[], userId: string): MemberExpenseHistory {
  const items: MemberExpenseHistoryItem[] = []
  let totalPaidCents = 0
  let totalShareCents = 0

  for (const expense of expenses) {
    const paidByMe = expense.paidBy === userId
    const participant = expense.participants.find((p) => p.userId === userId)

    if (!paidByMe && !participant) continue

    const myShareCents = participant?.shareCents ?? 0
    if (paidByMe) totalPaidCents += expense.amountCents
    totalShareCents += myShareCents

    items.push({
      expense,
      myShareCents,
      paidByMe,
    })
  }

  return { items, totalPaidCents, totalShareCents }
}

/**
 * @brief Says in one sentence who paid an expense and what that means for a member: what they are owed or
 * what they owe, so the payer and the share never read as a contradiction.
 * @param expense The expense.
 * @param userId The member the sentence is about.
 * @param payerName The display name of the payer, used when the member is not the payer.
 * @return A sentence such as "You paid €50.00 and your share is €10.00, so you are owed €40.00."
 */
export function describeMemberPosition(expense: Expense, userId: string, payerName: string): string {
  const total = formatCents(expense.amountCents)
  const share = expense.participants.find((participant) => participant.userId === userId)?.shareCents
  const paidByMe = expense.paidBy === userId

  if (paidByMe) {
    if (share === undefined) return `You paid ${total} for others, so you are owed ${total}.`
    const owed = expense.amountCents - share
    if (owed === 0) return `You paid ${total} and it is all yours, so nobody owes you.`
    return `You paid ${total} and your share is ${formatCents(share)}, so you are owed ${formatCents(owed)}.`
  }

  if (share === undefined) return `${payerName} paid ${total}. You are not part of this expense.`
  if (share === 0) return `${payerName} paid ${total} and your share is ${formatCents(0)}, so you owe nothing.`
  return `${payerName} paid ${total} and your share is ${formatCents(share)}, so you owe ${payerName} ${formatCents(share)}.`
}
