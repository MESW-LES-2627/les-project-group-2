'use client'

/**
 * @file components/map/CategoryLegend.tsx
 * @brief Interactive legend that explains each pin category and lets members filter the map by category.
 */

import { Check } from 'lucide-react'
import { PIN_CATEGORIES, type PinCategory } from '@/types/map'

interface CategoryLegendProps {
  selectedCategories?: PinCategory[]
  onToggleCategory?: (category: PinCategory) => void
  onClearCategories?: () => void
}

function getCategoryButtonClasses(isInteractive: boolean, hasFilter: boolean, isSelected: boolean) {
  const base = 'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-300 transition-colors'
  if (!isInteractive) return base
  if (isSelected) {
    return `${base} bg-slate-800/80 text-white ring-1 ring-sky-400/40`
  }
  if (hasFilter) {
    return `${base} opacity-45 hover:bg-white/[0.06] hover:opacity-85`
  }
  return `${base} hover:bg-white/[0.06] hover:text-white`
}

/**
 * @brief Floating legend listing every pin category with its marker icon, colour, and category filter toggles.
 * @param props Optional filter state and callbacks for toggling or clearing active categories.
 */
export function CategoryLegend({
  selectedCategories = [],
  onToggleCategory,
  onClearCategories,
}: CategoryLegendProps) {
  const hasFilter = selectedCategories.length > 0
  const isInteractive = Boolean(onToggleCategory)

  return (
    <div
      data-testid="category-legend"
      role="region"
      aria-label="Map legend"
      className="absolute bottom-4 right-4 z-[800] min-w-[200px] rounded-xl border border-white/10 bg-slate-900/95 p-3 text-white shadow-2xl backdrop-blur-md"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {isInteractive ? 'Filter by category' : 'Legend'}
        </p>
        {hasFilter && onClearCategories && (
          <button
            type="button"
            data-testid="category-filter-clear"
            aria-label="Clear category filter"
            onClick={onClearCategories}
            className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            All
          </button>
        )}
      </div>
      <ul className="space-y-1">
        {PIN_CATEGORIES.map((item) => {
          const isSelected = selectedCategories.includes(item.value)
          const content = (
            <>
              <span
                aria-hidden="true"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px]"
                style={{ backgroundColor: item.color }}
              >
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {isSelected && (
                <Check
                  data-testid={`category-filter-check-${item.value}`}
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-sky-400"
                />
              )}
            </>
          )

          return (
            <li key={item.value}>
              {onToggleCategory ? (
                <button
                  type="button"
                  data-testid={`category-filter-${item.value}`}
                  aria-pressed={isSelected}
                  onClick={() => onToggleCategory(item.value)}
                  className={getCategoryButtonClasses(true, hasFilter, isSelected)}
                >
                  {content}
                </button>
              ) : (
                <div className={getCategoryButtonClasses(false, false, false)}>
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
