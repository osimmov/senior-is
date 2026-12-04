import { useEffect, useRef, useState } from 'react'
import { supabase, loadWorkspace, saveWorkspace } from '../utils/supabase'
import { createAccountStore, setAccountStorage } from '../utils/accountStorage'
import { AccountContext } from '../context/AccountContext'

const buttonClass = 'rounded-lg bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50'
const inputClass = 'w-full rounded-lg border border-white/20 bg-white/5 px-3 py-3 text-white'

function AccountPage({ children }) {
  return <main className="flex min-h-full items-center justify-center p-6">
    <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-7">
      <h1 className="mb-2 text-2xl font-semibold">Newton</h1>{children}
    </section>
  </main>
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = sentTo
        ? await supabase.auth.verifyOtp({ email: sentTo, token: token.trim(), type: 'email' })
        : await supabase.auth.signInWithOtp({ email: email.trim(), options: {
          shouldCreateUser: true, emailRedirectTo: window.location.origin,
        } })
      if (result.error) throw result.error
      if (!sentTo) setSentTo(email.trim())
    } catch (cause) { setError(cause.message || 'Could not sign in. Please try again.') }
    finally { setBusy(false) }
  }
  return <AccountPage>
    <p className="mb-6 text-sm text-white/65">Sign in or create an account to save your plans across devices. Your tasks are private to your account.</p>
    <form onSubmit={submit} className="space-y-4">
      {!sentTo ? <label className="block text-sm">Email address
        <input className={`${inputClass} mt-2`} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
      </label> : <>
        <p className="text-sm">Check {sentTo} for a sign-in link or code.</p>
        <label className="block text-sm">Email code
          <input className={`${inputClass} mt-2`} inputMode="numeric" autoComplete="one-time-code" required value={token} onChange={e => setToken(e.target.value)} />
        </label>
      </>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button className={buttonClass} disabled={busy}>{busy ? 'Please wait…' : sentTo ? 'Verify code' : 'Continue with email'}</button>
      {sentTo && <button className="ml-3 text-sm underline" type="button" disabled={busy} onClick={() => { setSentTo(''); setToken(''); setError('') }}>Use another email / resend</button>}
    </form>
  </AccountPage>
}

function downloadData(store) {
  const blob = new Blob([JSON.stringify({ format: 'newton-workspace-v1', data: store.exportData() }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `newton-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function CloudWorkspace({ session, children }) {
  const storeRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [sync, setSync] = useState({ status: 'saved', error: null })
  const [online, setOnline] = useState(navigator.onLine)
  const [remoteChanged, setRemoteChanged] = useState(false)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    loadWorkspace().then(initial => {
      if (cancelled) return
      const store = createAccountStore({ initial, save: saveWorkspace, onChange: setSync })
      storeRef.current = store
      setAccountStorage(store)
                                                                                        
      store.setItem('newton_user', session.user.email || session.user.id)
      setLoading(false)
    }).catch(error => {
      if (!cancelled) { setLoadError(error.message || 'Unable to load your plans.'); setLoading(false) }
    })
    return () => {
      cancelled = true
      storeRef.current?.dispose()
      storeRef.current = null
                                                                           
      setAccountStorage({ getItem: () => null, setItem: () => {} })
    }
  }, [session.user.id, attempt])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    const beforeUnload = event => {
      if (storeRef.current?.dirty) { event.preventDefault(); event.returnValue = '' }
    }
    let cancelled = false
    const checkRemote = async () => {
      const store = storeRef.current
      if (!store || store.dirty || !navigator.onLine) return
      try {
        const latest = await loadWorkspace()
        if (!cancelled && storeRef.current === store && latest.revision !== store.revision) setRemoteChanged(true)
      } catch {                                                                     }
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener('focus', checkRemote)
    return () => {
      cancelled = true
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeunload', beforeUnload)
      window.removeEventListener('focus', checkRemote)
    }
  }, [])

  async function signOut() {
    setBusy(true)
    setActionError('')
    try {
      await storeRef.current?.flush()
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch (error) { setActionError(error.message || 'Sign-out failed. Your unsaved work is still open.') }
    finally { setBusy(false) }
  }
  async function retrySave() {
    setActionError('')
    try { await storeRef.current.flush() }
    catch {                                         }
  }
  function reload() {
    if (storeRef.current?.dirty && !window.confirm('Discard unsaved changes and load the cloud version? Download a copy first if you want to keep them.')) return
    window.location.reload()
  }

  if (loading) return <AccountPage><p role="status">Loading your plans…</p></AccountPage>
  if (loadError) return <AccountPage>
    <p role="alert" className="my-4 text-red-300">Could not load your cloud workspace: {loadError}</p>
    <p className="mb-4 text-sm text-white/65">If this is the first setup, apply the Newton database migration in Supabase first.</p>
    <button className={buttonClass} onClick={() => setAttempt(v => v + 1)}>Retry</button>
    <button className="ml-4 text-sm underline" onClick={signOut} disabled={busy}>Sign out</button>
    {actionError && <p role="alert">{actionError}</p>}
  </AccountPage>

  const blocked = !online || ['error', 'conflict'].includes(sync.status)
  return <AccountContext.Provider value={{ email: session.user.email, status: sync.status, online, busy, blocked, signOut }}>
    <div className="cloud-app flex h-full min-h-0 flex-col">
    {(remoteChanged || actionError) && <div role="status" className="z-50 bg-amber-950 px-4 py-2 text-sm">
      {actionError || 'Changes are available from another tab or device.'}
      {remoteChanged && <button className="ml-3 underline" onClick={reload}>Load latest</button>}
    </div>}
    <div className="relative min-h-0 flex-1">
      <div className="h-full" inert={blocked || busy ? '' : undefined}>{children}</div>
      {blocked && <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/65 p-6">
        <section className="max-w-lg rounded-xl border border-white/20 bg-newton-charcoal p-6">
          <h2 className="text-lg font-semibold">{!online ? 'You’re offline' : sync.status === 'conflict' ? 'Changes need your attention' : 'Your changes haven’t saved'}</h2>
          <p role="alert" className="my-4 text-sm">{!online ? 'Reconnect to continue. Any unsaved changes remain in this tab.' : sync.error?.message || 'Please retry. Your changes remain in this tab.'}</p>
          <div className="flex flex-wrap gap-3">
            {online && sync.status !== 'conflict' && <button className={buttonClass} onClick={retrySave}>Retry saving</button>}
            <button className="text-sm underline" onClick={() => downloadData(storeRef.current)}>Download a copy</button>
            {sync.status === 'conflict' && <button className="text-sm underline" onClick={reload}>Load cloud version</button>}
          </div>
        </section>
      </div>}
    </div>
  </div>
  </AccountContext.Provider>
}

export default function AccountGate({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!supabase) return
    let active = true
    let receivedEvent = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      receivedEvent = true
      if (active) { setSession(nextSession); setLoading(false); setError('') }
    })
    supabase.auth.getSession().then(({ data, error: cause }) => {
      if (!active || receivedEvent) return
      if (cause) setError(cause.message)
      setSession(data.session)
      setLoading(false)
    }).catch(() => { if (active) { setError('Unable to restore your session. Please reload.'); setLoading(false) } })
    return () => { active = false; subscription.unsubscribe() }
  }, [])
  if (!supabase) return <AccountPage><p>Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your environment, then restart Newton.</p></AccountPage>
  if (loading) return <AccountPage><p role="status">Opening Newton…</p></AccountPage>
  if (error) return <AccountPage><p role="alert">{error}</p><button onClick={() => window.location.reload()} className={buttonClass}>Reload</button></AccountPage>
  if (!session) return <SignIn />
  return <CloudWorkspace key={session.user.id} session={session}>{children}</CloudWorkspace>
}
