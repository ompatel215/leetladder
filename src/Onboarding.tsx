import { useState, type ReactNode } from 'react'
import { LISTS, NC250_PENDING, inList, type ListId } from './catalog'
import type { Prior } from './srs'
import type { Experience } from './storage'
import { Icon, Logo } from './ui'

export type Setup = { experience: Experience; path: ListId; newPerDay: number; prior: Record<string, Prior> }

const EXPERIENCE: { id: Experience; title: string; desc: string; path: ListId; pace: number }[] = [
  { id: 'beginner', title: 'Just starting', desc: 'New to LeetCode, or fewer than about 20 problems solved', path: 'starter', pace: 1 },
  { id: 'some', title: 'Some practice', desc: 'Around 20–100 solved and you know the basics', path: 'blind75', pace: 2 },
  { id: 'ready', title: 'Interview prep', desc: '100+ solved, sharpening for interviews', path: 'nc150', pace: 3 },
]
const PATH_DESC: Record<ListId, string> = {
  starter: 'A short, fundamentals-first set. The gentlest start.',
  blind75: 'The classic 75 that cover every core pattern.',
  nc150: 'Blind 75 plus 75 more for depth. The standard prep list.',
  nc250: 'NeetCode 150 plus 100 more for full coverage.',
}
const PACE = [
  { n: 1, title: 'Light', desc: '1 new problem a day · about 15 min' },
  { n: 2, title: 'Steady', desc: '2 new problems a day · about 30 min' },
  { n: 3, title: 'Intense', desc: '3 new problems a day · about 45 min' },
]
const PRIOR_OPTIONS: { v: Prior | 'new'; label: string }[] = [
  { v: 'new', label: 'New' },
  { v: 'shaky', label: 'Shaky' },
  { v: 'cold', label: 'Know it' },
]
const count = (l: ListId) => inList(l).length + (l === 'nc250' ? NC250_PENDING : 0)

export default function Onboarding({ onFinish, signIn }: { onFinish: (s: Setup) => void; signIn?: ReactNode }) {
  const [step, setStep] = useState(0)
  const [exp, setExp] = useState<Experience>('some')
  const [path, setPath] = useState<ListId | 'auto'>('auto')
  const [pace, setPace] = useState<number | null>(null)
  const [prior, setPrior] = useState<Record<string, Prior>>({})
  const profile = EXPERIENCE.find(e => e.id === exp)!
  const chosen = path === 'auto' ? profile.path : path
  const STEPS = 5

  const finish = () => onFinish({ experience: exp, path: chosen, newPerDay: pace ?? profile.pace, prior })
  const mark = (slugs: string[], v: Prior | 'new') =>
    setPrior(p => {
      const next = { ...p }
      for (const s of slugs) {
        if (v === 'new') delete next[s]
        else next[s] = v
      }
      return next
    })

  let body
  if (step === 0)
    body = (
      <>
        <div className="onboarding-logo">
          <Logo size={72} />
        </div>
        <h1>LeetLadder</h1>
        <p className="muted big">Learn each pattern step by step, then keep it with short daily reviews.</p>
        <ul className="list">
          {[
            ['bulb', 'Concept first', 'An interactive lesson before every new pattern'],
            ['play', 'A ladder, not a wall', 'Hints, a walkthrough and a rebuild puzzle when you’re stuck'],
            ['today', 'Reviews that stick', 'Problems come back right before you’d forget them'],
          ].map(([icon, t, d]) => (
            <li key={t} className="row">
              <span className="row-icon accent">
                <Icon name={icon as 'bulb'} size={18} />
              </span>
              <span className="grow">
                <b>{t}</b>
                <small>{d}</small>
              </span>
            </li>
          ))}
        </ul>
        <button className="cta" onClick={() => setStep(1)}>Get started</button>
        {signIn && (
          <div className="onboarding-signin">
            <p className="muted">Already have an account? Sign in to pick up where you left off.</p>
            {signIn}
          </div>
        )}
      </>
    )
  else if (step === 1)
    body = (
      <>
        <h1>How much LeetCode have you done?</h1>
        <div className="choices stack">
          {EXPERIENCE.map(e => (
            <button key={e.id} className={`choice option ${exp === e.id ? 'selected' : ''}`} onClick={() => setExp(e.id)}>
              <b>{e.title}</b>
              <small>{e.desc}</small>
            </button>
          ))}
        </div>
        <button className="cta" onClick={() => setStep(2)}>Continue</button>
      </>
    )
  else if (step === 2)
    body = (
      <>
        <h1>Choose your path</h1>
        <p className="muted">New problems come from this list, in order. You can change it anytime in Settings.</p>
        <div className="choices stack">
          <button className={`choice option ${path === 'auto' ? 'selected' : ''}`} onClick={() => setPath('auto')}>
            <b>Pick for me</b>
            <small>
              Based on your experience: {LISTS.find(l => l.id === profile.path)!.name} ({count(profile.path)} problems)
            </small>
          </button>
          {LISTS.map(l => (
            <button key={l.id} className={`choice option ${path === l.id ? 'selected' : ''}`} onClick={() => setPath(l.id)}>
              <b>
                {l.name} <span className="muted">· {count(l.id)}</span>
              </b>
              <small>{PATH_DESC[l.id]}</small>
            </button>
          ))}
        </div>
        <button className="cta" onClick={() => setStep(3)}>Continue</button>
      </>
    )
  else if (step === 3) {
    const entries = inList(chosen)
    const categories = [...new Set(entries.map(e => e.category))]
    const known = Object.keys(prior).filter(k => entries.some(e => e.slug === k)).length
    body = (
      <>
        <h1>Already solved some?</h1>
        <p className="muted">
          Mark what you've done before. Nothing is skipped on trust: "Know it" comes back as a check-in in 1–3 weeks, "Shaky" within a few days.
        </p>
        {categories.map((cat, ci) => {
          const rows = entries.filter(e => e.category === cat)
          const slugs = rows.map(e => e.slug)
          return (
            <details key={cat} className="group" open={ci === 0}>
              <summary className="group-head">
                <h3>{cat}</h3>
                <small className="muted">{slugs.filter(s => prior[s]).length}/{rows.length} marked</small>
              </summary>
              <div className="mark-all">
                <small className="muted">Mark all</small>
                <div className="segmented small">
                  {PRIOR_OPTIONS.map(o => (
                    <button key={o.v} onClick={() => mark(slugs, o.v)}>{o.label}</button>
                  ))}
                </div>
              </div>
              <ul className="list">
                {rows.map(e => (
                  <li key={e.slug} className="row">
                    <span className="grow">
                      <b>{e.title}</b>
                    </span>
                    <div className="segmented small">
                      {PRIOR_OPTIONS.map(o => (
                        <button key={o.v} className={(prior[e.slug] ?? 'new') === o.v ? 'on' : ''} onClick={() => mark([e.slug], o.v)}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
        <button className="cta" onClick={() => setStep(4)}>{known ? `Continue with ${known} marked` : "I'm new to these"}</button>
      </>
    )
  } else
    body = (
      <>
        <h1>Pick a daily pace</h1>
        <p className="muted">Reviews always come first. Even 10 minutes keeps your streak alive.</p>
        <div className="choices stack">
          {PACE.map(p => (
            <button key={p.n} className={`choice option ${(pace ?? profile.pace) === p.n ? 'selected' : ''}`} onClick={() => setPace(p.n)}>
              <b>{p.title}</b>
              <small>{p.desc}</small>
            </button>
          ))}
        </div>
        <button className="cta" onClick={finish}>Start learning</button>
      </>
    )

  return (
    <div className="onboarding">
      <div className="onboarding-top">
        {step > 0 ? (
          <button className="back" onClick={() => setStep(step - 1)}>
            <Icon name="chevronLeft" /> Back
          </button>
        ) : (
          <span />
        )}
        <div className="bar green">
          <i style={{ width: `${(step / (STEPS - 1)) * 100}%` }} />
        </div>
      </div>
      <div className="onboarding-body" key={step}>
        {body}
      </div>
    </div>
  )
}
