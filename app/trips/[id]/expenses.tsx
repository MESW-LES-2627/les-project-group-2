'use client'

/**
 * @file app/trips/[id]/expenses.tsx
 * @brief Shared expenses of the trip: members log what they paid, choose who shares it and how it is split
 * (equally, by custom amounts or by percentages), and see each share (US-5.1, US-5.4).
 */

import { useState, useTransition } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { deleteExpense, saveExpense } from '@/app/trips/actions/expenses'
import {
  MAX_DESCRIPTION_LENGTH,
  canManageExpense,
  describeMemberPosition,
  formatCents,
  parseAmountToCents,
  parsePercentageToBasisPoints,
  splitEqually,
  FULL_PERCENTAGE,
  formatPercentage,
  getMemberExpenseHistory,
  type Expense,
  type SplitMode,
} from '@/utils/expenses'

interface ExpenseMember {
  user_id: string
  display_name: string
}

interface ExpenseEvent {
  id: string
  name: string
}

interface ExpensesProps {
  tripId: string
  members: ExpenseMember[]
  expenses: Expense[]
  events?: ExpenseEvent[]
  currentUserId: string
  isOrganizer: boolean
}

interface FormState {
  description: string
  amount: string
  paidBy: string
  participants: string[]
  pinId: string
  splitMode: SplitMode
  shares: Record<string, string>
}

const SPLIT_OPTIONS: Array<{ mode: SplitMode; label: string }> = [
  { mode: 'equal', label: 'Equally' },
  { mode: 'amounts', label: 'Custom amounts' },
  { mode: 'percentages', label: 'Percentages' },
]

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 [color-scheme:light] outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100'

/**
 * @brief Formats the creation date of an expense for display.
 * @param value ISO timestamp.
 * @return A date such as "20 Nov 2026", or an empty string when it is missing.
 */
function formatDate(value: string): string {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function emptyForm(members: ExpenseMember[], currentUserId: string): FormState {
  return {
    description: '',
    amount: '',
    paidBy: currentUserId,
    participants: members.map((member) => member.user_id),
    pinId: '',
    splitMode: 'equal',
    shares: {},
  }
}

/**
 * @brief Fills the form to edit an expense. An expense whose shares are not an equal split is edited as
 * custom amounts, with the current shares already typed in.
 * @param expense The expense to edit.
 * @return The form state.
 */
function formFromExpense(expense: Expense): FormState {
  const userIds = expense.participants.map((participant) => participant.userId)
  const equal = splitEqually(expense.amountCents, userIds)
  const isEqual = expense.participants.every(
    (participant) => equal.find((share) => share.userId === participant.userId)?.shareCents === participant.shareCents
  )

  return {
    description: expense.description,
    amount: (expense.amountCents / 100).toFixed(2),
    paidBy: expense.paidBy,
    participants: userIds,
    pinId: expense.pinId ?? '',
    splitMode: isEqual ? 'equal' : 'amounts',
    shares: isEqual
      ? {}
      : Object.fromEntries(
          expense.participants.map((participant) => [participant.userId, (participant.shareCents / 100).toFixed(2)])
        ),
  }
}

/**
 * @brief Summarises how much of the expense the typed shares cover, so the member sees what is missing.
 * @param form The form state.
 * @return A short message such as "€7.00 of €10.00 assigned", or null for an equal split.
 */
function splitTotal(form: FormState): string | null {
  if (form.splitMode === 'equal') return null

  const values = form.participants.map((id) => form.shares[id] ?? '')
  if (form.splitMode === 'percentages') {
    const total = values.reduce((sum, value) => sum + (parsePercentageToBasisPoints(value) ?? 0), 0)
    return `${formatPercentage(total)} of ${formatPercentage(FULL_PERCENTAGE)} assigned`
  }

  const total = values.reduce((sum, value) => sum + (parseAmountToCents(value) ?? 0), 0)
  const amount = parseAmountToCents(form.amount)
  return `${formatCents(total)} of ${amount === null ? formatCents(0) : formatCents(amount)} assigned`
}

interface SplitFieldsProps {
  members: ExpenseMember[]
  form: FormState
  onChange: (form: FormState) => void
}

/**
 * @brief Choice of split mode and, for custom splits, one field per participant.
 * @param props Component properties.
 */
function SplitFields({ members, form, onChange }: SplitFieldsProps) {
  const total = splitTotal(form)
  const unit = form.splitMode === 'percentages' ? '%' : '€'

  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 block text-sm font-medium text-gray-700">Split</legend>
      <div className="flex flex-wrap gap-2">
        {SPLIT_OPTIONS.map((option) => (
          <label
            key={option.mode}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-800"
          >
            <input
              type="radio"
              name="expense-split-mode"
              checked={form.splitMode === option.mode}
              onChange={() => onChange({ ...form, splitMode: option.mode })}
              className="h-4 w-4 accent-blue-700"
            />
            {option.label}
          </label>
        ))}
      </div>

      {total && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {members
            .filter((member) => form.participants.includes(member.user_id))
            .map((member) => (
              <label key={member.user_id} className="flex items-center gap-3 text-sm text-gray-700">
                <span className="w-28 truncate">{member.display_name}</span>
                <input
                  aria-label={`${form.splitMode === 'percentages' ? 'Percentage' : 'Amount'} for ${member.display_name}`}
                  inputMode="decimal"
                  value={form.shares[member.user_id] ?? ''}
                  onChange={(e) =>
                    onChange({ ...form, shares: { ...form.shares, [member.user_id]: e.target.value } })
                  }
                  placeholder="0.00"
                  className={inputClass}
                />
                <span aria-hidden="true">{unit}</span>
              </label>
            ))}
          <p data-testid="split-total" className="text-sm text-gray-500 sm:col-span-2">
            {total}
          </p>
        </div>
      )}
    </fieldset>
  )
}

interface ExpenseFormProps {
  members: ExpenseMember[]
  events: ExpenseEvent[]
  form: FormState
  isEditing: boolean
  isPending: boolean
  error: string | null
  onChange: (form: FormState) => void
  onSubmit: () => void
  onCancel: () => void
}

function ExpenseForm({
  members,
  events,
  form,
  isEditing,
  isPending,
  error,
  onChange,
  onSubmit,
  onCancel,
}: ExpenseFormProps) {
  const toggleParticipant = (userId: string) => {
    const selected = form.participants.includes(userId)
    onChange({
      ...form,
      participants: selected
        ? form.participants.filter((id) => id !== userId)
        : [...form.participants, userId],
    })
  }

  return (
    <form
      data-testid="expense-form"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      className="mt-6 grid gap-4 rounded-2xl bg-gray-50 p-5 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <label htmlFor="expense-description" className="mb-2 block text-sm font-medium text-gray-700">
          What was it for?
        </label>
        <input
          id="expense-description"
          value={form.description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          placeholder="e.g. Dinner at the beach"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="expense-amount" className="mb-2 block text-sm font-medium text-gray-700">
          Amount (€)
        </label>
        <input
          id="expense-amount"
          inputMode="decimal"
          value={form.amount}
          onChange={(e) => onChange({ ...form, amount: e.target.value })}
          placeholder="0.00"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="expense-payer" className="mb-2 block text-sm font-medium text-gray-700">
          Who paid?
        </label>
        <select
          id="expense-payer"
          value={form.paidBy}
          onChange={(e) => onChange({ ...form, paidBy: e.target.value })}
          className={inputClass}
        >
          {members.map((member) => (
            <option key={member.user_id} value={member.user_id}>
              {member.display_name}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="expense-event" className="mb-2 block text-sm font-medium text-gray-700">
          Itinerary event (optional)
        </label>
        <select
          id="expense-event"
          data-testid="expense-event-select"
          value={form.pinId}
          onChange={(e) => onChange({ ...form, pinId: e.target.value })}
          className={inputClass}
        >
          <option value="">None (general trip expense)</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="mb-2 block text-sm font-medium text-gray-700">Who is it for?</legend>
        <div className="flex flex-wrap gap-2">
          {members.map((member) => (
            <label
              key={member.user_id}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-800"
            >
              <input
                type="checkbox"
                checked={form.participants.includes(member.user_id)}
                onChange={() => toggleParticipant(member.user_id)}
                className="h-4 w-4 accent-blue-700"
              />
              {member.display_name}
            </label>
          ))}
        </div>
      </fieldset>

      <SplitFields members={members} form={form} onChange={onChange} />

      {error && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
          {error}
        </p>
      )}

      <div className="flex gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
        >
          {isEditing ? 'Save expense' : 'Add expense'}
        </button>
        {isEditing && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-gray-200 px-6 py-3 text-sm font-semibold text-gray-700 transition hover:border-gray-300"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

interface ExpenseItemProps {
  expense: Expense
  names: Map<string, string>
  eventNames: Map<string, string>
  currentUserId: string
  canManage: boolean
  isPending: boolean
  onEdit: () => void
  onDelete: () => void
}

function ExpenseItem({
  expense,
  names,
  eventNames,
  currentUserId,
  canManage,
  isPending,
  onEdit,
  onDelete,
}: ExpenseItemProps) {
  const payerName = names.get(expense.paidBy) ?? 'A former member'
  const date = formatDate(expense.createdAt)
  const eventName = expense.pinId ? eventNames.get(expense.pinId) : undefined

  return (
    <li data-testid={`expense-${expense.id}`} className="py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900">{expense.description}</p>
          {eventName && (
            <span
              data-testid={`expense-event-badge-${expense.id}`}
              className="mt-1 inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
            >
              {eventName}
            </span>
          )}
          {date && <p className="mt-1 text-sm text-gray-500">{date}</p>}
        </div>
        <p data-testid="expense-amount" className="text-lg font-bold text-gray-900">
          {formatCents(expense.amountCents)}
        </p>
      </div>

      <p data-testid="expense-my-share" className="mt-2 text-sm font-medium text-blue-800">
        {describeMemberPosition(expense, currentUserId, payerName)}
      </p>

      <ul className="mt-2 flex flex-wrap gap-2">
        {expense.participants.map((participant) => (
          <li
            key={participant.userId}
            className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700"
          >
            {names.get(participant.userId) ?? 'A former member'} · {formatCents(participant.shareCents)}
          </li>
        ))}
      </ul>

      {canManage && (
        <div className="mt-3 flex gap-4">
          <button
            type="button"
            data-testid={`edit-expense-${expense.id}`}
            onClick={onEdit}
            className="text-sm font-semibold text-blue-700 transition hover:text-blue-900"
          >
            Edit
          </button>
          <button
            type="button"
            data-testid={`delete-expense-${expense.id}`}
            disabled={isPending}
            onClick={onDelete}
            className="text-sm font-semibold text-red-700 transition hover:text-red-900 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      )}
    </li>
  )
}

/**
 * @brief Expenses section of the trip workspace: logging form plus the list of expenses with every share.
 * @param props Component properties.
 */
export function Expenses({ tripId, members, expenses, events = [], currentUserId, isOrganizer }: ExpensesProps) {
  const [form, setForm] = useState<FormState>(() => emptyForm(members, currentUserId))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isMyExpensesOpen, setIsMyExpensesOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const names = new Map(members.map((member) => [member.user_id, member.display_name]))
  const eventNames = new Map(events.map((event) => [event.id, event.name]))
  const myHistory = getMemberExpenseHistory(expenses, currentUserId)

  const reset = () => {
    setForm(emptyForm(members, currentUserId))
    setEditingId(null)
    setError(null)
  }

  const handleSubmit = () => {
    setError(null)
    startTransition(async () => {
      const { pinId, ...rest } = form
      const payload = pinId ? { ...rest, pinId } : rest
      const result = await saveExpense(tripId, payload, editingId ?? undefined)
      if (result.error) {
        setError(result.error)
        return
      }
      reset()
    })
  }

  const handleEdit = (expense: Expense) => {
    setEditingId(expense.id)
    setForm(formFromExpense(expense))
    setError(null)
  }

  const handleDelete = (expense: Expense) => {
    if (!window.confirm(`Delete the expense "${expense.description}"?`)) return

    setError(null)
    startTransition(async () => {
      const result = await deleteExpense(tripId, expense.id)
      if (result.error) {
        setError(result.error)
        return
      }
      if (editingId === expense.id) reset()
    })
  }

  return (
    <section data-testid="expenses-section" className="mt-8 rounded-3xl bg-white p-7 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold text-gray-900">Expenses</h2>
      <p className="mt-1 text-sm text-gray-500">
        Choose who paid and who the expense is for, then split it equally, by custom amounts or by percentages.
      </p>

      <ExpenseForm
        members={members}
        events={events}
        form={form}
        isEditing={editingId !== null}
        isPending={isPending}
        error={error}
        onChange={setForm}
        onSubmit={handleSubmit}
        onCancel={reset}
      />

      {expenses.length === 0 ? (
        <p data-testid="expenses-empty" className="mt-6 text-sm text-gray-500">
          No expenses yet. Add the first one above.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-gray-100">
          {expenses.map((expense) => (
            <ExpenseItem
              key={expense.id}
              expense={expense}
              names={names}
              eventNames={eventNames}
              currentUserId={currentUserId}
              canManage={canManageExpense(expense, currentUserId, isOrganizer)}
              isPending={isPending}
              onEdit={() => handleEdit(expense)}
              onDelete={() => handleDelete(expense)}
            />
          ))}
        </ul>
      )}

      <div data-testid="my-expenses-subsection" className="mt-6 border-t border-gray-100 pt-5">
        <button
          type="button"
          data-testid="my-expenses-toggle"
          aria-expanded={isMyExpensesOpen}
          onClick={() => setIsMyExpensesOpen((open) => !open)}
          className="flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-gray-50 px-5 py-3.5 text-left transition hover:border-gray-300 hover:bg-gray-100"
        >
          <span className="text-base font-semibold text-gray-900">My expenses</span>
          {isMyExpensesOpen ? (
            <ChevronUp className="h-5 w-5 text-gray-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-gray-500" aria-hidden="true" />
          )}
        </button>

        {isMyExpensesOpen && (
          <div data-testid="my-expenses-panel" className="mt-4 rounded-2xl border border-gray-100 bg-gray-50/60 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-4 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total I spent</p>
                <p data-testid="my-expenses-total-paid" className="mt-1 text-lg font-bold text-gray-900">
                  {formatCents(myHistory.totalPaidCents)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-4 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total of my shares</p>
                <p data-testid="my-expenses-total-shares" className="mt-1 text-lg font-bold text-blue-800">
                  {formatCents(myHistory.totalShareCents)}
                </p>
              </div>
            </div>

            {myHistory.items.length === 0 ? (
              <p data-testid="my-expenses-empty" className="mt-4 text-sm text-gray-500">
                You have not paid or taken part in any expenses yet.
              </p>
            ) : (
              <ul data-testid="my-expenses-list" className="mt-4 divide-y divide-gray-200">
                {myHistory.items.map(({ expense, myShareCents, paidByMe }) => {
                  const date = formatDate(expense.createdAt)
                  return (
                    <li
                      key={expense.id}
                      data-testid={`my-expense-${expense.id}`}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900">{expense.description}</p>
                        <p className="text-xs text-gray-500">
                          {date || 'No date'} · {paidByMe ? 'You paid' : `${names.get(expense.paidBy) ?? 'A former member'} paid`}
                        </p>
                      </div>
                      <div className="flex items-baseline gap-4 sm:text-right">
                        <div>
                          <p className="text-xs text-gray-500">Amount</p>
                          <p data-testid="my-expense-amount" className="text-sm font-semibold text-gray-900">
                            {formatCents(expense.amountCents)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">My share</p>
                          <p data-testid="my-expense-share" className="text-sm font-semibold text-blue-800">
                            {formatCents(myShareCents)}
                          </p>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
