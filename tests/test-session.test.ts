import { describe, expect, it, vi } from 'vitest'
import { buildTestSupabaseClient, type PlanitTestSession } from '@/utils/supabase/test-session'

function createClient(session: PlanitTestSession, syncCookie: () => void) {
  return buildTestSupabaseClient(session, { set: syncCookie })
}

function makeSession(overrides: Partial<PlanitTestSession> = {}): PlanitTestSession {
  return {
    user: { id: 'u-1', email: 'org@planit.app' },
    profile: { username: 'Org' },
    trips: [
      { id: 't-1', name: 'Trip 1', organizer_id: 'u-1', invite_code: 'INV1' },
    ],
    members: [
      { user_id: 'u-1', email: 'org@planit.app', display_name: 'Org', role: 'organizer' },
      { user_id: 'u-2', email: 'mem@planit.app', display_name: 'Mem', role: 'member' },
    ],
    windows: [
      { id: 'w-1', trip_id: 't-1', start_date: '2026-06-01', end_date: '2026-06-05' },
    ],
    availabilities: [],
    expenses: [],
    pins: [
      {
        id: 'p-1',
        trip_id: 't-1',
        name: 'Belém',
        category: 'visit',
        lat: 38.69,
        lng: -9.21,
        proposed_by: 'u-1',
        is_confirmed: false,
      },
    ],
    pinVotes: [
      { id: 'v-1', pin_id: 'p-1', user_id: 'u-1', user_email: 'org@planit.app' },
    ],
    ...overrides,
  }
}

describe('buildTestSupabaseClient', () => {
  it('supports auth, storage, and profile queries', async () => {
    const syncCookie = vi.fn()
    const session = makeSession()
    const client = createClient(session, syncCookie)

    const { data: authData } = await client.auth.getUser()
    expect(authData.user?.id).toBe('u-1')
    await client.auth.signInWithPassword({ email: 'org@planit.app', password: 'pw' })
    await client.auth.signUp({ email: 'new@planit.app', password: 'pw' })
    await client.auth.signOut()

    const profileSingle = await client.from('profiles').select('*').eq('id', 'u-1').single()
    expect(profileSingle.data).toMatchObject({ username: 'Org' })

    await client.from('profiles').update({ username: 'Org2' }).eq('id', 'u-1')
    expect(session.profile?.username).toBe('Org2')

    const upload = await client.storage.from('avatars').upload('a.png', new Blob())
    expect(upload.data).toEqual({ path: 'avatar.png' })
    expect(client.storage.from('avatars').getPublicUrl('a.png').data.publicUrl).toBe('/avatar.png')
    await client.storage.from('avatars').remove(['a.png'])
  })

  it('supports trips insert, update, single, and maybeSingle', async () => {
    const syncCookie = vi.fn()
    const session = makeSession()
    const client = createClient(session, syncCookie)

    const inserted = await client
      .from('trips')
      .insert({ name: 'Trip 2', organizer_id: 'u-1' })
      .select()
      .single()
    expect(inserted.data).toMatchObject({ name: 'Trip 2' })

    await client.from('trips').update({ name: 'Trip 1 Updated' }).eq('id', 't-1')
    const fetchedSingle = await client.from('trips').select('*').eq('id', 't-1').order('name').single()
    expect(fetchedSingle.data).toMatchObject({ name: 'Trip 1 Updated' })
    const fetched = await client.from('trips').select('*').eq('id', 't-1').maybeSingle()
    expect(fetched.data).toMatchObject({ name: 'Trip 1 Updated' })
  })

  it('supports pins insert, select, update, maybeSingle, single, and delete', async () => {
    const syncCookie = vi.fn()
    const client = createClient(makeSession(), syncCookie)

    const inserted = await client
      .from('pins')
      .insert({ trip_id: 't-1', name: 'Sintra', category: 'visit', lat: 38.8, lng: -9.3, proposed_by: 'u-1' })
      .select()
      .single()
    expect(inserted.data).toMatchObject({ name: 'Sintra', pin_votes: [] })

    const updated = await client
      .from('pins')
      .update({ is_confirmed: true })
      .eq('id', 'p-1')
      .select()
      .maybeSingle()
    expect(updated.data).toMatchObject({ id: 'p-1', is_confirmed: true })

    const list = await client
      .from('pins')
      .select('*')
      .eq('trip_id', 't-1')
      .limit(10)
      .in('id', ['p-1'])
      .neq('id', 'none')
      .range(0, 5)
    expect(Array.isArray(list.data)).toBe(true)
    expect((list.data as unknown[]).length).toBe(2)

    const singlePin = await client.from('pins').select('*').eq('id', 'p-1').single()
    expect(singlePin.data).toMatchObject({ id: 'p-1' })

    await client.from('pins').delete().eq('id', 'p-1')
    const afterDelete = await client.from('pins').select('*').eq('id', 'p-1').maybeSingle()
    expect(afterDelete.data).toBeNull()
  })

  it('supports notification unread-count and paginated queries', async () => {
    const client = createClient(makeSession(), vi.fn())

    const notifications = await client
      .from('trip_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .range(0, 30)
    const unread = await client
      .from('trip_notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null)

    expect(notifications.data).toEqual([])
    expect(unread.data).toEqual([])
  })

  it('supports pin_votes insert, update, maybeSingle, select, and delete', async () => {
    const syncCookie = vi.fn()
    const client = createClient(makeSession(), syncCookie)

    await client
      .from('pin_votes')
      .insert({ pin_id: 'p-1', user_id: 'u-2', user_email: 'mem@planit.app' })

    await client.from('pin_votes').update({ user_email: 'updated@planit.app' }).eq('id', 'v-1')

    const singleVote = await client.from('pin_votes').select('*').eq('id', 'v-1').maybeSingle()
    expect(singleVote.data).toMatchObject({ id: 'v-1', user_email: 'updated@planit.app' })

    const votes = await client.from('pin_votes').select('*').eq('pin_id', 'p-1')
    expect((votes.data as unknown[]).length).toBe(2)

    await client.from('pin_votes').delete().eq('id', 'v-1')
    const remaining = await client.from('pin_votes').select('*').eq('pin_id', 'p-1')
    expect((remaining.data as unknown[]).length).toBe(1)
  })

  it('supports trip_date_windows, trip_members, and trip_availability queries', async () => {
    const syncCookie = vi.fn()
    const session = makeSession()
    const client = createClient(session, syncCookie)

    await client
      .from('trip_date_windows')
      .insert({ trip_id: 't-1', start_date: '2026-07-01', end_date: '2026-07-03' })

    const win = await client.from('trip_date_windows').select('*').eq('id', 'w-1').single()
    expect(win.data).toMatchObject({ id: 'w-1' })

    const delWin = await client.from('trip_date_windows').delete().eq('id', 'w-1').maybeSingle()
    expect(delWin.data).toMatchObject({ id: 'w-1' })
    await client.from('trip_date_windows').delete().eq('id', 'w-2')

    await client.from('trip_members').insert({ trip_id: 't-1', user_id: 'u-3', role: 'member' })

    const memSingle = await client.from('trip_members').select('*').eq('user_id', 'u-1').single()
    expect(memSingle.data).toMatchObject({ user_id: 'u-1' })

    const mem = await client.from('trip_members').select('*').eq('user_id', 'u-2').maybeSingle()
    expect(mem.data).toMatchObject({ user_id: 'u-2' })

    const delMem = await client.from('trip_members').delete().eq('user_id', 'u-2').maybeSingle()
    expect(delMem.data).toMatchObject({ user_id: 'u-2' })
    await client.from('trip_members').delete().eq('user_id', 'u-3')

    await client.from('trip_availability').upsert([
      { trip_id: 't-1', user_id: 'u-1', day: '2026-06-01', status: 'available' },
    ])
    expect(session.availabilities?.length).toBe(1)
  })

  it('supports RPC handlers for members, lock/unlock, and promote', async () => {
    const syncCookie = vi.fn()
    const session = makeSession()
    const client = createClient(session, syncCookie)

    const membersRes = await client.rpc('get_trip_members', { p_trip_id: 't-1' })
    expect((membersRes.data as unknown[]).length).toBe(2)

    await client.rpc('lock_trip_dates', { p_start: '2026-12-01', p_end: '2026-12-05' })
    expect(session.trips?.[0].state).toBe('Dates locked')
    expect(session.itineraryDays?.length).toBe(5)

    await client.rpc('unlock_trip_dates')
    expect(session.trips?.[0].state).toBe('Planning')
    expect(session.itineraryDays?.length).toBe(0)

    await client.rpc('promote_to_organizer', { p_trip_id: 't-1', p_new_organizer_id: 'u-2' })
    expect(session.trips?.[0].organizer_id).toBe('u-2')
    expect(session.members?.find((m) => m.user_id === 'u-2')?.role).toBe('organizer')

    const unknown = await client.rpc('unknown_rpc')
    expect(unknown).toEqual({ data: null, error: null })
  })

  it('supports RPC handlers for saving, updating, and deleting expenses', async () => {
    const syncCookie = vi.fn()
    const session = makeSession()
    const client = createClient(session, syncCookie)

    await client.rpc('save_trip_expense', {
      p_trip_id: 't-1',
      p_description: 'Dinner',
      p_amount: 50,
      p_paid_by: 'u-1',
      p_split_between: ['u-1', 'u-2'],
    })
    expect(session.expenses).toHaveLength(1)
    const expId = session.expenses![0].id
    await client.rpc('save_trip_expense', {
      p_expense_id: expId,
      p_trip_id: 't-1',
      p_description: 'Dinner Updated',
      p_amount: 60,
      p_paid_by: 'u-1',
      p_split_between: ['u-1', 'u-2'],
    })
    expect(session.expenses![0].description).toBe('Dinner Updated')
    await client.rpc('delete_trip_expense', { p_expense_id: expId })
    expect(session.expenses).toHaveLength(0)
  })

  it('supports RPC handlers for marking, confirming and rejecting settlement payments', async () => {
    const syncCookie = vi.fn()
    const session = makeSession({ user: { id: 'u-2', email: 'mem@planit.app' } })
    const client = createClient(session, syncCookie)
    const mark = (to: string) =>
      client.rpc('mark_settlement_paid', { p_trip_id: 't-1', p_to_user: to, p_amount_cents: 1000 })

    expect(await mark('u-2')).toMatchObject({ error: { message: 'Choose another member to pay.' } })
    expect(await mark('u-1')).toEqual({ data: null, error: null })
    expect(session.settlementPayments).toMatchObject([{ from_user: 'u-2', to_user: 'u-1', status: 'pending' }])
    expect(await mark('u-1')).toMatchObject({
      error: { message: 'This payment is already waiting for confirmation.' },
    })

    const paymentId = session.settlementPayments![0].id
    const respond = (confirm: boolean) =>
      client.rpc('respond_to_settlement_payment', { p_payment_id: paymentId, p_confirm: confirm })
    expect(await respond(true)).toMatchObject({
      error: { message: 'Only the receiver can confirm or reject this payment.' },
    })

    session.user = { id: 'u-1', email: 'org@planit.app' }
    const receiver = createClient(session, syncCookie)
    const answer = (confirm: boolean, id = paymentId) =>
      receiver.rpc('respond_to_settlement_payment', { p_payment_id: id, p_confirm: confirm })
    expect(await answer(true, 'missing')).toMatchObject({ error: { message: 'The payment does not exist.' } })
    expect(await answer(true)).toEqual({ data: null, error: null })
    expect(session.settlementPayments![0].status).toBe('confirmed')
    expect(await answer(false)).toMatchObject({
      error: { message: 'This payment is not waiting for confirmation.' },
    })

    await client.rpc('mark_settlement_paid', { p_trip_id: 't-1', p_to_user: 'u-1', p_amount_cents: 500 })
    const second = session.settlementPayments![1].id
    expect(await answer(false, second)).toEqual({ data: null, error: null })
    expect(session.settlementPayments).toHaveLength(1)
    expect((await client.from('settlement_payments').select('*')).data).toHaveLength(1)
  })

  it('stores the custom shares of an expense when they are given', async () => {
    const session = makeSession()
    const client = createClient(session, vi.fn())

    await client.rpc('save_trip_expense', {
      p_trip_id: 't-1',
      p_description: 'Dinner',
      p_amount_cents: 1000,
      p_paid_by: 'u-1',
      p_participants: ['u-1', 'u-2'],
      p_shares: { 'u-1': 700, 'u-2': 300 },
    })

    expect(session.expenses?.[0].trip_expense_participants).toEqual([
      { user_id: 'u-1', share_cents: 700 },
      { user_id: 'u-2', share_cents: 300 },
    ])
  })
})
