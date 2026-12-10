import { useState } from 'react'
import { sendFeedback, signIn, syncAvailable, type useSync } from './sync'

type Sync = ReturnType<typeof useSync>

// Google's standard "G" mark, as its sign-in branding guidelines require.
const GoogleG = () => (
  <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

// Signing in and signing up are the same step: the first sign-in creates the account.
export function SignInButtons() {
  return (
    <div className="signin">
      <button className="google-btn" onClick={() => signIn('google')}>
        <GoogleG />
        Sign in with Google
      </button>
    </div>
  )
}

// Shown on Today once there's progress worth saving.
export function SyncNudge({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="card">
      <h3>Save your progress across devices</h3>
      <p className="muted">Sign in or sign up, free. Your progress also stays on this device either way.</p>
      <SignInButtons />
      <button className="btn plain wide" onClick={onDismiss}>Not now</button>
    </div>
  )
}

const STATUS = {
  syncing: 'Syncing…',
  synced: 'Progress is saved to your account',
  error: 'Couldn’t sync. It will retry when you make progress or come back to this tab.',
}

export function AccountSection({ sync }: { sync: Sync }) {
  if (sync.status === 'off') return null
  return (
    <>
      <h3 className="section-title">Account</h3>
      {sync.status === 'signed-out' ? (
        <div className="card">
          <p className="muted">
            Sign in or sign up to save your progress and pick up on any device. Without an account, progress stays on this device only.
          </p>
          <SignInButtons />
        </div>
      ) : (
        <ul className="list">
          <li className="row">
            <span className="grow">
              <b>{sync.email ?? 'Signed in'}</b>
              <small>{STATUS[sync.status]}</small>
            </span>
            <button className="btn plain" onClick={sync.signOut}>Sign out</button>
          </li>
          <li className="row">
            <span className="grow">
              <b>Delete cloud copy</b>
              <small>Removes your progress from our servers and signs you out. This device keeps its copy.</small>
            </span>
            <button className="btn plain" onClick={() => confirm('Delete your progress from the cloud?') && sync.deleteCloud()}>
              Delete
            </button>
          </li>
        </ul>
      )}
      <p className="muted list-note">
        <a className="inline-link" href="/privacy.html">Privacy</a> · <a className="inline-link" href="/terms.html">Terms</a> ·{' '}
        <FeedbackButton page="progress" className="inline-link" />
      </p>
    </>
  )
}

// A small sheet for bug reports and ideas; page says where it was sent from (a tab or a problem id).
export function FeedbackButton({ page, className = 'btn plain', label = 'Send feedback' }: { page: string; className?: string; label?: string }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  if (!syncAvailable) return null
  const close = () => {
    setOpen(false)
    if (state === 'sent') {
      setText('')
      setState('idle')
    }
  }
  const send = async () => {
    setState('sending')
    setState((await sendFeedback(text.trim(), page)) ? 'sent' : 'error')
  }
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="backdrop" onClick={close}>
          <div className="sheet feedback" role="dialog" aria-label="Send feedback" onClick={e => e.stopPropagation()}>
            <h2>Send feedback</h2>
            {state === 'sent' ? (
              <>
                <p className="muted">Thanks! Every message gets read.</p>
                <button className="cta" onClick={close}>Done</button>
              </>
            ) : (
              <>
                <p className="muted">Something broken, confusing, or missing? Tell us. No email needed.</p>
                <textarea value={text} rows={5} maxLength={4000} placeholder="What happened, or what would make this better?" onChange={e => setText(e.target.value)} />
                {state === 'error' && <p className="muted">Couldn’t send. Check your connection and try again.</p>}
                <button className="cta" disabled={!text.trim() || state === 'sending'} onClick={send}>
                  {state === 'sending' ? 'Sending…' : 'Send'}
                </button>
                <button className="btn plain wide" onClick={close}>Cancel</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
