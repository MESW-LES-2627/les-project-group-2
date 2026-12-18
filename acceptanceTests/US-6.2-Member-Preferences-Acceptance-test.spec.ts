import { expect, test } from '@playwright/test'
import { setTestSession } from './helpers'

const session = {
  user: { id: 'ana', email: 'ana@example.test' },
  trips: [
    { id: 'weekend', name: 'Weekend trip', organizer_id: 'bruno' },
    { id: 'summer', name: 'Summer trip', organizer_id: 'ana' },
  ],
  members: [
    { user_id: 'ana', display_name: 'Ana', role: 'member' as const },
    { user_id: 'bruno', display_name: 'Bruno', role: 'organizer' as const },
  ],
}

test('US-6.2 saves and updates my preferences for the current trip', async ({ context, page }) => {
  await setTestSession(context, session)
  await page.goto('/trips/weekend')
  const section = page.getByRole('region', { name: 'Member preferences' })
  const minimum = section.getByLabel('Minimum budget (€)')
  const maximum = section.getByLabel('Maximum budget (€)')
  const save = section.getByRole('button', { name: 'Save preferences' })

  await expect(section.getByText('No members have shared preferences yet.')).toBeVisible()
  await minimum.fill('100,50')
  await maximum.fill('90')
  await section.getByRole('checkbox', { name: 'Visit' }).check()
  await save.click()
  await expect(section.getByRole('alert')).toHaveText('Maximum budget must be at least the minimum budget.')

  await maximum.fill('250')
  await save.click()
  await expect(section.getByRole('status')).toHaveText('Preferences saved.')
  await expect(section).toContainText('€100.50 – €250.00')

  await page.reload()
  await expect(minimum).toHaveValue('100.50')
  await expect(maximum).toHaveValue('250.00')
  await expect(section.getByRole('checkbox', { name: 'Visit' })).toBeChecked()

  await maximum.fill('300')
  await section.getByRole('checkbox', { name: 'Food' }).check()
  await save.click()
  await expect(section).toContainText('€100.50 – €300.00')
  await expect(section).toContainText('1 member has shared preferences.')

  await page.goto('/trips/summer')
  await expect(minimum).toHaveValue('')
  await expect(section.getByText('No members have shared preferences yet.')).toBeVisible()
})

test('US-6.2 shows a summary of the group’s preferences on the trip overview', async ({ context, page }) => {
  await setTestSession(context, {
    ...session,
    memberPreferences: [
      { trip_id: 'weekend', user_id: 'bruno', budget_min_cents: 5000, budget_max_cents: 18500, activity_categories: ['food'] },
      { trip_id: 'weekend', user_id: 'ana', budget_min_cents: 10000, budget_max_cents: 21000, activity_categories: ['visit', 'food'] },
      { trip_id: 'summer', user_id: 'ana', budget_min_cents: 100000, budget_max_cents: 300000, activity_categories: ['activity'] },
    ],
  })
  await page.goto('/trips/weekend')
  const section = page.getByRole('region', { name: 'Member preferences' })
  await expect(section.getByRole('heading', { name: 'Group preferences' })).toBeVisible()
  await expect(section.getByText('2 members have shared preferences.')).toBeVisible()
  await expect(section.getByText('€50.00 – €210.00')).toBeVisible()
  await expect(section.getByRole('listitem')).toHaveText(['Food · 2 members', 'Visit · 1 member'])
  await expect(section.getByLabel('Minimum budget (€)')).toHaveValue('100.00')
})
