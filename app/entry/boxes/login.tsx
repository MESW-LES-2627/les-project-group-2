import { useState, useActionState } from 'react'
import { Eye, EyeOff, Lock, User } from 'lucide-react'
import { login } from '../actions/auth'
import { AuthBox, AuthFeedback, AuthField, AuthSubmit, AuthSwitch } from './auth-components'

export function LoginBox({ onSwitch, redirectTo }: { onSwitch: () => void; redirectTo?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [result, action, pending] = useActionState(login, null)

  return (
    <AuthBox title="Welcome back!" description="Log in so you can keep on planning your next adventure.">
      <form className="mt-8 flex flex-col gap-4" action={action}>
        {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
        <AuthField id="login-email" label="Email" icon={User} name="email" value={email}
          onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete="email" placeholder="you@example.com" />
        <AuthField id="login-password" label="Password" icon={Lock} name="password" value={password}
          onChange={(event) => setPassword(event.target.value)} type={visible ? 'text' : 'password'} required
          autoComplete="current-password" placeholder="Enter your password"
          trailing={
            <button type="button" onClick={() => setVisible((v) => !v)}
              aria-label={visible ? 'Hide password' : 'Show password'}
              className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white">
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          } />
        <AuthFeedback state={result} />
        <AuthSubmit pending={pending} label="Sign In" pendingLabel="Signing in..." />
        <AuthSwitch prompt="Don't have an account?" label="Sign up" onSwitch={onSwitch} />
      </form>
    </AuthBox>
  )
}
