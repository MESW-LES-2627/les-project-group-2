'use client'

import { useActionState, useState } from 'react'
import { User, Lock } from 'lucide-react'
import { signup } from '../actions/auth'
import { AuthBox, AuthFeedback, AuthField, AuthSubmit, AuthSwitch } from './auth-components'

export function SignUpBox({ onSwitch, redirectTo }: { onSwitch: () => void; redirectTo?: string }) {
  const [fields, setFields] = useState({ username: '', email: '', password: '', password_conf: '' })
  const [result, action, pending] = useActionState(signup, null)

  return (
    <AuthBox title="Hello new traveller!" description="What should we call you by?">
      <form className="mt-8 flex flex-col gap-4" action={action}>
        {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
        <AuthField id="signup-username" label="Username" icon={User} type="text" name="username"
          value={fields.username} onChange={(event) => setFields({ ...fields, username: event.target.value })}
          placeholder="e.g. Alex" required autoComplete="username" />
        <AuthField id="signup-email" label="Email" icon={User} type="email" name="email"
          value={fields.email} onChange={(event) => setFields({ ...fields, email: event.target.value })}
          placeholder="you@example.com" required autoComplete="email" />
        <p className="text-xs text-slate-300">Password must be at least 6 characters.</p>
        <AuthField id="signup-password" label="Password" icon={Lock} type="password" name="password"
          value={fields.password} onChange={(event) => setFields({ ...fields, password: event.target.value })}
          placeholder="At least 6 characters" required autoComplete="new-password" minLength={6} />
        <AuthField id="signup-password_conf" label="Confirm password" icon={Lock} type="password" name="password_conf"
          value={fields.password_conf} onChange={(event) => setFields({ ...fields, password_conf: event.target.value })}
          placeholder="Re-enter your password" required autoComplete="new-password" />
        <AuthFeedback state={result} />
        <AuthSubmit pending={pending} label="Sign Up" pendingLabel="Signing up..." />
        <AuthSwitch prompt="Already have an account?" label="Login" onSwitch={onSwitch} />
      </form>
    </AuthBox>
  )
}
