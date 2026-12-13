'use server'

/**
 * @file app/trips/actions/settlements.ts
 * @brief Server actions for marking a settlement payment as paid and for confirming or rejecting it (US-5.3).
 */

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

export type SettlementPaymentResult = {
  success?: boolean
  error?: string
}

/** Postgres code raised by the `raise exception` statements of the payment functions. */
const RAISED_EXCEPTION = 'P0001'

/**
 * @brief Checks that the caller is authenticated.
 * @return The Supabase client on success, or an error message.
 */
async function authenticate() {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Authentication required.' }
  }

  return { supabase }
}

/**
 * @brief The message to show for a failed database call: the message of the rule that was broken,
 * or a generic one for any other failure.
 */
function describeFailure(error: { code?: string; message: string }, fallback: string): string {
  return error.code === RAISED_EXCEPTION ? error.message : fallback
}

/**
 * @brief Marks a payment to another member as paid. The payment waits for the receiver to confirm it.
 * @param tripId The unique identifier of the trip.
 * @param toUserId The member who received the payment.
 * @param amountCents The amount paid, in cents.
 * @return SettlementPaymentResult with success flag or an error message.
 */
export async function markPaymentAsPaid(
  tripId: string,
  toUserId: string,
  amountCents: number
): Promise<SettlementPaymentResult> {
  if (!tripId || !toUserId) {
    return { error: 'Trip ID and receiver are required.' }
  }

  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return { error: 'The amount must be greater than zero.' }
  }

  const auth = await authenticate()
  if ('error' in auth) {
    return { error: auth.error }
  }

  const { error } = await auth.supabase.rpc('mark_settlement_paid', {
    p_trip_id: tripId,
    p_to_user: toUserId,
    p_amount_cents: amountCents,
  })

  if (error) {
    console.error('Error marking the payment as paid:', error)
    return { error: describeFailure(error, 'Failed to mark the payment as paid.') }
  }

  revalidatePath(`/trips/${tripId}`)
  return { success: true }
}

/**
 * @brief Confirms or rejects a payment made to the caller. A confirmed payment updates the balances,
 * a rejected one goes back to unpaid.
 * @param tripId The unique identifier of the trip.
 * @param paymentId The pending payment to answer.
 * @param confirm True to confirm the payment, false to reject it.
 * @return SettlementPaymentResult with success flag or an error message.
 */
export async function respondToPayment(
  tripId: string,
  paymentId: string,
  confirm: boolean
): Promise<SettlementPaymentResult> {
  if (!tripId || !paymentId) {
    return { error: 'Trip ID and payment ID are required.' }
  }

  const auth = await authenticate()
  if ('error' in auth) {
    return { error: auth.error }
  }

  const { error } = await auth.supabase.rpc('respond_to_settlement_payment', {
    p_payment_id: paymentId,
    p_confirm: confirm,
  })

  if (error) {
    console.error('Error answering the payment:', error)
    return {
      error: describeFailure(error, confirm ? 'Failed to confirm the payment.' : 'Failed to reject the payment.'),
    }
  }

  revalidatePath(`/trips/${tripId}`)
  return { success: true }
}
