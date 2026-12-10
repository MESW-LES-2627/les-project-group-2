import { formatCents } from '@/utils/expenses'
import { ACTIVITY_CATEGORIES, type MemberPreference } from '@/utils/member-preferences'
import { MemberPreferencesForm } from './member-preferences-form'

function GroupPreferences({ preferences }: { preferences: MemberPreference[] }) {
  if (preferences.length === 0) {
    return <p className="mt-2 text-sm text-gray-500">No members have shared preferences yet.</p>
  }

  const minimum = Math.min(...preferences.map((preference) => preference.budget_min_cents))
  const maximum = Math.max(...preferences.map((preference) => preference.budget_max_cents))
  const categories = ACTIVITY_CATEGORIES.map(({ value, label }) => ({
    label,
    count: preferences.filter((preference) => preference.activity_categories.includes(value)).length,
  })).filter(({ count }) => count > 0).sort((a, b) => b.count - a.count)

  return (
    <>
      <p className="mt-2 text-sm text-gray-500">{preferences.length} {preferences.length === 1 ? 'member has' : 'members have'} shared preferences.</p>
      <p className="mt-3 text-sm text-gray-700">
        Submitted budgets span <strong>{formatCents(minimum)} – {formatCents(maximum)}</strong>.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Activity choices by member count">
        {categories.map(({ label, count }) => (
          <li key={label} className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-800">
            {label} · {count} {count === 1 ? 'member' : 'members'}
          </li>
        ))}
      </ul>
    </>
  )
}

/**
 * @brief Shows the member's form alongside the trip-wide preference summary.
 * @param props Trip ID, current member ID, and the trip's saved preferences.
 * @return The member preferences section of the trip overview.
 */
export function MemberPreferences({
  tripId,
  currentUserId,
  preferences,
}: {
  tripId: string
  currentUserId: string
  preferences: MemberPreference[] | null
}) {
  return (
    <section aria-labelledby="member-preferences-title" className="mt-8 rounded-3xl bg-white p-7 shadow-sm sm:p-8">
      <h2 id="member-preferences-title" className="text-xl font-bold text-gray-900">Member preferences</h2>
      {preferences === null ? (
        <p role="alert" className="mt-4 text-sm text-red-700">Could not load trip preferences.</p>
      ) : (
        <div className="mt-5 grid items-start gap-6 lg:grid-cols-2">
          <MemberPreferencesForm
            key={`${tripId}:${currentUserId}`}
            tripId={tripId}
            preference={preferences.find(({ user_id }) => user_id === currentUserId)}
          />
          <div>
            <h3 className="font-semibold text-gray-900">Group preferences</h3>
            <GroupPreferences preferences={preferences} />
          </div>
        </div>
      )}
    </section>
  )
}
