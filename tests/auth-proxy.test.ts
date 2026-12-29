// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const { createClient, getUser } = vi.hoisted(() => ({ createClient: vi.fn(), getUser: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: createClient }))
import { proxy } from '@/proxy'

describe('authentication proxy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.SUPABASE_URL = 'http://localhost:54321'
    process.env.SUPABASE_KEY = 'test-key'
    createClient.mockReturnValue({ auth: { getUser } })
  })

  it('passes refreshed cookies to the page and browser', async () => {
    getUser.mockImplementationOnce(async () => {
      const options = createClient.mock.calls[0][2]
      options.cookies.setAll([{ name: 'session', value: 'refreshed', options: { path: '/', httpOnly: true } }])
    })
    const request = new NextRequest('http://localhost/dashboard')
    const response = await proxy(request)
    expect(getUser).toHaveBeenCalledOnce()
    expect(request.cookies.get('session')?.value).toBe('refreshed')
    expect(response.cookies.get('session')).toMatchObject({ value: 'refreshed', httpOnly: true })
  })
})
