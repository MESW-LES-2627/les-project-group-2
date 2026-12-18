'use client'

/**
 * @file app/trips/[id]/payment-actions.tsx
 * @brief Form to say who you paid, and buttons to confirm or reject a payment (US-5.3).
 */

import { useState, useTransition } from 'react'
import { markPaymentAsPaid, respondToPayment, type SettlementPaymentResult } from '@/app/trips/actions/settlements'
import { formatCents, parseAmountToCents } from '@/utils/expenses'

const buttonClass =
  'rounded-full px-4 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60'

/**
 * @brief Runs a payment action in a transition and keeps its error to show under the buttons.
 * @return The error to show, whether the action is running, and a function that runs an action.
 */
function usePaymentAction() {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const run = (action: () => Promise<SettlementPaymentResult>) => {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.error) setError(result.error)
    })
  }

  return { error, isPending, run }
}

/**
 * @brief Shows why a payment action failed.
 */
function ActionError({ message }: { message: string | null }) {
  if (!message) return null

  return (
    <p role="alert" className="mt-1 text-xs text-red-700">
      {message}
    </p>
  )
}

/** A member the current user can pay, and the most they can pay them (what both sides have open). */
export interface PayableMember {
  userId: string
  name: string
  maxCents: number
}

interface PaymentFormProps {
  tripId: string
  options: PayableMember[]
}

const fieldClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 [color-scheme:light] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

/**
 * @brief Lets a member who owes money say who they paid and how much. The payment then waits for the
 * receiver to confirm it. The amount starts as the most they can pay that person.
 * @param props Component properties.
 */
export function PaymentForm({ tripId, options }: PaymentFormProps) {
  const [toUserId, setToUserId] = useState('')
  const [amount, setAmount] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const { error, isPending, run } = usePaymentAction()

  const selected = options.find((option) => option.userId === toUserId) ?? options[0]
  const shownAmount = amount ?? (selected.maxCents / 100).toFixed(2)

  const submit = () => {
    const cents = parseAmountToCents(shownAmount)
    if (cents === null || cents < 1) {
      setLocalError('Enter an amount greater than zero, with at most two decimals.')
      return
    }
    if (cents > selected.maxCents) {
      setLocalError(`You can pay ${selected.name} at most ${formatCents(selected.maxCents)}.`)
      return
    }

    setLocalError(null)
    run(async () => {
      const result = await markPaymentAsPaid(tripId, selected.userId, cents)
      if (result.success) setAmount(null)
      return result
    })
  }

  return (
    <form
      data-testid="payment-form"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="mt-4 grid gap-3 rounded-2xl bg-gray-50 p-4 sm:grid-cols-[1fr_9rem_auto] sm:items-end"
    >
      <div>
        <label htmlFor="payment-receiver" className="mb-1 block text-xs font-medium text-gray-600">
          Who did you pay?
        </label>
        <select
          id="payment-receiver"
          value={selected.userId}
          onChange={(e) => {
            setToUserId(e.target.value)
            setAmount(null)
            setLocalError(null)
          }}
          className={fieldClass}
        >
          {options.map((option) => (
            <option key={option.userId} value={option.userId}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="payment-amount" className="mb-1 block text-xs font-medium text-gray-600">
          Payment amount (€)
        </label>
        <input
          id="payment-amount"
          inputMode="decimal"
          value={shownAmount}
          onChange={(e) => setAmount(e.target.value)}
          className={fieldClass}
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className={`${buttonClass} bg-blue-700 py-2.5 text-white hover:bg-blue-800`}
      >
        {isPending ? 'Saving...' : 'Mark as paid'}
      </button>
      <div className="sm:col-span-3">
        <ActionError message={localError ?? error} />
      </div>
    </form>
  )
}

interface PaymentResponseButtonsProps {
  tripId: string
  paymentId: string
}

/**
 * @brief Lets the receiver confirm a pending payment or reject it.
 * @param props Component properties.
 */
export function PaymentResponseButtons({ tripId, paymentId }: PaymentResponseButtonsProps) {
  const { error, isPending, run } = usePaymentAction()

  return (
    <div className="text-right">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(() => respondToPayment(tripId, paymentId, true))}
          className={`${buttonClass} bg-green-700 text-white hover:bg-green-800`}
        >
          Confirm
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(() => respondToPayment(tripId, paymentId, false))}
          className={`${buttonClass} border border-gray-200 text-gray-700 hover:border-red-200 hover:text-red-700`}
        >
          Reject
        </button>
      </div>
      <ActionError message={error} />
    </div>
  )
}
