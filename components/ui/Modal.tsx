'use client'

/**
 * @file components/ui/Modal.tsx
 * @brief Shared modal dialog shell: blurred backdrop, centered panel, Escape and backdrop closing.
 */

import React, { useEffect } from 'react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  ariaLabel: string
  testId?: string
  panelClassName?: string
  children: React.ReactNode
}

const DEFAULT_PANEL_CLASS =
  'relative w-full max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-6 text-white shadow-2xl'

/**
 * @brief Renders a modal dialog only when open, with a shared blurred backdrop and close behavior.
 * @param props Component properties.
 */
export function Modal({
  isOpen,
  onClose,
  ariaLabel,
  testId,
  panelClassName = DEFAULT_PANEL_CLASS,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      data-testid={testId ? `${testId}-backdrop` : undefined}
      className="fixed inset-0 z-[900] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-testid={testId}
        className={panelClassName}
      >
        {children}
      </div>
    </div>
  )
}
