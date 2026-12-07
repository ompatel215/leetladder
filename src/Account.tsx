import { signIn, type useSync } from './sync'

type Sync = ReturnType<typeof useSync>

// Signing in and signing up are the same step: the first sign-in creates the account.
export function SignInButtons() {
  return (
    <div className="signin">
      <button className="btn tinted" onClick={() => signIn('google')}>Continue with Google</button>
      <button className="btn tinted" onClick={() => signIn('github')}>Continue with GitHub</button>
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
        <a className="inline-link" href="/privacy.html">Privacy</a>
      </p>
    </>
  )
}
