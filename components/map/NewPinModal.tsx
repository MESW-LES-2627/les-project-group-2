'use client'

/**
 * @file components/map/NewPinModal.tsx
 * @brief Modal that asks for the name and the category of a pin before it is created.
 */

import React, { useState } from 'react'
import { MapPin, Plus } from 'lucide-react'
import { PIN_CATEGORIES, type PinCategory } from '@/types/map'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/Modal'

export interface NewPinDraft {
  name: string
  lat: number
  lng: number
}

interface NewPinModalProps {
  isOpen?: boolean
  draft: NewPinDraft | null
  onCreate: (name: string, category: PinCategory) => void
  onClose?: () => void
  onCancel?: () => void
}

interface NewPinFormProps {
  draft: NewPinDraft | null
  onCreate: (name: string, category: PinCategory) => void
  onClose: () => void
}

const inputClassName =
  'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none transition focus:border-sky-400/60'

function NewPinForm({ draft, onCreate, onClose }: NewPinFormProps) {
  const [name, setName] = useState(draft?.name ?? '')
  const [category, setCategory] = useState<PinCategory | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      setError('Pin name cannot be empty.')
      return
    }
    if (!category) {
      setError('Choose a category for the pin.')
      return
    }

    setError(null)
    onCreate(name.trim(), category)
  }

  return (
    <>
      <ModalHeader
        title="New Pin"
        description="Name the place and tag what it is"
        icon={<MapPin className="h-5 w-5" />}
        onClose={onClose}
        closeLabel="Close"
        closeTestId="close-new-pin-modal"
      />

      {draft && (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ModalContent className="space-y-4 overflow-y-auto px-5 py-4">
            {error && (
              <div
                role="alert"
                data-testid="new-pin-error"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="new-pin-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Name
              </label>
              <input
                id="new-pin-name"
                type="text"
                data-testid="new-pin-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClassName}
                placeholder="e.g. Belém Tower"
              />
            </div>

            <fieldset>
              <legend className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Category
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {PIN_CATEGORIES.map((item) => {
                  const selected = category === item.value
                  return (
                    <label
                      key={item.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                        selected
                          ? 'border-sky-400/60 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="new-pin-category"
                        value={item.value}
                        checked={selected}
                        onChange={() => setCategory(item.value)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 items-center justify-center rounded-full text-xs"
                        style={{ backgroundColor: item.color }}
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </ModalContent>

          <ModalFooter>
            <button
              type="button"
              data-testid="cancel-new-pin-button"
              onClick={onClose}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="create-pin-button"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add pin</span>
            </button>
          </ModalFooter>
        </form>
      )}
    </>
  )
}

/**
 * @brief Dialog shown when a member drops a pin or picks a place. The category has no default:
 * the member must choose one of Stay, Visit, Activity, Food or Meeting Point.
 * @param props Component properties.
 */
export function NewPinModal({
  isOpen,
  draft,
  onCreate,
  onClose,
  onCancel,
}: NewPinModalProps) {
  const isModalOpen = isOpen ?? Boolean(draft)
  const handleClose = onClose ?? onCancel ?? (() => {})

  return (
    <Modal
      isOpen={isModalOpen}
      onClose={handleClose}
      ariaLabel="New pin"
      testId="new-pin-modal"
      size="sm"
    >
      <NewPinForm draft={draft} onCreate={onCreate} onClose={handleClose} />
    </Modal>
  )
}
