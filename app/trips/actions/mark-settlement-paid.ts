'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

export type MarkSettlementPaidResult = {
  success?: boolean
  error?: string
}

const RAISED_EXCEPTION = 'P0001'

export async function markSettlementPaid(
  tripId: string,
  recipientId: string,
  amountCents: number
): Promise<MarkSettlementPaidResult> {
  if (!tripId || !recipientId) {
    return { error: 'Trip ID and recipient are required.' }
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { error: 'Payment amount must be a positive number of cents.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  const { error } = await supabase.rpc('mark_trip_settlement_paid', {
    p_trip_id: tripId,
    p_to_user_id: recipientId,
    p_amount_cents: amountCents,
  })

  if (error) {
    console.error('Error marking settlement as paid:', error)
    return {
      error: error.code === RAISED_EXCEPTION ? error.message : 'Failed to mark the payment as paid.',
    }
  }

  revalidatePath(`/trips/${tripId}`)
  return { success: true }
}
