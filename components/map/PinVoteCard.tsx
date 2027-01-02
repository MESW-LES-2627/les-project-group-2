'use client'

/**
 * @file components/map/PinVoteCard.tsx
 * @brief Modal for viewing spot details, casting votes, editing/deleting pins, and confirming to the itinerary.
 */

import React, { useState } from 'react'
import {
  Pin,
  getCategoryLabel,
  getCategoryColor,
  getCategoryIcon,
  getPinVoteCount,
  getPinVoters,
  hasUserVoted,
} from '@/types/map'
import { toggleVoteOnPin } from '@/services/pin-votes'
import { canEditPin, canDeletePin } from '@/services/pin-management'
import { Check, CheckCircle2, Edit2, RotateCcw, ThumbsUp, Trash2 } from 'lucide-react'
import { Modal, ModalContent, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { PinComments } from './PinComments'
import { formatCents, getEventExpensesTotalCents, type Expense } from '@/utils/expenses'

interface PinVoteCardProps {
  pin: Pin | null
  currentUserEmail?: string
  currentUserId?: string
  isOrganizer?: boolean
  expenses?: Expense[]
  onVoteChange?: (updatedPin: Pin) => void
  onConfirmToggle?: (updatedPin: Pin) => void
  onEdit?: (pin: Pin) => void
  onDelete?: (pinId: string) => void
  onAddComment?: (pinId: string, body: string) => Promise<{ error?: string }>
  onDeleteComment?: (pinId: string, commentId: string) => Promise<{ error?: string }>
  onClose?: () => void
}

type PinVoteCardBodyProps = Omit<PinVoteCardProps, 'pin'> & { pin: Pin }

function PinVoteSection({
  voteCount,
  voters,
  isConfirmed,
  userHasVoted,
  onToggleVote,
}: {
  voteCount: number
  voters: string[]
  isConfirmed: boolean
  userHasVoted: boolean
  onToggleVote: () => void
}) {
  const voteLabel = voteCount === 1 ? 'vote' : 'votes'
  const votersText = voters.length > 0 ? `Voted by: ${voters.join(', ')}` : 'No votes yet'
  const votersTitle = voters.length > 0 ? voters.join(', ') : 'No votes yet'

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <ThumbsUp className="h-3.5 w-3.5" />
            <span>Voting</span>
          </div>
          <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[11px] text-slate-400">
            <span
              data-testid="pin-vote-count"
              className="shrink-0 font-medium text-slate-300"
            >
              {voteCount} {voteLabel}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span
              data-testid="pin-voters"
              className="min-w-0 truncate"
              title={votersTitle}
            >
              {votersText}
            </span>
          </div>
        </div>

        {!isConfirmed && (
          <button
            type="button"
            data-testid="vote-pin-button"
            onClick={onToggleVote}
            aria-label={userHasVoted ? 'Remove vote' : 'Vote'}
            title={userHasVoted ? 'Remove vote' : 'Vote'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:text-white"
          >
            <ThumbsUp className={`h-4 w-4 ${userHasVoted ? 'fill-current' : ''}`} />
            <span className="sr-only">{userHasVoted ? 'Remove vote' : 'Vote'}</span>
          </button>
        )}
      </div>
    </div>
  )
}

function PinCommentsSection({
  pin,
  currentUserId,
  onAddComment,
  onDeleteComment,
}: {
  pin: Pin
  currentUserId?: string
  onAddComment?: PinVoteCardProps['onAddComment']
  onDeleteComment?: PinVoteCardProps['onDeleteComment']
}) {
  if (!onAddComment || !onDeleteComment) return null

  return (
    <PinComments
      key={pin.id}
      comments={pin.comments ?? []}
      currentUserId={currentUserId}
      onAdd={(body) => onAddComment(pin.id, body)}
      onDelete={(commentId) => onDeleteComment(pin.id, commentId)}
    />
  )
}

function PinVoteCardHeader({
  pin,
  isConfirmed,
  onClose,
}: {
  pin: Pin
  isConfirmed: boolean
  onClose?: () => void
}) {
  const categoryColor = getCategoryColor(pin.category)

  return (
    <ModalHeader
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span data-testid="pin-name" title={pin.name} className="truncate">
            {pin.name}
          </span>
          {isConfirmed && (
            <span
              data-testid="pin-confirmed-badge"
              role="img"
              aria-label="Confirmed"
              title="Confirmed"
              className="inline-flex shrink-0 text-emerald-400"
            >
              <CheckCircle2 className="h-4 w-4" />
            </span>
          )}
        </span>
      }
      description={getCategoryLabel(pin.category)}
      icon={
        <span
          aria-hidden="true"
          data-testid="pin-category-icon"
          className="flex h-6 w-6 items-center justify-center rounded-full text-sm"
          style={{ backgroundColor: categoryColor }}
        >
          {getCategoryIcon(pin.category)}
        </span>
      }
      iconBordered={false}
      onClose={onClose ?? (() => {})}
      closeLabel="Close pin card"
      closeTestId="close-pin-card"
    />
  )
}

function PinVoteCardFooter({
  canEdit,
  canDelete,
  isOrganizer,
  isConfirmed,
  onEdit,
  onDelete,
  onConfirm,
  onRevert,
}: {
  canEdit: boolean
  canDelete: boolean
  isOrganizer: boolean
  isConfirmed: boolean
  onEdit: () => void
  onDelete: () => void
  onConfirm: () => void
  onRevert: () => void
}) {
  const hasActions = canEdit || canDelete || isOrganizer
  if (!hasActions) return null

  return (
    <ModalFooter className="flex-wrap">
      {isOrganizer && (
        <div className="mr-auto flex items-center gap-2">
          {!isConfirmed ? (
            <button
              type="button"
              data-testid="confirm-pin-button"
              onClick={onConfirm}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/30 text-emerald-400 transition-colors hover:bg-emerald-400/10 hover:text-emerald-300"
              title="Confirm spot"
              aria-label="Confirm spot"
            >
              <Check className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="revert-pin-button"
              onClick={onRevert}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
              title="Revert to proposed"
              aria-label="Revert to proposed"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      {(canEdit || canDelete) && (
        <div className="ml-auto flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              data-testid="edit-pin-button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
              title="Edit pin details"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              data-testid="delete-pin-button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
              title="Delete pin"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </ModalFooter>
  )
}

function PinVoteCardBody({
  pin,
  currentUserEmail = 'member@planit.app',
  currentUserId,
  isOrganizer = false,
  expenses = [],
  onVoteChange,
  onConfirmToggle,
  onEdit,
  onDelete,
  onAddComment,
  onDeleteComment,
  onClose,
}: PinVoteCardBodyProps) {
  const [prevPin, setPrevPin] = useState<Pin>(pin)
  const [currentPin, setCurrentPin] = useState<Pin>(pin)

  if (pin !== prevPin) {
    setPrevPin(pin)
    setCurrentPin(pin)
  }

  const voteCount = getPinVoteCount(currentPin)
  const voters = getPinVoters(currentPin)
  const userHasVoted = hasUserVoted(currentPin, currentUserEmail)
  const isConfirmed = Boolean(currentPin.isConfirmed)
  const canEdit = canEditPin(currentPin, currentUserEmail, isOrganizer)
  const canDelete = canDeletePin(currentPin, currentUserEmail, isOrganizer)

  /**
   * @brief Handles toggling vote on the pin for the current user.
   */
  const handleToggleVote = () => {
    if (isConfirmed) return
    const updated = toggleVoteOnPin(
      currentPin,
      {
        id: currentUserId || currentUserEmail,
        email: currentUserEmail,
      },
      currentPin.date
    )
    setCurrentPin(updated)
    onVoteChange?.(updated)
  }

  /**
   * @brief Handles confirming the pin to become part of the official itinerary.
   */
  const handleConfirm = () => {
    const updated: Pin = {
      ...currentPin,
      isConfirmed: true,
    }
    setCurrentPin(updated)
    onConfirmToggle?.(updated)
  }

  /**
   * @brief Handles reverting a confirmed pin back to proposed state.
   */
  const handleRevert = () => {
    const updated: Pin = {
      ...currentPin,
      isConfirmed: false,
    }
    setCurrentPin(updated)
    onConfirmToggle?.(updated)
  }

  return (
    <>
      <PinVoteCardHeader pin={currentPin} isConfirmed={isConfirmed} onClose={onClose} />

      <ModalContent className="space-y-4 overflow-y-auto px-5 py-4">
        {currentPin.date && (
          <div
            data-testid="pin-date-badge"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300"
          >
            <span>📅</span>
            <span>{currentPin.date}</span>
          </div>
        )}

        {currentPin.description && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
            {currentPin.description}
          </p>
        )}

        <PinVoteSection
          voteCount={voteCount}
          voters={voters}
          isConfirmed={isConfirmed}
          userHasVoted={userHasVoted}
          onToggleVote={handleToggleVote}
        />

        {expenses.length > 0 && (
          <div
            data-testid="pin-expenses-section"
            className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Expenses</span>
              <span
                data-testid="pin-expenses-total"
                className="text-xs font-bold text-white"
              >
                Total: {formatCents(getEventExpensesTotalCents(expenses))}
              </span>
            </div>
            <ul className="space-y-1">
              {expenses.map((expense) => (
                <li
                  key={expense.id}
                  data-testid={`pin-expense-${expense.id}`}
                  className="flex items-center justify-between text-xs text-slate-300"
                >
                  <span className="truncate pr-2">{expense.description}</span>
                  <span className="shrink-0 font-medium text-slate-100">
                    {formatCents(expense.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <PinCommentsSection
          pin={currentPin}
          currentUserId={currentUserId}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      </ModalContent>

      <PinVoteCardFooter
        canEdit={canEdit}
        canDelete={canDelete}
        isOrganizer={isOrganizer}
        isConfirmed={isConfirmed}
        onEdit={() => onEdit?.(currentPin)}
        onDelete={() => onDelete?.(currentPin.id)}
        onConfirm={handleConfirm}
        onRevert={handleRevert}
      />
    </>
  )
}

/**
 * @brief Modal for spot details, voting, edit, delete, and confirmation actions rendered over the map workspace.
 * @param props Component properties containing target pin and callbacks.
 */
export function PinVoteCard(props: PinVoteCardProps) {
  const { pin, onClose } = props

  return (
    <Modal
      isOpen={Boolean(pin)}
      onClose={onClose ?? (() => {})}
      ariaLabel="Spot details"
      testId="pin-vote-card"
      size="sm"
    >
      {pin && <PinVoteCardBody {...props} pin={pin} />}
    </Modal>
  )
}
