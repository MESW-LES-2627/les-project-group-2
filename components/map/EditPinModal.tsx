'use client'

/**
 * @file components/map/EditPinModal.tsx
 * @brief Modal component for editing a proposed or confirmed pin.
 */

import React, { useState } from 'react'
import { PIN_CATEGORIES, Pin, PinCategory, isValidCoordinate } from '@/types/map'
import { Edit3, Save } from 'lucide-react'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/Modal'

interface EditPinModalProps {
  isOpen: boolean
  pin: Pin | null
  onSave: (updatedPin: Pin) => void
  onClose: () => void
}

interface EditPinFormProps {
  pin: Pin
  onSave: (updatedPin: Pin) => void
  onClose: () => void
}

const inputClassName =
  'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none transition focus:border-sky-400/60'

function EditPinForm({ pin, onSave, onClose }: EditPinFormProps) {
  const [name, setName] = useState(pin.name)
  const [description, setDescription] = useState(pin.description || '')
  const [category, setCategory] = useState<PinCategory>(pin.category)
  const [lat, setLat] = useState(String(pin.lat))
  const [lng, setLng] = useState(String(pin.lng))
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      setError('Pin name cannot be empty.')
      return
    }

    const numLat = parseFloat(lat)
    const numLng = parseFloat(lng)

    if (isNaN(numLat) || isNaN(numLng) || !isValidCoordinate(numLat, numLng)) {
      setError('Please provide valid latitude (-90 to 90) and longitude (-180 to 180).')
      return
    }

    setError(null)
    onSave({
      ...pin,
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      lat: numLat,
      lng: numLng,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <ModalHeader
        title="Edit Pin"
        description="Update pin information and location"
        icon={<Edit3 className="h-5 w-5" />}
        onClose={onClose}
        closeLabel="Close edit pin modal"
        closeTestId="close-edit-pin-modal"
      />

      <ModalContent className="space-y-4 overflow-y-auto px-5 py-4">
        {error && (
          <div
            data-testid="edit-pin-error"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
          >
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Name
          </label>
          <input
            type="text"
            data-testid="edit-pin-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClassName}
            placeholder="e.g. Belém Tower"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Category
          </label>
          <select
            data-testid="edit-pin-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as PinCategory)}
            className={inputClassName}
          >
            {PIN_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.icon} {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Description
          </label>
          <textarea
            data-testid="edit-pin-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={`${inputClassName} resize-none`}
            placeholder="Optional notes or details..."
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Latitude
            </label>
            <input
              type="number"
              step="any"
              data-testid="edit-pin-lat"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className={inputClassName}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Longitude
            </label>
            <input
              type="number"
              step="any"
              data-testid="edit-pin-lng"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className={inputClassName}
              required
            />
          </div>
        </div>
      </ModalContent>

      <ModalFooter>
        <button
          type="button"
          data-testid="cancel-edit-pin-button"
          onClick={onClose}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-testid="save-edit-pin-button"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Changes</span>
        </button>
      </ModalFooter>
    </form>
  )
}

/**
 * @brief Modal dialog to edit pin details (name, description, category, and geographical coordinates).
 * @param props Component properties.
 */
export function EditPinModal({ isOpen, pin, onSave, onClose }: EditPinModalProps) {
  return (
    <Modal
      isOpen={isOpen && Boolean(pin)}
      onClose={onClose}
      ariaLabel="Edit Pin"
      testId="edit-pin-modal"
      size="sm"
    >
      {pin && (
        <EditPinForm
          key={`${pin.id}:${pin.name}:${pin.lat}:${pin.lng}`}
          pin={pin}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  )
}
