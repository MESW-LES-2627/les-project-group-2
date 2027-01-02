/**
 * @file tests/modal.test.tsx
 * @brief Unit tests for the shared Modal dialog abstraction.
 */

import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/Modal'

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

  it('renders shared header, content, and footer sections', () => {
    const onClose = vi.fn()
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Sectioned modal" testId="sectioned-modal">
        <ModalHeader
          title="Sectioned modal"
          description="Shared modal structure"
          icon={<span aria-hidden="true">Icon</span>}
          badge={<span>Badge</span>}
          actions={<button type="button">Action</button>}
          onClose={onClose}
          closeLabel="Dismiss sectioned modal"
          closeTestId="close-sectioned-modal"
        />
        <ModalContent>
          <p>Modal body</p>
        </ModalContent>
        <ModalFooter>
          <button type="button">Confirm</button>
        </ModalFooter>
      </Modal>
    )

    expect(screen.getByRole('heading', { name: 'Sectioned modal' })).toBeTruthy()
    expect(screen.getByText('Shared modal structure')).toBeTruthy()
    expect(screen.getByText('Badge')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Action' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Dismiss sectioned modal' }).getAttribute('data-testid')
    ).toBe('close-sectioned-modal')
    expect(screen.getByText('Modal body').parentElement?.className).toContain('modal-content')
    expect(screen.getByText('Modal body').parentElement?.className).toContain('trips-panel-scroll')
    expect(screen.getByRole('button', { name: 'Confirm' }).parentElement?.className).toContain(
      'modal-footer'
    )

    fireEvent.click(screen.getByTestId('close-sectioned-modal'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('allows omitting the footer when there is no footer-specific content', () => {
    const onClose = vi.fn()
    const { container } = render(
      <Modal isOpen onClose={onClose} ariaLabel="Footerless modal" testId="footerless-modal">
        <ModalHeader title="Footerless modal" onClose={onClose} closeLabel="Close footerless modal" />
        <ModalContent>
          <p>Only header and content</p>
        </ModalContent>
      </Modal>
    )

    expect(screen.getByText('Only header and content')).toBeTruthy()
    expect(container.querySelector('.modal-footer')).toBeNull()
  })

  it('plays enter and exit animations while preserving closing content until unmount', async () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <Modal isOpen onClose={onClose} ariaLabel="Animated modal" testId="animated-modal">
        <p>Initial content</p>
      </Modal>
    )

    const backdrop = screen.getByTestId('animated-modal-backdrop')
    const panel = screen.getByTestId('animated-modal')
    expect(backdrop.getAttribute('data-state')).toBe('open')
    expect(backdrop.className).toContain('modal-backdrop-enter')
    expect(panel.className).toContain('modal-panel-enter')

    rerender(
      <Modal isOpen={false} onClose={onClose} ariaLabel="Animated modal" testId="animated-modal">
        <p>Replacement content</p>
      </Modal>
    )

    const closingBackdrop = screen.getByTestId('animated-modal-backdrop')
    const closingPanel = screen.getByTestId('animated-modal')
    expect(closingBackdrop.getAttribute('data-state')).toBe('closing')
    expect(closingBackdrop.getAttribute('aria-hidden')).toBe('true')
    expect(closingBackdrop.className).toContain('modal-backdrop-exit')
    expect(closingPanel.className).toContain('modal-panel-exit')
    expect(screen.getByText('Initial content')).toBeTruthy()
    expect(screen.queryByText('Replacement content')).toBeNull()

    await waitFor(() => {
      expect(screen.queryByTestId('animated-modal')).toBeNull()
    })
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
