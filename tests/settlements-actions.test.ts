/**
 * @file tests/settlements-actions.test.ts
 * @brief Unit tests for the markPaymentAsPaid and respondToPayment server actions (US-5.3).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markPaymentAsPaid, respondToPayment } from '@/app/trips/actions/settlements'
import * as cache from 'next/cache'
import * as supabaseServer from '@/utils/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}))

describe('settlement payment server actions', () => {
  let getUser: ReturnType<typeof vi.fn>
  let rpc: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    getUser = vi.fn().mockResolvedValue({ data: { user: { id: 'bruno' } }, error: null })
    rpc = vi.fn().mockResolvedValue({ data: 'payment-1', error: null })

    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: { getUser },
      rpc,
    } as unknown as SupabaseClient)
  })

  describe('markPaymentAsPaid', () => {
    it('requires a trip and a receiver', async () => {
      await expect(markPaymentAsPaid('', 'ana', 1000)).resolves.toEqual({
        error: 'Trip ID and receiver are required.',
      })
      await expect(markPaymentAsPaid('trip-1', '', 1000)).resolves.toEqual({
        error: 'Trip ID and receiver are required.',
      })
    })

    it('requires an amount in whole cents greater than zero', async () => {
      for (const amount of [0, -5, 10.5, Number.NaN]) {
        await expect(markPaymentAsPaid('trip-1', 'ana', amount)).resolves.toEqual({
          error: 'The amount must be greater than zero.',
        })
      }
      expect(rpc).not.toHaveBeenCalled()
    })

    it('rejects unauthenticated callers', async () => {
      getUser.mockResolvedValue({ data: { user: null }, error: null })

      await expect(markPaymentAsPaid('trip-1', 'ana', 1000)).resolves.toEqual({
        error: 'Authentication required.',
      })
      expect(rpc).not.toHaveBeenCalled()
    })

    it('marks the payment and refreshes the trip page', async () => {
      await expect(markPaymentAsPaid('trip-1', 'ana', 1000)).resolves.toEqual({ success: true })

      expect(rpc).toHaveBeenCalledWith('mark_settlement_paid', {
        p_trip_id: 'trip-1',
        p_to_user: 'ana',
        p_amount_cents: 1000,
      })
      expect(cache.revalidatePath).toHaveBeenCalledWith('/trips/trip-1')
    })

    it('shows the message of a broken rule and hides any other failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      rpc.mockResolvedValueOnce({
        data: null,
        error: { code: 'P0001', message: 'This payment is larger than the debt it would settle.' },
      })
      await expect(markPaymentAsPaid('trip-1', 'ana', 1000)).resolves.toEqual({
        error: 'This payment is larger than the debt it would settle.',
      })

      rpc.mockResolvedValueOnce({ data: null, error: { code: '08006', message: 'connection lost' } })
      await expect(markPaymentAsPaid('trip-1', 'ana', 1000)).resolves.toEqual({
        error: 'Failed to mark the payment as paid.',
      })
      expect(cache.revalidatePath).not.toHaveBeenCalled()
    })
  })

  describe('respondToPayment', () => {
    it('requires a trip and a payment', async () => {
      await expect(respondToPayment('', 'payment-1', true)).resolves.toEqual({
        error: 'Trip ID and payment ID are required.',
      })
      await expect(respondToPayment('trip-1', '', true)).resolves.toEqual({
        error: 'Trip ID and payment ID are required.',
      })
    })

    it('rejects unauthenticated callers', async () => {
      getUser.mockResolvedValue({ data: { user: null }, error: null })

      await expect(respondToPayment('trip-1', 'payment-1', true)).resolves.toEqual({
        error: 'Authentication required.',
      })
    })

    it('confirms or rejects the payment and refreshes the trip page', async () => {
      await expect(respondToPayment('trip-1', 'payment-1', true)).resolves.toEqual({ success: true })
      expect(rpc).toHaveBeenLastCalledWith('respond_to_settlement_payment', {
        p_payment_id: 'payment-1',
        p_confirm: true,
      })

      await expect(respondToPayment('trip-1', 'payment-1', false)).resolves.toEqual({ success: true })
      expect(rpc).toHaveBeenLastCalledWith('respond_to_settlement_payment', {
        p_payment_id: 'payment-1',
        p_confirm: false,
      })
      expect(cache.revalidatePath).toHaveBeenCalledTimes(2)
    })

    it('shows the message of a broken rule and a generic one for any other failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      rpc.mockResolvedValueOnce({
        data: null,
        error: { code: 'P0001', message: 'Only the receiver can confirm or reject this payment.' },
      })
      await expect(respondToPayment('trip-1', 'payment-1', true)).resolves.toEqual({
        error: 'Only the receiver can confirm or reject this payment.',
      })

      rpc.mockResolvedValueOnce({ data: null, error: { code: '08006', message: 'connection lost' } })
      await expect(respondToPayment('trip-1', 'payment-1', true)).resolves.toEqual({
        error: 'Failed to confirm the payment.',
      })

      rpc.mockResolvedValueOnce({ data: null, error: { code: '08006', message: 'connection lost' } })
      await expect(respondToPayment('trip-1', 'payment-1', false)).resolves.toEqual({
        error: 'Failed to reject the payment.',
      })
    })
  })
})
