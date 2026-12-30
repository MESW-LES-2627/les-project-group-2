import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { AuthState } from '../actions/auth'

type AuthFieldProps = ComponentProps<'input'> & {
  id: string
  label: string
  icon: LucideIcon
  trailing?: ReactNode
}

export function AuthField({ id, label, icon: Icon, trailing, ...inputProps }: AuthFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-slate-200">{label}</label>
      <div className="relative">
        <Icon aria-hidden="true" className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          {...inputProps}
          id={id}
          className={`w-full rounded-xl border border-white/15 bg-transparent py-3.5 pl-11 ${trailing ? 'pr-11' : 'pr-4'} text-sm text-white placeholder:text-slate-400 outline-none focus:border-white/40`}
        />
        {trailing}
      </div>
    </div>
  )
}

export function AuthBox({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="w-full rounded-2xl bg-slate-800/70 p-8 shadow-2xl backdrop-blur-md sm:p-10">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{description}</p>
      {children}
    </section>
  )
}

export function AuthFeedback({ state }: { state: AuthState }) {
  return (
    <>
      {state?.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-green-400">{state.message}</p>}
    </>
  )
}

export function AuthSubmit({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button type="submit" disabled={pending} className="mt-2 w-full cursor-pointer rounded-xl bg-slate-500/80 py-3.5 text-sm font-semibold transition hover:bg-slate-400/80 disabled:cursor-not-allowed disabled:opacity-50">
      {pending ? pendingLabel : label}
    </button>
  )
}

export function AuthSwitch({ prompt, label, onSwitch }: { prompt: string; label: string; onSwitch: () => void }) {
  return (
    <>
      <div className="flex items-center gap-4 text-xs text-slate-400">
        <div className="h-px flex-1 bg-white/15" />
        or
        <div className="h-px flex-1 bg-white/15" />
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">
        {prompt}{' '}
        <button type="button" onClick={onSwitch} className="cursor-pointer font-medium text-sky-300 hover:underline">{label}</button>
      </p>
    </>
  )
}
