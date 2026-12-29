'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { savePicture } from '@/app/image_manager/image_lib'

export type AuthState = {
  error?: string
  message?: string
} | null

function resolveRedirectDestination(formData: FormData): string {
  const rawRedirect = formData.get('redirectTo') as string
  return typeof rawRedirect === 'string' && /^\/(?![\/\\])/.test(rawRedirect) && !/[\\\u0000-\u001f]/.test(rawRedirect) ? rawRedirect : '/dashboard'
}

function authErrorMessage(error: { code?: string }, action: 'login' | 'signup'): string {
  if (error.code === 'invalid_credentials') return 'Invalid email or password.'
  if (error.code === 'email_not_confirmed') return 'Please confirm your email before signing in.'
  if (error.code === 'weak_password') return 'Please choose a stronger password.'
  if (error.code === 'over_request_rate_limit' || error.code === 'over_email_send_rate_limit') return 'Too many attempts. Please wait and try again.'
  if (error.code === 'user_already_exists') return 'Unable to create the account. Try signing in instead.'
  return action === 'login' ? 'Unable to sign in. Please check your details and try again.' : 'Unable to sign up. Please check your details and try again.'
}

export async function login(
  prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email')
  const password = formData.get('password')
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return { error: 'Enter your email and password.' }
  }
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) { return { error: authErrorMessage(error, 'login') }}

  const destination = resolveRedirectDestination(formData)

  revalidatePath('/', 'layout')
  revalidatePath('/dashboard')
  redirect(destination)
}

function validateSignupForm(formData: FormData): { error?: string; username: string; email: string; password: string } {
  const password = formData.get('password')
  const passwordConf = formData.get('password_conf')
  const username = formData.get('username')
  const email = formData.get('email')
  const empty = { username: '', email: '', password: '' }

  if (typeof username !== 'string' || !username.trim()) return { ...empty, error: 'Username is required' }
  if (typeof email !== 'string' || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { ...empty, error: 'Enter a valid email address.' }
  }
  if (typeof password !== 'string' || password.length < 6) return { ...empty, error: 'Password must be at least 6 characters.' }
  if (typeof passwordConf !== 'string' || password !== passwordConf) return { ...empty, error: 'Passwords do not match.' }
  return { username: username.trim(), email: email.trim(), password }

}

async function uploadSignupAvatar(
  formData: FormData,
  userId: string,
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<{ error?: string; avatarUrl: string | null }> {
  const profilePic = formData.get('profile_pic') as File | null
  if (!profilePic || profilePic.size === 0) {
    return { avatarUrl: null }
  }

  const uploadRes = await savePicture(formData, userId, 'profile_pics', supabase)
  if (!uploadRes) {
    return { avatarUrl: null }
  }
  if ('error' in uploadRes && uploadRes.error) {
    return { error: uploadRes.error, avatarUrl: null }
  }
  if ('url' in uploadRes && uploadRes.url) {
    return { avatarUrl: uploadRes.url }
  }
  return { avatarUrl: null }
}

function extractUserId(data: { user?: { id: string } | null; session?: { user?: { id: string } } | null }): string {
  if (data.user) {
    return data.user.id
  }
  return data.session?.user?.id ?? ''
}

async function updateProfileAfterSignup(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  username: string,
  avatarUrl: string | null
): Promise<{ error?: string }> {
  const finalUsername = username.trim() || null
  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      username: finalUsername,
      avatar_url: avatarUrl,
    })
    .eq('id', userId)

  if (profileError) {
    return { error: profileError.message }
  }
  return {}
}

export async function signup(
  prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const validation = validateSignupForm(formData)
  if (validation.error) {
    return { error: validation.error }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: validation.email,
    password: validation.password,
    options: {
      data: { username: validation.username.trim() },
    },
  })

  if (error) { return { error: authErrorMessage(error, 'signup') }}

  if (!data?.session) {
    return { message: 'If registration was successful, check your email for confirmation. If you already have an account, sign in.' }
  }

  const userId = extractUserId(data)
  const avatarResult = await uploadSignupAvatar(formData, userId, supabase)
  if (avatarResult.error) {
    return { error: 'Your account was created, but your picture could not be saved. Sign in and update it from your profile.' }
  }

  if (!avatarResult.avatarUrl) {
    revalidatePath('/', 'layout')
    redirect(resolveRedirectDestination(formData))
    return null
  }

  const profileUpdate = await updateProfileAfterSignup(supabase, userId, validation.username, avatarResult.avatarUrl)
  if (profileUpdate.error) {
    return { error: 'Your account was created, but your picture could not be saved. Sign in and update it from your profile.' }
  }

  const destination = resolveRedirectDestination(formData)

  revalidatePath('/', 'layout')
  redirect(destination)
}

export async function logout() {
  const supabase = await createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  redirect('/entry')
}
