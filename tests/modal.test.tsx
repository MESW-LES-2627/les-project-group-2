/**
 * @file tests/modal.test.tsx
 * @brief Unit tests for the shared Modal dialog abstraction.
 */

import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Modal } from '@/components/ui/Modal'

describe('Modal', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders nothing when closed', () => {
    const { container } = render(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Test modal">
        <p>Modal content</p>
      </Modal>
    )

    expect(container.firstChild).toBeNull()
  })

  it('renders a labeled dialog on a blurred, centered backdrop', () => {
    render(
      <Modal
        isOpen
        onClose={vi.fn()}
        ariaLabel="Test modal"
        testId="test-modal"
        panelClassName="custom-panel"
      >
        <p>Modal content</p>
      </Modal>
    )

    const dialog = screen.getByRole('dialog', { name: 'Test modal' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('data-testid')).toBe('test-modal')
    expect(dialog.className).toContain('custom-panel')
    expect(screen.getByTestId('test-modal-backdrop').className).toContain('backdrop-blur-sm')
    expect(screen.getByTestId('test-modal-backdrop').className).toContain('fixed inset-0')
    expect(screen.getByText('Modal content')).toBeTruthy()
  })

  it('closes when the backdrop is clicked but not when the dialog is clicked', () => {
    const onClose = vi.fn()
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Test modal" testId="test-modal">
        <button type="button">Inside</button>
      </Modal>
    )

    fireEvent.click(screen.getByRole('dialog', { name: 'Test modal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Inside' }))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('test-modal-backdrop'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape while open and cleans up the listener when closed', () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <Modal isOpen onClose={onClose} ariaLabel="Test modal">
        <p>Modal content</p>
      </Modal>
    )

    fireEvent.keyDown(document, { key: 'Enter' })
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    rerender(
      <Modal isOpen={false} onClose={onClose} ariaLabel="Test modal">
        <p>Modal content</p>
      </Modal>
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
