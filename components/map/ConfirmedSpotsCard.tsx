'use client'

/**
 * @file components/map/ConfirmedSpotsCard.tsx
 * @brief Centered modal displaying the list of confirmed trip spots for the official itinerary.
 */

import React from 'react'
import {
  Pin,
  getCategoryLabel,
  getCategoryColor,
  getCategoryIcon,
} from '@/types/map'
import { CheckCircle2, MapPin, RotateCcw } from 'lucide-react'
import { Modal, ModalContent, ModalHeader } from '@/components/ui/Modal'

interface ConfirmedSpotsCardProps {
  isOpen: boolean
  onClose: () => void
  pins: Pin[]
  isOrganizer?: boolean
  onSelectPin?: (pin: Pin) => void
  onFocusPin?: (pin: Pin) => void
  onRevertPin?: (pin: Pin) => void
}

/**
 * @brief Confirmed spots modal displaying committed itinerary pins.
 * @param props Component properties containing confirmed pins and callbacks.
 */
export function ConfirmedSpotsCard({
  isOpen,
  onClose,
  pins,
  isOrganizer = false,
  onSelectPin,
  onFocusPin,
  onRevertPin,
}: ConfirmedSpotsCardProps) {
  const confirmedPins = pins.filter((p) => Boolean(p.isConfirmed))
  const spotCountLabel = `${confirmedPins.length} ${
    confirmedPins.length === 1 ? 'spot' : 'spots'
  } committed to official trip`

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Confirmed Spots"
      testId="confirmed-spots-card"
      size="md"
    >
      <ModalHeader
        title="Confirmed Spots"
        description={spotCountLabel}
        icon={<CheckCircle2 className="h-5 w-5" />}
        onClose={onClose}
        closeLabel="Close confirmed spots card"
        closeTestId="close-confirmed-spots-card"
      />

      <ModalContent className="space-y-2 overflow-y-auto overscroll-contain px-3 py-3">
        {confirmedPins.length === 0 ? (
          <div
            data-testid="confirmed-spots-empty"
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.03] p-8 text-center"
          >
            <div className="mb-3 rounded-full bg-white/[0.04] p-3 text-slate-400">
              <MapPin className="h-6 w-6" />
            </div>
            <h3 className="mb-1 text-sm font-semibold text-white">No confirmed spots yet</h3>
            <p className="max-w-xs text-xs text-slate-400">
              Trip organizers can confirm winning pins from the map to lock them into the official itinerary.
            </p>
          </div>
        ) : (
          confirmedPins.map((pin) => {
            const categoryColor = getCategoryColor(pin.category)
            return (
              <div
                key={pin.id}
                data-testid={`confirmed-spot-item-${pin.id}`}
                className="group flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:bg-white/[0.06]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="flex h-4 w-4 items-center justify-center rounded-full text-[9px]"
                        style={{ backgroundColor: categoryColor }}
                      >
                        {getCategoryIcon(pin.category)}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {getCategoryLabel(pin.category)}
                      </span>
                      {pin.date && (
                        <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-slate-300">
                          {pin.date}
                        </span>
                      )}
                    </div>
                    <h4
                      data-testid={`confirmed-spot-name-${pin.id}`}
                      className="cursor-pointer truncate text-sm font-semibold text-white transition hover:text-sky-300"
                      onClick={() => onSelectPin?.(pin)}
                    >
                      {pin.name}
                    </h4>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {onFocusPin && (
                      <button
                        type="button"
                        data-testid={`focus-pin-button-${pin.id}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          onFocusPin(pin)
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                        title="View on map"
                        aria-label={`View ${pin.name} on map`}
                      >
                        <MapPin className="h-4 w-4" />
                      </button>
                    )}

                    {isOrganizer && onRevertPin && (
                      <button
                        type="button"
                        data-testid={`revert-pin-from-list-${pin.id}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          onRevertPin(pin)
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10 text-amber-300 transition-colors hover:bg-amber-400/20 hover:text-amber-200"
                        title="Revert spot back to proposed"
                        aria-label={`Revert ${pin.name} back to proposed`}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {pin.description && (
                  <p className="line-clamp-2 text-xs text-slate-300">
                    {pin.description}
                  </p>
                )}
              </div>
            )
          })
        )}
      </ModalContent>
    </Modal>
  )
}
