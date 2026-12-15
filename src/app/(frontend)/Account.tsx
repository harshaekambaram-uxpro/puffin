'use client'
import { useState, useEffect, useRef } from 'react'
import { X, Eye, EyeOff } from 'lucide-react'
import type { Project } from '@/lib/typeface'
export type Designer = { id: string; name: string; studio: string; email: string }
export type Workspace = { user: Designer | null; projects: Project[] }
export async function request(body?: object) {
  const response = await fetch(
    '/workspace',
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-puffin': 'studio' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Cannot reach Puffin. Please try again.')
  return result
}
export function Account({
  user,
  onChange,
  busy,
}: {
  user: Designer | null
  onChange: (workspace: Workspace) => void
  busy: boolean
}) {
  const [mode, setMode] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [visible, setVisible] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const signup = mode === 'signup'
  function open(next: string) {
    setError('')
    setMode(next)
    setVisible(false)
    dialog.current?.showModal()
  }
  async function submit(action: string, form?: FormData) {
    setPending(true)
    setError('')
    try {
      await request({
        action,
        ...(action === 'profile' ? { account: user?.id } : {}),
        ...Object.fromEntries(form ?? []),
      })
      const data: Workspace = await request()
      if (action !== 'logout' && !data.user)
        throw new Error('Allow cookies, then log in to access your workspace.')
      onChange(data)
      dialog.current?.close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please retry.')
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      {user ? (
        <button className="avatar" aria-label="Your account" onClick={() => open('profile')}>
          {user.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()}
        </button>
      ) : (
        <>
          <button className="px-2 text-sm font-medium" onClick={() => open('login')}>
            Log in
          </button>
          <button className="primary text-sm" onClick={() => open('signup')}>
            Sign up
          </button>
        </>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="account-title"
        className="m-auto w-[min(420px,92vw)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 text-[var(--text)] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm"
        onCancel={(e) => {
          if (pending) e.preventDefault()
        }}
        onClose={() => setMode('')}
      >
        {mode && (
          <form
            key={mode}
            className="grid gap-4 text-sm"
            onSubmit={(e) => {
              e.preventDefault()
              void submit(mode, new FormData(e.currentTarget))
            }}
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow lilac">Puffin · Typeface studio</span>
              <button
                type="button"
                aria-label="Close"
                className="icon-button"
                disabled={pending}
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <h2 id="account-title" className="text-2xl font-semibold tracking-tight">
                {user ? 'Designer profile' : signup ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1 text-[var(--muted)]">
                {user
                  ? user.email
                  : signup
                    ? 'Save your typefaces across devices.'
                    : 'Log in to your private workspace.'}
              </p>
            </div>
            <fieldset
              disabled={pending}
              className="grid gap-4 [&_label]:grid [&_label]:gap-2 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[var(--border)] [&_input]:bg-[var(--bg)] [&_input]:p-3 [&_input]:outline-[var(--lilac)]"
            >
              {(signup || user) && (
                <>
                  <label>
                    Designer name
                    <input
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={80}
                      defaultValue={user?.name}
                    />
                  </label>
                  <label>
                    Studio (optional)
                    <input
                      name="studio"
                      autoComplete="organization"
                      maxLength={100}
                      defaultValue={user?.studio}
                    />
                  </label>
                </>
              )}
              {!user && (
                <>
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      maxLength={254}
                    />
                  </label>
                  <div className="relative">
                    <label>
                      Password
                      <input
                        name="password"
                        type={visible ? 'text' : 'password'}
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete={signup ? 'new-password' : 'current-password'}
                        placeholder={signup ? 'At least 8 characters' : ''}
                        className="pr-12!"
                      />
                    </label>
                    <button
                      className="absolute right-3 bottom-3.5"
                      type="button"
                      aria-label={visible ? 'Hide password' : 'Show password'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </>
              )}
              {error && (
                <p role="alert" className="text-rose-400">
                  {error}
                </p>
              )}
              <button disabled={busy} className="primary large disabled:opacity-50">
                {pending
                  ? 'Please wait…'
                  : busy
                    ? 'Saving projects…'
                    : user
                      ? 'Save profile'
                      : signup
                        ? 'Create account'
                        : 'Log in'}
              </button>
              {user ? (
                <button type="button" disabled={busy} onClick={() => submit('logout')}>
                  Log out
                </button>
              ) : (
                <button
                  type="button"
                  className="text-[var(--lilac)]"
                  onClick={() => open(signup ? 'login' : 'signup')}
                >
                  {signup ? 'Already registered? Log in' : 'New to Puffin? Sign up'}
                </button>
              )}
            </fieldset>
          </form>
        )}
      </dialog>
    </>
  )
}

export function useSync(user: Designer | null, projects: Project[], initial: Project[]) {
  const saved = useRef(new Map(initial.map((p) => [p.id, p])))
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const dirty =
    !!user &&
    (saved.current.size !== projects.length || projects.some((p) => saved.current.get(p.id) !== p))
  useEffect(() => {
    if (!user || !dirty || error || running) return
    const timer = setTimeout(async () => {
      setRunning(true)
      try {
        const changed = projects.find((p) => saved.current.get(p.id) !== p)
        if (changed) {
          await request({ action: 'save', account: user.id, project: changed })
          saved.current.set(changed.id, changed)
        } else {
          const id = [...saved.current.keys()].find((key) => !projects.some((p) => p.id === key))
          if (id) {
            await request({ action: 'delete', account: user.id, id })
            saved.current.delete(id)
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to save.')
      } finally {
        setRunning(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [projects, user, dirty, error, running])
  useEffect(() => {
    if (!dirty && !running) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, running])
  useEffect(() => {
    if (!user) return
    const timer = setInterval(() => {
      void request({ action: 'refresh' }).catch(() => {})
    }, 3600000)
    return () => clearInterval(timer)
  }, [user])
  return { busy: dirty || running, error, retry: () => setError('') }
}
