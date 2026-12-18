import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemberPreferences } from '@/app/trips/[id]/member-preferences'
import { saveMemberPreferences } from '@/app/trips/actions/member-preferences'

vi.mock('@/app/trips/actions/member-preferences', () => ({ saveMemberPreferences: vi.fn() }))

const participant = {
  user_id: 'ana',
  budget_min_cents: 5000,
  budget_max_cents: 15000,
  activity_categories: ['food' as const],
}

describe('Member preferences on the trip overview', () => {
  afterEach(() => {
    cleanup()
    vi.resetAllMocks()
  })

  it('prefills only my preferences and summarizes all submitted preferences', () => {
    render(<MemberPreferences tripId="weekend" currentUserId="ana" preferences={[
      participant,
      { ...participant, user_id: 'bruno', budget_min_cents: 2500, activity_categories: ['food', 'visit'] },
    ]} />)
    expect(screen.getByLabelText('Minimum budget (€)')).toHaveValue('50.00')
    expect(screen.getByRole('checkbox', { name: 'Food' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Visit' })).not.toBeChecked()
    expect(screen.getByText('€25.00 – €150.00')).toBeVisible()
    expect(screen.getAllByRole('listitem').map((item) => item.textContent))
      .toEqual(['Food · 2 members', 'Visit · 1 member'])
  })

  it('retains the input on a failed save and reports a subsequent success', async () => {
    vi.mocked(saveMemberPreferences)
      .mockResolvedValueOnce({ error: 'Could not save your preferences. Please try again.' })
      .mockResolvedValueOnce({ success: true })
    render(<MemberPreferences tripId="weekend" currentUserId="ana" preferences={[]} />)
    expect(screen.getByText('No members have shared preferences yet.')).toBeVisible()

    const minimum = screen.getByLabelText('Minimum budget (€)')
    fireEvent.change(minimum, { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Maximum budget (€)'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Visit' }))

    const save = screen.getByRole('button', { name: 'Save preferences' })
    fireEvent.click(save)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your preferences.')
    expect(minimum).toHaveValue('10')
    expect(vi.mocked(saveMemberPreferences).mock.calls[0][0]).toBe('weekend')
    expect(vi.mocked(saveMemberPreferences).mock.calls[0][1].getAll('activities')).toEqual(['visit'])

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save preferences' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Preferences saved.')
  })

  it('shows a loading failure without presenting a blank editable form', () => {
    render(<MemberPreferences tripId="weekend" currentUserId="ana" preferences={null} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load trip preferences.')
    expect(screen.queryByRole('button', { name: 'Save preferences' })).toBeNull()
  })
})
