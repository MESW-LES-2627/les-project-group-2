'use client'

import { useState, useTransition } from 'react'
import { markSettlementPaid } from '@/app/trips/actions/mark-settlement-paid'

interface MarkSettlementPaidButtonProps {
  tripId: string
  recipientId: string
  amountCents: number
}

export function MarkSettlementPaidButton({
  tripId,
  recipientId,
  amountCents,
}: MarkSettlementPaidButtonProps) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleClick = () => {
    setError(null)
    startTransition(async () => {
      try {
        const result = await markSettlementPaid(tripId, recipientId, amountCents)
        if (result.error) setError(result.error)
      } catch (actionError) {
        console.error('Unexpected error marking settlement as paid:', actionError)
        setError('Failed to mark the payment as paid.')
      }
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={isPending}
        onClick={handleClick}
        className="rounded-full border border-green-200 bg-white px-3 py-1.5 text-xs font-semibold text-green-800 transition hover:bg-green-50 disabled:opacity-50"
      >
        {isPending ? 'Saving…' : 'Mark paid'}
      </button>
      {error && (
        <p role="alert" className="max-w-48 text-right text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
