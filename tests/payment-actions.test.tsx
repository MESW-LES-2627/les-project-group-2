/**
 * @file tests/payment-actions.test.tsx
 * @brief Unit tests for the buttons that mark a payment as paid and confirm or reject it (US-5.3).
 */

import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PaymentForm, PaymentResponseButtons } from '@/app/trips/[id]/payment-actions'
import * as actions from '@/app/trips/actions/settlements'

vi.mock('@/app/trips/actions/settlements', () => ({
  markPaymentAsPaid: vi.fn(),
  respondToPayment: vi.fn(),
}))

describe('PaymentForm', () => {
  const options = [
    { userId: 'ana', name: 'Ana', maxCents: 1500 },
    { userId: 'carla', name: 'Carla', maxCents: 700 },
  ]
  const receiver = () => screen.getByLabelText('Who did you pay?') as HTMLSelectElement
  const amount = () => screen.getByLabelText('Payment amount (€)') as HTMLInputElement
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Mark as paid' }))

  beforeEach(() => {
    vi.mocked(actions.markPaymentAsPaid).mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('starts with the first member and the most that can be paid to them', () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    expect(receiver().value).toBe('ana')
    expect(amount().value).toBe('15.00')
  })

  it('marks the payment to the chosen member as paid', async () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(receiver(), { target: { value: 'carla' } })
    expect(amount().value).toBe('7.00')
    submit()

    await waitFor(() => expect(actions.markPaymentAsPaid).toHaveBeenCalledWith('trip-1', 'carla', 700))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lets the member pay less than the most they can pay', async () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(amount(), { target: { value: '4,50' } })
    submit()

    await waitFor(() => expect(actions.markPaymentAsPaid).toHaveBeenCalledWith('trip-1', 'ana', 450))
  })

  it('goes back to the most that can be paid after a payment', async () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(amount(), { target: { value: '4' } })
    submit()

    await waitFor(() => expect(amount().value).toBe('15.00'))
  })

  it('does not accept an amount larger than what is owed to that member', () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(receiver(), { target: { value: 'carla' } })
    fireEvent.change(amount(), { target: { value: '7.01' } })
    submit()

    expect(screen.getByRole('alert').textContent).toBe('You can pay Carla at most €7.00.')
    expect(actions.markPaymentAsPaid).not.toHaveBeenCalled()
  })

  it('does not accept an empty, zero or malformed amount', () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    for (const value of ['', '0', 'ten', '1.999']) {
      fireEvent.change(amount(), { target: { value } })
      submit()
      expect(screen.getByRole('alert').textContent).toBe(
        'Enter an amount greater than zero, with at most two decimals.'
      )
    }
    expect(actions.markPaymentAsPaid).not.toHaveBeenCalled()
  })

  it('clears the amount error when another member is chosen', () => {
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(amount(), { target: { value: '0' } })
    submit()
    fireEvent.change(receiver(), { target: { value: 'carla' } })

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows why the payment could not be marked and keeps the amount', async () => {
    vi.mocked(actions.markPaymentAsPaid).mockResolvedValue({
      error: 'This payment is already waiting for confirmation.',
    })
    render(<PaymentForm tripId="trip-1" options={options} />)

    fireEvent.change(amount(), { target: { value: '4' } })
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This payment is already waiting for confirmation.'
    )
    expect(amount().value).toBe('4')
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
