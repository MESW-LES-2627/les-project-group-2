'use client'

/**
 * @file components/map/CategoryLegend.tsx
 * @brief Interactive legend that explains each pin category and lets members filter the map by category.
 */

import { PIN_CATEGORIES, type PinCategory } from '@/types/map'

interface CategoryLegendProps {
  selectedCategories?: PinCategory[]
  onToggleCategory?: (category: PinCategory) => void
  onClearCategories?: () => void
}

function getCategoryButtonClasses(isInteractive: boolean, hasFilter: boolean, isSelected: boolean) {
  const base = 'flex w-full items-center gap-2 rounded-xl px-2 py-1 text-left text-xs font-medium transition'
  if (!isInteractive) return base
  if (isSelected) {
    return `${base} bg-blue-50 text-blue-900 ring-1 ring-blue-400`
  }
  if (hasFilter) {
    return `${base} opacity-45 hover:bg-slate-100 hover:opacity-85`
  }
  return `${base} hover:bg-slate-100`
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
      className="absolute bottom-10 right-4 z-[800] min-w-[165px] rounded-2xl bg-white/95 p-3 shadow-xl backdrop-blur-md border border-slate-200 text-slate-900"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {isInteractive ? 'Filter by category' : 'Legend'}
        </p>
        {hasFilter && onClearCategories && (
          <button
            type="button"
            data-testid="category-filter-clear"
            aria-label="Clear category filter"
            onClick={onClearCategories}
            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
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
              <span>{item.label}</span>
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
