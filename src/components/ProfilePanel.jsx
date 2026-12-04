import { useAccount } from '../context/AccountContext'

export default function ProfilePanel() {
  const { email, status, online, busy, blocked, signOut } = useAccount()
  const statusLabel = !online ? 'Offline' : status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved to cloud' : 'Not saved'

  return <section className="min-w-0 flex-1 overflow-y-auto p-6 sm:p-10" aria-labelledby="profile-title" style={{ animation: 'slideInLeft 0.25s ease-out forwards' }}>
    <div className="mx-auto w-full max-w-xl">
      <h1 id="profile-title" className="mb-8 text-2xl font-semibold">Profile</h1>
      <div className="rounded-2xl border border-newton-border bg-newton-surface p-6">
        <div className="flex min-w-0 items-center gap-4">
          <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-medium">{email?.[0]?.toUpperCase() || 'N'}</div>
          <div className="min-w-0">
            <p className="mb-1 text-xs text-newton-muted">Signed in as</p>
            <p className="break-all text-sm font-medium">{email}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-newton-border pt-5 text-sm">
          <span className="text-newton-muted">Cloud sync</span>
          <span role="status" aria-live="polite" className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${online && status === 'saved' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {statusLabel}
          </span>
        </div>
      </div>
      <button className="mt-6 rounded-lg border border-newton-border px-5 py-2.5 text-sm text-newton-muted transition-colors hover:bg-newton-surface hover:text-newton-text disabled:opacity-50" disabled={busy || blocked} onClick={signOut}>{busy ? 'Please wait…' : 'Sign out'}</button>
    </div>
  </section>
}
