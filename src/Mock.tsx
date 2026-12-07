import { Suspense, lazy, useState } from 'react'
import { loadProblem, problemById, problems, type Problem } from './data'
import { getKey, setKey } from './interviewer'
import type { Card } from './srs'
import { Icon } from './ui'

// The session screen pulls in the editor and the Anthropic SDK, so it loads only when an interview starts.
const Interview = lazy(() => import('./Interview'))

const STEPS = [
  ['Get a problem', 'Picked from patterns you’ve practiced, one you haven’t solved yet. A 45-minute clock starts.'],
  ['Clarify', 'The AI interviewer presents the problem. Ask about edge cases and input sizes, like a real interview.'],
  ['Explain your approach first', 'Talk through your plan and its complexity before coding. Expect “can you do better?”'],
  ['Code it', 'No hints and no solution. Submit when ready; the interviewer sees your code and the test results.'],
  ['Follow-ups', '“How would you test this?” “What if the input doesn’t fit in memory?”'],
  ['Scorecard', 'Problem solving, communication, code quality and testing, plus what to practice next.'],
]

// Unsolved problems in the patterns you've practiced; Easy ones if you haven't practiced any yet.
function pick(cards: Record<string, Card>) {
  const practiced = new Set(Object.keys(cards).flatMap(id => (cards[id].prior ? [] : [problemById.get(id)?.pattern])))
  const fresh = problems.filter(p => !cards[p.id])
  const pool = practiced.size ? fresh.filter(p => practiced.has(p.pattern)) : fresh.filter(p => p.difficulty === 'Easy')
  const from = pool.length ? pool : problems
  return from[Math.floor(Math.random() * from.length)].id
}

export default function Mock({ cards }: { cards: Record<string, Card> }) {
  const [key, setKeyState] = useState(getKey)
  const [draft, setDraft] = useState('')
  const [session, setSession] = useState<Problem | null>(null)
  const [loading, setLoading] = useState(false)

  if (session)
    return (
      <Suspense>
        <Interview problem={session} apiKey={key} onBack={() => setSession(null)} />
      </Suspense>
    )

  const save = (k: string) => {
    setKey(k)
    setKeyState(k)
    setDraft('')
  }
  const start = async () => {
    setLoading(true)
    const [p] = await Promise.all([loadProblem(pick(cards)), import('./Interview')])
    setLoading(false)
    setSession(p)
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Mock Interview</h1>
      </header>
      <div className="card hero">
        <small className="eyebrow">The finish line</small>
        <h2>Practice the real thing</h2>
        <p className="muted">
          Everything in LeetLadder builds toward this: solving a problem you haven't seen, out loud, against the clock.
        </p>
        <button className="cta" disabled={!key || loading} onClick={start}>
          <Icon name="mic" size={18} /> {loading ? 'Getting a problem…' : 'Start a mock interview'}
        </button>
      </div>

      <h3 className="section-title">AI interviewer</h3>
      {key ? (
        <ul className="list">
          <li className="row">
            <span className="grow">
              <b>Anthropic API key saved</b>
              <small>Stored on this device only, never synced. Interviews are billed to your Anthropic account, usually well under $1 each.</small>
            </span>
            <button className="btn plain" onClick={() => save('')}>Remove</button>
          </li>
        </ul>
      ) : (
        <form
          className="card"
          onSubmit={e => {
            e.preventDefault()
            if (draft.trim()) save(draft.trim())
          }}
        >
          <p className="muted">
            The interviewer runs on Claude with your own Anthropic API key. Create one at{' '}
            <a className="inline-link" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
              console.anthropic.com <Icon name="external" size={14} />
            </a>
            . It’s stored on this device only and sent only to Anthropic. A typical interview costs well under $1.
          </p>
          <div className="key-input">
            <input type="password" autoComplete="off" placeholder="sk-ant-…" value={draft} onChange={e => setDraft(e.target.value)} />
            <button className="btn filled" disabled={!draft.trim()}>Save</button>
          </div>
        </form>
      )}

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
