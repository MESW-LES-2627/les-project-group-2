'use client'

/**
 * @file components/map/ItineraryModal.tsx
 * @brief Centered modal for viewing and organizing confirmed trip spots into locked itinerary days, setting start times, and reordering untimed events.
 */

import React, { useState } from 'react'
import {
  Pin,
  ItineraryDay,
  getCategoryLabel,
  getCategoryColor,
  getCategoryIcon,
} from '@/types/map'
import { formatCalendarDate } from '@/utils/date-formatter'
import {
  normalizeStartTime,
  reorderUntimedDayPinIds,
  sortDayPins,
} from '@/services/itinerary-order'
import { CalendarDays, Clock, GripVertical, Lock, X } from 'lucide-react'

interface ItineraryModalProps {
  isOpen: boolean
  onClose: () => void
  pins: Pin[]
  itineraryDays: ItineraryDay[]
  isOrganizer?: boolean
  isDayFiltered?: boolean
  onAssignPin?: (pinId: string, itineraryDayId: string | null) => void
  onSetPinStartTime?: (pinId: string, startTime: string | null) => void
  onReorderDayPins?: (itineraryDayId: string, orderedPinIds: string[]) => void
  onSelectPin?: (pin: Pin) => void
  onViewDaySpots?: (dayId: string) => void
  onViewAllDays?: () => void
}

interface ItineraryPlaceCardProps {
  pin: Pin
  dayId: string | null
  isOrganizer: boolean
  isDragging: boolean
  isReorderTarget: boolean
  onDragStart: (e: React.DragEvent<HTMLDivElement>, pinId: string) => void
  onDragEnd: () => void
  onCardDragOver?: (e: React.DragEvent<HTMLDivElement>, pin: Pin) => void
  onCardDragLeave?: (pinId: string) => void
  onCardDrop?: (e: React.DragEvent<HTMLDivElement>, pin: Pin) => void
  onSetPinStartTime?: (pinId: string, startTime: string | null) => void
  onSelectPin?: (pin: Pin) => void
}

interface ItineraryStartTimeControlsProps {
  pinId: string
  pinName: string
  startTime: string | null
  onSetPinStartTime: (pinId: string, startTime: string | null) => void
}

function ItineraryStartTimeControls({
  pinId,
  pinName,
  startTime,
  onSetPinStartTime,
}: ItineraryStartTimeControlsProps) {
  return (
    <div
      className="mt-2 flex items-center gap-1.5"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <label
        htmlFor={`itinerary-time-${pinId}`}
        className="text-[11px] font-medium text-slate-400"
      >
        Time
      </label>
      <input
        id={`itinerary-time-${pinId}`}
        type="time"
        data-testid={`itinerary-pin-time-input-${pinId}`}
        aria-label={`Start time for ${pinName}`}
        value={startTime ?? ''}
        onChange={(e) => onSetPinStartTime(pinId, e.target.value || null)}
        className="rounded-lg border border-white/15 bg-slate-900/90 px-2 py-1 text-xs text-slate-100 outline-none focus:border-blue-400"
      />
      {startTime && (
        <button
          type="button"
          data-testid={`itinerary-pin-time-clear-${pinId}`}
          aria-label={`Clear start time for ${pinName}`}
          onClick={() => onSetPinStartTime(pinId, null)}
          className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-300 hover:bg-white/15 hover:text-white"
        >
          Clear
        </button>
      )}
    </div>
  )
}

function getCardBorderClasses(isReorderTarget: boolean, isOrganizer: boolean, isDragging: boolean) {
  const targetClass = isReorderTarget
    ? 'border-blue-400 ring-2 ring-blue-400/50 bg-blue-500/15'
    : 'border-white/10'
  const interactiveClass = isOrganizer
    ? 'cursor-grab active:cursor-grabbing hover:border-blue-400/40 hover:bg-slate-800'
    : ''
  const draggingClass = isDragging ? 'opacity-50 ring-2 ring-blue-400' : ''
  return `group rounded-xl border bg-slate-800/80 p-3 transition-all ${targetClass} ${interactiveClass} ${draggingClass}`
}

function ItineraryCardHeader({ pin, startTime }: { pin: Pin; startTime: string | null }) {
  const categoryColor = getCategoryColor(pin.category)
  return (
    <div className="flex items-center justify-between gap-2 mb-1">
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          aria-hidden="true"
          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px]"
          style={{ backgroundColor: categoryColor }}
        >
          {getCategoryIcon(pin.category)}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
          {getCategoryLabel(pin.category)}
        </span>
      </div>
      {startTime && (
        <span
          data-testid={`itinerary-pin-time-badge-${pin.id}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-400/30 bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-200"
        >
          <Clock className="h-2.5 w-2.5" />
          {startTime}
        </span>
      )}
    </div>
  )
}

function ItineraryPlaceCard({
  pin,
  dayId,
  isOrganizer,
  isDragging,
  isReorderTarget,
  onDragStart,
  onDragEnd,
  onCardDragOver,
  onCardDragLeave,
  onCardDrop,
  onSetPinStartTime,
  onSelectPin,
}: ItineraryPlaceCardProps) {
  const startTime = dayId ? normalizeStartTime(pin.startTime) : null

  return (
    <div
      data-testid={`itinerary-pin-card-${pin.id}`}
      draggable={isOrganizer}
      onDragStart={(e) => onDragStart(e, pin.id)}
      onDragEnd={onDragEnd}
      onDragOver={onCardDragOver ? (e) => onCardDragOver(e, pin) : undefined}
      onDragLeave={onCardDragLeave ? () => onCardDragLeave(pin.id) : undefined}
      onDrop={onCardDrop ? (e) => onCardDrop(e, pin) : undefined}
      className={getCardBorderClasses(isReorderTarget, isOrganizer, isDragging)}
    >
      <div className="flex items-start gap-2">
        {isOrganizer && (
          <GripVertical
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 group-hover:text-slate-300"
          />
        )}
        <div className="min-w-0 flex-1">
          <ItineraryCardHeader pin={pin} startTime={startTime} />
          <button
            type="button"
            onClick={() => onSelectPin?.(pin)}
            className="text-left text-sm font-semibold text-white hover:text-blue-300 transition truncate block w-full"
          >
            {pin.name}
          </button>
          {pin.description && (
            <p className="mt-1 text-xs text-slate-400 line-clamp-2">{pin.description}</p>
          )}
          {dayId && isOrganizer && onSetPinStartTime && (
            <ItineraryStartTimeControls
              pinId={pin.id}
              pinName={pin.name}
              startTime={startTime}
              onSetPinStartTime={onSetPinStartTime}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function partitionConfirmedPins(pins: Pin[], itineraryDays: ItineraryDay[]) {
  const confirmedPins = pins.filter((pin) => Boolean(pin.isConfirmed))
  const validDayIds = new Set(itineraryDays.map((day) => day.id))

  const unassignedPins = confirmedPins.filter(
    (pin) => !pin.itineraryDayId || !validDayIds.has(pin.itineraryDayId)
  )

  const pinsByDay = new Map<string, Pin[]>()
  for (const day of itineraryDays) {
    pinsByDay.set(day.id, [])
  }
  for (const pin of confirmedPins) {
    if (pin.itineraryDayId && pinsByDay.has(pin.itineraryDayId)) {
      pinsByDay.get(pin.itineraryDayId)!.push(pin)
    }
  }
  for (const [dayId, dayPins] of pinsByDay.entries()) {
    pinsByDay.set(dayId, sortDayPins(dayPins))
  }

  return { confirmedPins, validDayIds, unassignedPins, pinsByDay }
}

interface ItineraryTimelineProps {
  days: ItineraryDay[]
  pinsByDay: Map<string, Pin[]>
  onSelectPin?: (pin: Pin) => void
}

function ItineraryTimeline({ days, pinsByDay, onSelectPin }: ItineraryTimelineProps) {
  const chronologicalDays = [...days].sort((a, b) => a.day.localeCompare(b.day))

  return (
    <div
      data-testid="itinerary-timeline"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-950/30 p-4 sm:p-6"
    >
      {chronologicalDays.length === 0 ? (
        <div
          data-testid="itinerary-no-locked-dates"
          className="flex flex-1 flex-col items-center justify-center p-8 text-center"
        >
          <div className="mb-3 rounded-full bg-slate-800 p-3 text-slate-400">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">Trip dates are not locked</h3>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            Lock the trip dates in the trip workspace to generate itinerary days.
          </p>
        </div>
      ) : (
        <ol className="mx-auto w-full max-w-3xl space-y-4">
          {chronologicalDays.map((day, index) => {
            const dayPins = pinsByDay.get(day.id) ?? []

            return (
              <li
                key={day.id}
                data-testid={`timeline-day-${day.id}`}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-4"
              >
                <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-blue-200">Day {index + 1}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatCalendarDate(day.day)}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {dayPins.length}
                  </span>
                </div>

                {dayPins.length === 0 ? (
                  <p
                    data-testid={`timeline-empty-day-${day.id}`}
                    className="py-2 text-sm text-slate-400"
                  >
                    No events planned for this day.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {dayPins.map((pin) => (
                      <li
                        key={pin.id}
                        data-testid={`timeline-event-${pin.id}`}
                        className="flex items-center gap-3 rounded-lg bg-white/5 p-3"
                      >
                        <span
                          data-testid={`timeline-event-time-${pin.id}`}
                          className="flex w-28 shrink-0 items-center gap-1.5 text-xs text-slate-400"
                        >
                          <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                          {normalizeStartTime(pin.startTime) ?? 'No time set'}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs"
                          style={{ backgroundColor: getCategoryColor(pin.category) }}
                        >
                          {getCategoryIcon(pin.category)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {getCategoryLabel(pin.category)}
                          </p>
                          <button
                            type="button"
                            data-testid={`timeline-event-name-${pin.id}`}
                            onClick={() => onSelectPin?.(pin)}
                            className="block max-w-full truncate text-left text-sm font-semibold text-white transition hover:text-blue-300"
                            aria-label={`Center map on ${pin.name}`}
                          >
                            {pin.name}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

interface ItineraryModalHeaderProps {
  activeView: 'itinerary' | 'timeline'
  isOrganizer: boolean
  onChangeView: (view: 'itinerary' | 'timeline') => void
  onClose: () => void
}

function ItineraryModalHeader({
  activeView,
  isOrganizer,
  onChangeView,
  onClose,
}: ItineraryModalHeaderProps) {
  const description =
    activeView === 'timeline'
      ? 'Confirmed spots are grouped by day. Select one to center it on the map.'
      : isOrganizer
        ? 'Drag confirmed spots, set start times, or drag untimed events to reorder.'
        : 'Only the trip organizer can update or schedule the itinerary.'

  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/20 text-blue-300">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-white">Trip Itinerary</h2>
            {!isOrganizer && (
              <span
                data-testid="itinerary-readonly-badge"
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-300"
              >
                View only
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">{description}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label="Itinerary view"
          className="flex rounded-lg border border-white/10 bg-slate-950/50 p-1"
        >
          <button
            type="button"
            data-testid="itinerary-view-button"
            aria-pressed={activeView === 'itinerary'}
            onClick={() => onChangeView('itinerary')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeView === 'itinerary'
                ? 'bg-blue-500/25 text-blue-200'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Itinerary
          </button>
          <button
            type="button"
            data-testid="timeline-view-button"
            aria-pressed={activeView === 'timeline'}
            onClick={() => onChangeView('timeline')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeView === 'timeline'
                ? 'bg-blue-500/25 text-blue-200'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Timeline
          </button>
        </div>
        <button
          type="button"
          data-testid="close-itinerary-modal"
          onClick={onClose}
          className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close itinerary modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

/**
 * @brief Large centered modal displaying Unassigned confirmed places on the left and locked itinerary day columns on the right.
 */
export function ItineraryModal({
  isOpen,
  onClose,
  pins,
  itineraryDays,
  isOrganizer = false,
  isDayFiltered = false,
  onAssignPin,
  onSetPinStartTime,
  onReorderDayPins,
  onSelectPin,
  onViewDaySpots,
  onViewAllDays,
}: ItineraryModalProps) {
  const [activeView, setActiveView] = useState<'itinerary' | 'timeline'>('itinerary')
  const [draggedPinId, setDraggedPinId] = useState<string | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null)
  const [dragOverPinId, setDragOverPinId] = useState<string | null>(null)

  if (!isOpen) return null

  const { confirmedPins, validDayIds, unassignedPins, pinsByDay } = partitionConfirmedPins(
    pins,
    itineraryDays
  )

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, pinId: string) => {
    if (!isOrganizer) {
      e.preventDefault()
      return
    }
    e.dataTransfer.setData('text/plain', pinId)
    e.dataTransfer.effectAllowed = 'move'
    setDraggedPinId(pinId)
  }

  const handleDragEnd = () => {
    setDraggedPinId(null)
    setDragOverTarget(null)
    setDragOverPinId(null)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, targetKey: string) => {
    if (!isOrganizer || itineraryDays.length === 0) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverTarget !== targetKey) {
      setDragOverTarget(targetKey)
    }
  }

  const handleDragLeave = (targetKey: string) => {
    if (dragOverTarget === targetKey) {
      setDragOverTarget(null)
    }
  }

  const resolveCurrentDayId = (pin: Pin) =>
    pin.itineraryDayId && validDayIds.has(pin.itineraryDayId) ? pin.itineraryDayId : null

  const canReorderWithinSameDay = (draggedPin: Pin, targetPin: Pin, dayId: string) =>
    resolveCurrentDayId(draggedPin) === dayId &&
    resolveCurrentDayId(targetPin) === dayId &&
    !normalizeStartTime(draggedPin.startTime) &&
    !normalizeStartTime(targetPin.startTime) &&
    draggedPin.id !== targetPin.id

  const handleCardDragOver = (e: React.DragEvent<HTMLDivElement>, targetPin: Pin, dayId: string) => {
    if (!isOrganizer || !draggedPinId) return
    const draggedPin = confirmedPins.find((p) => p.id === draggedPinId)
    if (!draggedPin || !canReorderWithinSameDay(draggedPin, targetPin, dayId)) return

    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverPinId !== targetPin.id) {
      setDragOverPinId(targetPin.id)
    }
  }

  const handleCardDragLeave = (pinId: string) => {
    if (dragOverPinId === pinId) {
      setDragOverPinId(null)
    }
  }

  const handleCardDrop = (e: React.DragEvent<HTMLDivElement>, targetPin: Pin, dayId: string) => {
    if (!isOrganizer || itineraryDays.length === 0) return
    const pinId = e.dataTransfer.getData('text/plain') || draggedPinId
    if (!pinId) return

    const draggedPin = confirmedPins.find((p) => p.id === pinId)
    if (!draggedPin || !canReorderWithinSameDay(draggedPin, targetPin, dayId)) {
      return
    }

    e.preventDefault()
    e.stopPropagation()
    setDragOverTarget(null)
    setDragOverPinId(null)
    setDraggedPinId(null)

    const dayPins = pinsByDay.get(dayId) ?? []
    const orderedIds = reorderUntimedDayPinIds(dayPins, draggedPin.id, targetPin.id)
    if (orderedIds) {
      onReorderDayPins?.(dayId, orderedIds)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetDayId: string | null) => {
    e.preventDefault()
    setDragOverTarget(null)
    setDragOverPinId(null)
    if (!isOrganizer || itineraryDays.length === 0) return

    const pinId = e.dataTransfer.getData('text/plain') || draggedPinId
    setDraggedPinId(null)
    if (!pinId) return

    const droppedPin = confirmedPins.find((p) => p.id === pinId)
    if (!droppedPin) return

    const currentDayId = resolveCurrentDayId(droppedPin)
    if (currentDayId === targetDayId) return

    onAssignPin?.(pinId, targetDayId)
  }

  return (
    <div
      data-testid="itinerary-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Trip Itinerary"
      className="fixed inset-0 z-[900] flex items-center justify-center bg-slate-950/75 p-4 sm:p-6 backdrop-blur-sm"
    >
      <div className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900/95 text-white shadow-2xl backdrop-blur-xl">
        <ItineraryModalHeader
          activeView={activeView}
          isOrganizer={isOrganizer}
          onChangeView={setActiveView}
          onClose={onClose}
        />

        {activeView === 'timeline' ? (
          <ItineraryTimeline days={itineraryDays} pinsByDay={pinsByDay} onSelectPin={onSelectPin} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Column: Unassigned */}
          <div
            data-testid="itinerary-column-unassigned"
            onDragOver={(e) => handleDragOver(e, 'unassigned')}
            onDragLeave={() => handleDragLeave('unassigned')}
            onDrop={(e) => handleDrop(e, null)}
            className={`flex w-full shrink-0 flex-col border-b border-white/10 md:w-80 md:border-b-0 md:border-r transition-colors ${
              dragOverTarget === 'unassigned' ? 'bg-blue-500/10' : 'bg-slate-950/40'
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Unassigned
              </h3>
              <span
                data-testid="itinerary-unassigned-count"
                className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300"
              >
                {unassignedPins.length}
              </span>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {unassignedPins.map((pin) => (
                <ItineraryPlaceCard
                  key={pin.id}
                  pin={pin}
                  dayId={null}
                  isOrganizer={isOrganizer}
                  isDragging={draggedPinId === pin.id}
                  isReorderTarget={false}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onSelectPin={onSelectPin}
                />
              ))}
            </div>

            {onViewAllDays && (
              <div className="border-t border-white/10 p-4">
                <button
                  type="button"
                  data-testid="view-all-days-button"
                  onClick={onViewAllDays}
                  className={`w-full rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                    isDayFiltered
                      ? 'border-blue-400/50 bg-blue-500/20 text-blue-200 hover:bg-blue-500/35 hover:text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  All days
                </button>
              </div>
            )}
          </div>

          {/* Right Area: Locked Trip Days */}
          <div
            data-testid="itinerary-days-container"
            className="flex min-w-0 flex-1 flex-col overflow-hidden bg-slate-900/60"
          >
            {itineraryDays.length === 0 ? (
              <div
                data-testid="itinerary-no-locked-dates"
                className="flex flex-1 flex-col items-center justify-center p-8 text-center"
              >
                <div className="mb-3 rounded-full bg-slate-800 p-3 text-slate-400">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-semibold text-white">Trip dates are not locked</h3>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Lock the trip dates in the trip workspace to generate itinerary days for your confirmed spots.
                </p>
              </div>
            ) : (
              <div className="flex flex-1 gap-4 overflow-x-auto p-4">
                {itineraryDays.map((day, index) => {
                  const dayPins = pinsByDay.get(day.id) ?? []
                  const isDragTarget = dragOverTarget === day.id

                  return (
                    <div
                      key={day.id}
                      data-testid={`itinerary-day-column-${day.id}`}
                      onDragOver={(e) => handleDragOver(e, day.id)}
                      onDragLeave={() => handleDragLeave(day.id)}
                      onDrop={(e) => handleDrop(e, day.id)}
                      className={`flex w-72 shrink-0 flex-col rounded-xl border transition-colors ${
                        isDragTarget
                          ? 'border-blue-400/60 bg-blue-500/10'
                          : 'border-white/10 bg-slate-950/40'
                      }`}
                    >
                      <div className="border-b border-white/10 px-4 py-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                              Day {index + 1}
                            </p>
                            <p className="text-xs text-slate-400">
                              {formatCalendarDate(day.day)}
                            </p>
                          </div>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300">
                            {dayPins.length}
                          </span>
                        </div>
                        {onViewDaySpots && (
                          <button
                            type="button"
                            data-testid={`view-day-spots-${day.id}`}
                            onClick={() => onViewDaySpots(day.id)}
                            className="mt-2.5 w-full rounded-lg border border-blue-400/30 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/30 hover:text-white"
                          >
                            View spots
                          </button>
                        )}
                      </div>

                      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                        {dayPins.map((pin) => (
                          <ItineraryPlaceCard
                            key={pin.id}
                            pin={pin}
                            dayId={day.id}
                            isOrganizer={isOrganizer}
                            isDragging={draggedPinId === pin.id}
                            isReorderTarget={dragOverPinId === pin.id}
                            onDragStart={handleDragStart}
                            onDragEnd={handleDragEnd}
                            onCardDragOver={(e, target) => handleCardDragOver(e, target, day.id)}
                            onCardDragLeave={handleCardDragLeave}
                            onCardDrop={(e, target) => handleCardDrop(e, target, day.id)}
                            onSetPinStartTime={onSetPinStartTime}
                            onSelectPin={onSelectPin}
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          </div>
        )}
      </div>
    </div>
  )
}
