'use client'

/**
 * @file components/map/PinComments.tsx
 * @brief Collapsible discussion under a pin: shows the comments and lets members add and delete their own.
 */

import React, { useEffect, useRef, useState } from 'react'
import { MessageSquare, Send, Trash2 } from 'lucide-react'
import type { PinComment } from '@/types/map'
import { MAX_COMMENT_LENGTH, formatCommentDate } from '@/utils/pin-comments'

interface PinCommentsProps {
  comments: PinComment[]
  currentUserId?: string
  onAdd: (body: string) => Promise<{ error?: string }>
  onDelete: (commentId: string) => Promise<{ error?: string }>
}

/**
 * @brief Discussion thread of a pin. Each comment shows its author and date, and its author can delete it.
 * @param props Component properties.
 */
export function PinComments({ comments, currentUserId, onAdd, onDelete }: PinCommentsProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  // Keep the newest comment in view when the thread is opened or a comment is added.
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [isOpen, comments.length])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = draft.trim()
    if (!body) {
      setError('Write a comment before sending it.')
      return
    }

    setIsSending(true)
    const result = await onAdd(body)
    setIsSending(false)

    if (result.error) {
      setError(result.error)
      return
    }
    setError(null)
    setDraft('')
  }

  const handleDelete = async (commentId: string) => {
    const result = await onDelete(commentId)
    setError(result.error ?? null)
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <button
        type="button"
        data-testid="toggle-pin-comments"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center gap-1.5 text-xs font-semibold text-slate-200 transition-colors hover:text-white"
      >
        <MessageSquare className="h-3.5 w-3.5" />
        <span>Comments ({comments.length})</span>
      </button>

      {isOpen && (
        <div data-testid="pin-comments" className="mt-2.5">
          {comments.length === 0 ? (
            <p data-testid="pin-comments-empty" className="text-[11px] text-slate-400">
              No comments yet. Start the discussion.
            </p>
          ) : (
            <ul ref={listRef} className="trips-panel-scroll max-h-40 space-y-2 overflow-y-auto pr-1">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  data-testid={`pin-comment-${comment.id}`}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] font-semibold text-slate-200">
                      <span data-testid="pin-comment-author">{comment.authorName}</span>
                      <span className="font-normal text-slate-500"> · </span>
                      <span data-testid="pin-comment-date" className="font-normal text-slate-400">
                        {formatCommentDate(comment.createdAt)}
                      </span>
                    </p>
                    {currentUserId && comment.userId === currentUserId && (
                      <button
                        type="button"
                        data-testid={`delete-pin-comment-${comment.id}`}
                        aria-label="Delete comment"
                        onClick={() => handleDelete(comment.id)}
                        className="rounded p-0.5 text-rose-300 transition-colors hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <p
                    data-testid="pin-comment-body"
                    className="mt-0.5 whitespace-pre-wrap break-words text-xs text-slate-300"
                  >
                    {comment.body}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {error && (
            <p role="alert" data-testid="pin-comment-error" className="mt-2 text-[11px] text-rose-300">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-2.5 flex items-end gap-2 pr-1">
            <textarea
              data-testid="pin-comment-input"
              aria-label="Write a comment"
              value={draft}
              maxLength={MAX_COMMENT_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              placeholder="Write a comment..."
              className="trips-panel-scroll min-h-[72px] min-w-0 flex-1 resize-none rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="send-pin-comment"
              disabled={isSending}
              aria-label="Send comment"
              title="Send comment"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
