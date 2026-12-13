'use client'

/**
 * @file app/trips/[id]/payment-actions.tsx
 * @brief Buttons to mark a settlement payment as paid and to confirm or reject it (US-5.3).
 */

import { useState, useTransition } from 'react'
import { markPaymentAsPaid, respondToPayment, type SettlementPaymentResult } from '@/app/trips/actions/settlements'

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

interface MarkPaidButtonProps {
  tripId: string
  toUserId: string
  toName: string
  cents: number
}

/**
 * @brief Lets the debtor say they paid. The payment then waits for the receiver to confirm it.
 * @param props Component properties.
 */
export function MarkPaidButton({ tripId, toUserId, toName, cents }: MarkPaidButtonProps) {
  const { error, isPending, run } = usePaymentAction()

  return (
    <div className="text-right">
      <button
        type="button"
        disabled={isPending}
        aria-label={`Mark payment to ${toName} as paid`}
        onClick={() => run(() => markPaymentAsPaid(tripId, toUserId, cents))}
        className={`${buttonClass} bg-blue-700 text-white hover:bg-blue-800`}
      >
        {isPending ? 'Saving...' : 'Mark as paid'}
      </button>
      <ActionError message={error} />
    </div>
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
