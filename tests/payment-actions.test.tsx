/**
 * @file tests/payment-actions.test.tsx
 * @brief Unit tests for the buttons that mark a payment as paid and confirm or reject it (US-5.3).
 */

import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MarkPaidButton, PaymentResponseButtons } from '@/app/trips/[id]/payment-actions'
import * as actions from '@/app/trips/actions/settlements'

vi.mock('@/app/trips/actions/settlements', () => ({
  markPaymentAsPaid: vi.fn(),
  respondToPayment: vi.fn(),
}))

describe('MarkPaidButton', () => {
  beforeEach(() => {
    vi.mocked(actions.markPaymentAsPaid).mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('marks the payment to the receiver as paid', async () => {
    render(<MarkPaidButton tripId="trip-1" toUserId="ana" toName="Ana" cents={1000} />)

    fireEvent.click(screen.getByRole('button', { name: 'Mark payment to Ana as paid' }))

    await waitFor(() => expect(actions.markPaymentAsPaid).toHaveBeenCalledWith('trip-1', 'ana', 1000))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows why the payment could not be marked', async () => {
    vi.mocked(actions.markPaymentAsPaid).mockResolvedValue({
      error: 'This payment is larger than the debt it would settle.',
    })
    render(<MarkPaidButton tripId="trip-1" toUserId="ana" toName="Ana" cents={1000} />)

    fireEvent.click(screen.getByRole('button', { name: 'Mark payment to Ana as paid' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This payment is larger than the debt it would settle.'
    )
  })
})

describe('PaymentResponseButtons', () => {
  beforeEach(() => {
    vi.mocked(actions.respondToPayment).mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('confirms the payment', async () => {
    render(<PaymentResponseButtons tripId="trip-1" paymentId="payment-1" />)

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(actions.respondToPayment).toHaveBeenCalledWith('trip-1', 'payment-1', true))
  })

  it('rejects the payment', async () => {
    render(<PaymentResponseButtons tripId="trip-1" paymentId="payment-1" />)

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))

    await waitFor(() => expect(actions.respondToPayment).toHaveBeenCalledWith('trip-1', 'payment-1', false))
  })

  it('shows why the payment could not be answered', async () => {
    vi.mocked(actions.respondToPayment).mockResolvedValue({
      error: 'This payment is not waiting for confirmation.',
    })
    render(<PaymentResponseButtons tripId="trip-1" paymentId="payment-1" />)

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    expect((await screen.findByRole('alert')).textContent).toBe('This payment is not waiting for confirmation.')
  })
})
