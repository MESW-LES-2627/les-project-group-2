import { PIN_CATEGORIES, type PinCategory } from '@/types/map'

type ActivityCategory = Extract<PinCategory, 'visit' | 'activity' | 'food'>

export const ACTIVITY_CATEGORIES = PIN_CATEGORIES.filter(
  (category): category is typeof category & { value: ActivityCategory } =>
    category.value === 'visit' || category.value === 'activity' || category.value === 'food'
)

export type MemberPreference = {
  user_id: string
  budget_min_cents: number
  budget_max_cents: number
  activity_categories: ActivityCategory[]
}

export type PreferenceSaveResult = { error?: string; success?: boolean }

/**
 * @brief Checks whether the value is a supported trip activity preference.
 * @param value Candidate category.
 * @return True for a supported activity category.
 */
export function isActivityCategory(value: unknown): value is ActivityCategory {
  return ACTIVITY_CATEGORIES.some((category) => category.value === value)
}
