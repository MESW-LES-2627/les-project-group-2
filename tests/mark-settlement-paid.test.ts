import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markSettlementPaid } from '@/app/trips/actions/mark-settlement-paid'
import * as cache from 'next/cache'
import * as supabaseServer from '@/utils/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}))

describe('markSettlementPaid', () => {
  let getUser: ReturnType<typeof vi.fn>
  let rpc: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    getUser = vi.fn().mockResolvedValue({ data: { user: { id: 'debtor-1' } }, error: null })
    rpc = vi.fn().mockResolvedValue({ data: 'payment-1', error: null })
    vi.mocked(supabaseServer.createClient).mockResolvedValue({
      auth: { getUser },
      rpc,
    } as unknown as SupabaseClient)
  })

  it('validates payment identifiers and amount before connecting to Supabase', async () => {
    await expect(markSettlementPaid('', 'creditor-1', 1000)).resolves.toEqual({
      error: 'Trip ID and recipient are required.',
    })
    await expect(markSettlementPaid('trip-1', 'creditor-1', 0)).resolves.toEqual({
      error: 'Payment amount must be a positive number of cents.',
    })
    expect(supabaseServer.createClient).not.toHaveBeenCalled()
  })

  it('requires an authenticated member', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    await expect(markSettlementPaid('trip-1', 'creditor-1', 1000)).resolves.toEqual({
      error: 'Authentication required.',
    })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('records the caller payment through the validated database function', async () => {
    await expect(markSettlementPaid('trip-1', 'creditor-1', 1000)).resolves.toEqual({
      success: true,
    })

    expect(rpc).toHaveBeenCalledWith('mark_trip_settlement_paid', {
      p_trip_id: 'trip-1',
      p_to_user_id: 'creditor-1',
      p_amount_cents: 1000,
    })
    expect(cache.revalidatePath).toHaveBeenCalledWith('/trips/trip-1')
  })

  it('surfaces payment validation errors from the database', async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'The payment exceeds the outstanding amount.' },
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(markSettlementPaid('trip-1', 'creditor-1', 1000)).resolves.toEqual({
      error: 'The payment exceeds the outstanding amount.',
    })
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })
})
