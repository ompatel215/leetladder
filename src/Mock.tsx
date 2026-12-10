import { useEffect, useState } from 'react'
import { SignInButtons } from './Account'
import { joinWaitlist, onWaitlist, syncAvailable, type useSync } from './sync'
import { Icon } from './ui'

// AI interviews launch as a paid tier on LeetLadder's own API key (ADR-0015); until then this is a waitlist,
// which also measures demand. Waitlist rows: supabase/migrations/20261207000000_waitlist_feedback.sql.

const STEPS = [
  ['Get a problem', 'One you haven’t solved yet, from patterns you’ve practiced. A 45-minute clock starts.'],
  ['Clarify', 'The AI interviewer presents the problem. Ask about edge cases and input sizes, like a real interview.'],
  ['Explain your approach first', 'Talk through your plan and its complexity before coding. Expect “can you do better?”'],
  ['Code it', 'No hints and no solution. Submit when ready; the interviewer sees your code and the test results.'],
  ['Follow-ups', '“How would you test this?” “What if the input doesn’t fit in memory?”'],
  ['Scorecard', 'Problem solving, communication, code quality and testing, plus what to practice next.'],
]

export default function Mock({ sync }: { sync: ReturnType<typeof useSync> }) {
  const signedIn = sync.status === 'synced' || sync.status === 'syncing' || sync.status === 'error'
  const [joined, setJoined] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (signedIn) onWaitlist().then(setJoined)
  }, [signedIn])

  const join = async () => {
    setBusy(true)
    setJoined(await joinWaitlist())
    setBusy(false)
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>
          Mock Interview <span className="pill orange">Coming soon</span>
        </h1>
      </header>
      <div className="card hero">
        <small className="eyebrow">The finish line</small>
        <h2>Practice the real thing</h2>
        <p className="muted">
          An AI interviewer that presents a problem you haven't seen, pushes back on your approach, watches your code
          run, and gives you a scorecard. Like a real coding interview, whenever you want one.
        </p>
        {!syncAvailable ? null : !signedIn ? (
          <>
            <p className="muted">Sign in to join the waitlist. We'll email you when it launches, with a free interview to try.</p>
            <SignInButtons />
          </>
        ) : joined ? (
          <p className="waitlist-done">
            <Icon name="check" size={18} /> You're on the list. We'll email {sync.email ?? 'you'} when it launches.
          </p>
        ) : (
          <button className="cta" disabled={busy || joined === null} onClick={join}>
            <Icon name="mic" size={18} /> {busy ? 'Joining…' : 'Join the waitlist'}
          </button>
        )}
      </div>

      <h3 className="section-title">How it works</h3>
      <ol className="list steps">
        {STEPS.map(([title, desc], i) => (
          <li key={title} className="row">
            <span className="row-icon accent">{i + 1}</span>
            <span className="grow">
              <b>{title}</b>
              <small>{desc}</small>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
