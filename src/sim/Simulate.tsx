import { useState, type ReactNode } from 'react'
import { sfx } from '../sound'
import { Icon } from '../ui'

// A simulation acts out a problem's algorithm on real data (ADR-0019). It's a small state machine: from any
// state, moves() lists the valid next moves (an id for what to tap, a narration line, and the next state).
// The demo replays the first valid move each step; in "your turn" any valid move is accepted, so steps whose
// order doesn't matter (which bucket to fill first) don't have one right answer.
export type Move<S> = { target: string; say: string; next: S }
export type Sim<S, I> = {
  demo: I // walked through step by step
  practice: I // the learner does this one
  start: (input: I) => S
  moves: (s: S) => Move<S>[] // empty when the algorithm is done
  nudge: (s: S, target: string) => string // why a tap isn't a valid move right now
  phase: (s: S) => string // what the learner is doing at this point
  done: (s: S) => string // the answer, in words
  View: (props: { s: S; onTap?: (target: string) => void; hot: string[] }) => ReactNode
}

// A labelled row of the board, and the placeholder for an empty one.
export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="sim-row">
    <small>{label}</small>
    <div className="sim-chips">{children}</div>
  </div>
)
export const Empty = () => <span className="muted">empty</span>

// A tappable token on the board. `used` dims it; `hot` outlines it (the demo's next move).
export function Chip({ id, label, used = false, hot, onTap }: { id: string; label: ReactNode; used?: boolean; hot: string[]; onTap?: (id: string) => void }) {
  return (
    <button data-id={id} className={`sim-chip ${used ? 'used' : ''} ${hot.includes(id) ? 'hot' : ''}`} disabled={!onTap || used} onClick={() => onTap?.(id)}>
      {label}
    </button>
  )
}

export default function Simulate<S, I>({ sim, onDone }: { sim: Sim<S, I>; onDone: () => void }) {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo')
  return (
    <div className="sim">
      <div className="segmented small" role="tablist">
        <button className={mode === 'demo' ? 'on' : ''} onClick={() => setMode('demo')}>
          1. Watch
        </button>
        <button className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>
          2. Your turn
        </button>
      </div>
      {mode === 'demo' ? <Demo sim={sim} onFinish={() => setMode('practice')} /> : <Practice sim={sim} onDone={onDone} />}
    </div>
  )
}

function Demo<S, I>({ sim, onFinish }: { sim: Sim<S, I>; onFinish: () => void }) {
  // Every state of the walkthrough, precomputed so Back is just an index.
  const [states] = useState(() => {
    const out: { s: S; say: string; target?: string }[] = [
      { s: sim.start(sim.demo), say: 'Here is the example. Tap Next to step through it.' },
    ]
    for (let m = sim.moves(out[0].s); m.length; m = sim.moves(out[out.length - 1].s))
      out.push({ s: m[0].next, say: m[0].say, target: m[0].target })
    return out
  })
  const [i, setI] = useState(0)
  const cur = states[i]
  const last = i === states.length - 1
  const upcoming = states[i + 1]?.target
  return (
    <>
      <p className="sim-phase">{last ? 'Done' : sim.phase(cur.s)}</p>
      <sim.View s={cur.s} hot={upcoming ? [upcoming] : []} />
      <p className="sim-say">{last ? sim.done(cur.s) : cur.say}</p>
      <div className="actions">
        <button className="btn tinted" disabled={i === 0} onClick={() => setI(i - 1)}>
          Back
        </button>
        {last ? (
          <button className="btn filled" onClick={onFinish}>
            Your turn
          </button>
        ) : (
          <button className="btn filled" onClick={() => setI(i + 1)}>
            Next
          </button>
        )}
        <small className="muted">
          Step {i + 1} of {states.length}
        </small>
      </div>
    </>
  )
}

function Practice<S, I>({ sim, onDone }: { sim: Sim<S, I>; onDone: () => void }) {
  const [s, setS] = useState(() => sim.start(sim.practice))
  const [say, setSay] = useState<{ text: string; ok: boolean }>({ text: 'Your turn: do each step yourself.', ok: true })
  const moves = sim.moves(s)
  const finished = moves.length === 0

  const tap = (target: string) => {
    const m = moves.find(x => x.target === target)
    if (!m) {
      sfx.wrong()
      return setSay({ text: sim.nudge(s, target), ok: false })
    }
    setS(m.next)
    setSay({ text: m.say, ok: true })
    if (sim.moves(m.next).length === 0) {
      sfx.solve()
      onDone()
    } else sfx.right()
  }

  return (
    <>
      <p className="sim-phase">{finished ? 'Done' : sim.phase(s)}</p>
      <sim.View s={s} onTap={finished ? undefined : tap} hot={[]} />
      <p className={`sim-say ${say.ok ? '' : 'nudge'}`}>{finished ? sim.done(s) : say.text}</p>
      {finished && (
        <p className="solved-msg">
          <Icon name="check" size={16} /> You ran the algorithm yourself. +10 XP
        </p>
      )}
    </>
  )
}
