/**
 * @file tests/category-legend.test.tsx
 * @brief Unit tests for the CategoryLegend component.
 */

import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { CategoryLegend } from '@/components/map/CategoryLegend'
import { PIN_CATEGORIES } from '@/types/map'

describe('CategoryLegend', () => {
  afterEach(() => {
    cleanup()
  })

  it('explains every category with its icon', () => {
    render(<CategoryLegend />)

    const items = within(screen.getByTestId('category-legend')).getAllByRole('listitem')
    expect(items).toHaveLength(PIN_CATEGORIES.length)
    PIN_CATEGORIES.forEach((category, index) => {
      expect(items[index].textContent).toContain(category.label)
      expect(items[index].textContent).toContain(category.icon)
    })
  })

  it('is exposed as a labelled region', () => {
    render(<CategoryLegend />)

    expect(screen.getByRole('region', { name: 'Map legend' })).toBeTruthy()
  })

  it('supports toggling categories and clearing active filters when callbacks are provided', () => {
    const onToggleCategory = vi.fn()
    const onClearCategories = vi.fn()

    render(
      <CategoryLegend
        selectedCategories={['food']}
        onToggleCategory={onToggleCategory}
        onClearCategories={onClearCategories}
      />
    )

    const foodBtn = screen.getByTestId('category-filter-food')
    const visitBtn = screen.getByTestId('category-filter-visit')
    expect(foodBtn.getAttribute('aria-pressed')).toBe('true')
    expect(visitBtn.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByTestId('category-filter-check-food')).toBeTruthy()
    expect(screen.queryByTestId('category-filter-check-visit')).toBeNull()

    fireEvent.click(visitBtn)
    expect(onToggleCategory).toHaveBeenCalledWith('visit')

    fireEvent.click(screen.getByTestId('category-filter-clear'))
    expect(onClearCategories).toHaveBeenCalledTimes(1)
  })
})
