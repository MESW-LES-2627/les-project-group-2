'use client'

import { useState, useTransition } from 'react'
import { saveMemberPreferences } from '@/app/trips/actions/member-preferences'
import {
  ACTIVITY_CATEGORIES,
  type MemberPreference,
  type PreferenceSaveResult,
} from '@/utils/member-preferences'

const inputClass = 'mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100'

/**
 * @brief Renders the member's editable preferences for the current trip.
 * @param props The current trip ID and any previously saved member preference.
 * @return The budget and activity form with save feedback.
 */
export function MemberPreferencesForm({
  tripId,
  preference,
}: {
  tripId: string
  preference: MemberPreference | undefined
}) {
  const [result, setResult] = useState<PreferenceSaveResult>({})
  const [isPending, startTransition] = useTransition()

  return (
    <form
      className="rounded-2xl bg-gray-50 p-5"
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        setResult({})
        startTransition(async () => setResult(await saveMemberPreferences(tripId, formData)))
      }}
      onChange={() => setResult({})}
    >
      <h3 className="font-semibold text-gray-900">Your preferences</h3>
      <fieldset disabled={isPending} className="mt-4">
        <legend className="sr-only">Budget and activity preferences</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">
            Minimum budget (€)
            <input name="minimum" inputMode="decimal" required className={inputClass}
              defaultValue={preference && (preference.budget_min_cents / 100).toFixed(2)} />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Maximum budget (€)
            <input name="maximum" inputMode="decimal" required className={inputClass}
              defaultValue={preference && (preference.budget_max_cents / 100).toFixed(2)} />
          </label>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-gray-700">Preferred activities</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {ACTIVITY_CATEGORIES.map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" name="activities" value={value}
                  defaultChecked={preference?.activity_categories.includes(value)}
                  className="size-4 accent-blue-700" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit"
          className="mt-5 rounded-full bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {isPending ? 'Saving…' : 'Save preferences'}
        </button>
      </fieldset>
      {result.error && <p role="alert" className="mt-3 text-sm text-red-700">{result.error}</p>}
      {result.success && <p role="status" className="mt-3 text-sm text-green-700">Preferences saved.</p>}
    </form>
  )
}
