'use server'

import { revalidatePath } from 'next/cache'
import { parseAmountToCents } from '@/utils/expenses'
import { isActivityCategory, type PreferenceSaveResult } from '@/utils/member-preferences'
import { createClient } from '@/utils/supabase/server'

const MAX_BUDGET_CENTS = 2_147_483_647

function parseBudget(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string') return null
  const cents = parseAmountToCents(value)
  return cents !== null && cents <= MAX_BUDGET_CENTS ? cents : null
}

/**
 * @brief Saves the authenticated member's budget range and activities for one trip.
 * @param tripId The trip the preferences apply to.
 * @param formData The submitted euro amounts and activity categories.
 * @return A success flag or a message explaining why the save failed.
 */
export async function saveMemberPreferences(
  tripId: string,
  formData: FormData
): Promise<PreferenceSaveResult> {
  const budgetMin = parseBudget(formData.get('minimum'))
  const budgetMax = parseBudget(formData.get('maximum'))
  if (budgetMin === null || budgetMax === null) {
    return { error: 'Enter two non-negative amounts up to €21,474,836.47 with at most two decimals.' }
  }
  if (budgetMin > budgetMax) {
    return { error: 'Maximum budget must be at least the minimum budget.' }
  }

  const categories = formData.getAll('activities')
  if (categories.length === 0 || !categories.every(isActivityCategory)) {
    return { error: 'Choose at least one of the listed activity categories.' }
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'Authentication required.' }

  // Row-level security checks current trip membership and ownership atomically.
  const { error } = await supabase.from('trip_member_preferences').upsert({
    trip_id: tripId,
    user_id: user.id,
    budget_min_cents: budgetMin,
    budget_max_cents: budgetMax,
    activity_categories: [...new Set(categories)],
  }, { onConflict: 'trip_id,user_id' })

  if (error) {
    if (error.code === '42501') return { error: 'Only trip members can save their preferences.' }
    console.error('Error saving member preferences:', error)
    return { error: 'Could not save your preferences. Please try again.' }
  }

  revalidatePath(`/trips/${tripId}`)
  return { success: true }
}
