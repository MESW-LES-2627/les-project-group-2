'use client'

/**
 * @file components/ui/Modal.tsx
 * @brief Shared modal dialog shell with consistent header, content, footer, backdrop, and animations.
 */

import React, { useEffect, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const MODAL_ANIMATION_MS = 180

type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-6xl',
}

const MODAL_PANEL_CLASS =
  'modal-panel relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 text-white shadow-2xl backdrop-blur-md'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  ariaLabel: string
  testId?: string
  size?: ModalSize
  panelClassName?: string
  children: ReactNode
}

interface ModalHeaderProps {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  iconBordered?: boolean
  badge?: ReactNode
  actions?: ReactNode
  onClose: () => void
  closeLabel?: string
  closeTestId?: string
}

interface ModalSectionProps {
  children: ReactNode
  className?: string
}

type ModalPhase = 'open' | 'closing' | 'closed'

interface ModalState {
  phase: ModalPhase
  snapshot: ReactNode
}

function getInitialModalState(isOpen: boolean, children: ReactNode): ModalState {
  return {
    phase: isOpen ? 'open' : 'closed',
    snapshot: children,
  }
}

function resolveModalState(
  current: ModalState,
  isOpen: boolean,
  children: ReactNode
): ModalState | null {
  if (isOpen) {
    if (current.phase !== 'open') {
      return { phase: 'open', snapshot: children }
    }
    return current.snapshot === children ? null : { phase: 'open', snapshot: children }
  }

  return current.phase === 'open' ? { ...current, phase: 'closing' } : null
}

/**
 * @brief Consistent modal header with icon, title, description, optional actions, and close button.
 */
export function ModalHeader({
  title,
  description,
  icon,
  iconBordered = true,
  badge,
  actions,
  onClose,
  closeLabel = 'Close modal',
  closeTestId,
}: ModalHeaderProps) {
  return (
    <div className="modal-header flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              iconBordered ? 'border border-white/10 bg-white/[0.03] text-slate-300' : ''
            }`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="truncate text-base font-bold tracking-tight text-white">{title}</h2>
            {badge}
          </div>
          {description && (
            <p className="mt-0.5 text-xs text-slate-400">{description}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <button
          type="button"
          data-testid={closeTestId}
          onClick={onClose}
          className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          aria-label={closeLabel}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

/**
 * @brief Scrollable modal body using the same subtle scrollbar as the trips panel.
 */
export function ModalContent({ children, className }: ModalSectionProps) {
  return (
    <div
      className={`modal-content trips-panel-scroll min-h-0 flex-1 ${
        className ?? 'overflow-y-auto px-5 py-4'
      }`}
    >
      {children}
    </div>
  )
}

/**
 * @brief Optional modal footer for useful summary information or actions not duplicated in the header.
 */
export function ModalFooter({ children, className }: ModalSectionProps) {
  return (
    <div
      className={`modal-footer flex shrink-0 items-center justify-end gap-2 border-t border-white/10 px-5 py-4 ${
        className ?? ''
      }`}
    >
      {children}
    </div>
  )
}

interface ModalOverlayProps {
  isClosing: boolean
  ariaLabel: string
  testId?: string
  panelClassName?: string
  onClose: () => void
  children: ReactNode
}

function ModalOverlay({
  isClosing,
  ariaLabel,
  testId,
  panelClassName,
  onClose,
  children,
}: ModalOverlayProps) {
  const backdropAnimation = isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
  const panelAnimation = isClosing ? 'modal-panel-exit' : 'modal-panel-enter'

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isClosing && event.target === event.currentTarget) {
      onClose()
    }
  }

  return (
    <div
      data-testid={testId ? `${testId}-backdrop` : undefined}
      data-state={isClosing ? 'closing' : 'open'}
      aria-hidden={isClosing ? true : undefined}
      className={`fixed inset-0 z-[900] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm sm:p-6 ${backdropAnimation} ${
        isClosing ? 'pointer-events-none' : ''
      }`}
      onClick={handleBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-testid={testId}
        className={`${MODAL_PANEL_CLASS} ${panelClassName ?? ''} ${panelAnimation}`}
      >
        {children}
      </div>
    </div>
  )
}

/**
 * @brief Renders a modal dialog with a blurred backdrop, shared layout, and ease-in-out open/close animations.
 * @param props Component properties.
 */
export function Modal({
  isOpen,
  onClose,
  ariaLabel,
  testId,
  size = 'sm',
  panelClassName,
  children,
}: ModalProps) {
  const [state, setState] = useState<ModalState>(() => getInitialModalState(isOpen, children))
  const nextState = resolveModalState(state, isOpen, children)
  if (nextState) {
    setState(nextState)
  }
  const current = nextState ?? state

  useEffect(() => {
    if (current.phase !== 'closing') return

    const timeoutId = window.setTimeout(() => {
      setState((previous) => ({ ...previous, phase: 'closed' }))
    }, MODAL_ANIMATION_MS)
    return () => window.clearTimeout(timeoutId)
  }, [current.phase])

  useEffect(() => {
    if (current.phase !== 'open') return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [current.phase, onClose])

  if (current.phase === 'closed') return null

  const isClosing = current.phase === 'closing'
  const sizeClass = SIZE_CLASSES[size]

  return (
    <ModalOverlay
      isClosing={isClosing}
      ariaLabel={ariaLabel}
      testId={testId}
      panelClassName={`${sizeClass} ${panelClassName ?? ''}`}
      onClose={onClose}
    >
      {isClosing ? current.snapshot : children}
    </ModalOverlay>
  )
}
