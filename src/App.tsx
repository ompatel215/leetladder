import { useEffect, useState } from 'react'
import Ladder, { type PassSummary } from './Ladder'
import { patterns, problems, type Problem } from './data'
import { bumpStreak, dailyQueue, gradeAttempt, level, pullSibling, schedule, today, type Attempt } from './srs'
import { exportState, importState, load, save, type State } from './storage'

type View = { screen: 'today' } | { screen: 'map' } | { screen: 'problem'; id: string }

const PRACTICE_XP = 10

export default function App() {
  const [s, setS] = useState<State>(load)
  const [view, setView] = useState<View>({ screen: 'today' })
  useEffect(() => save(s), [s])
  const day = today()
  const addXp = (n: number) => setS(s => ({ ...s, xp: s.xp + n }))

  function pass(p: Problem, a: Attempt): PassSummary {
    const grade = gradeAttempt(a, p.difficulty)
    const prev = s.cards[p.id]
    const streak = bumpStreak(s.streak, day)
    if (prev && prev.due > day) {
      // Not due: a practice rep earns a little XP but doesn't touch the schedule.
      setS({ ...s, xp: s.xp + PRACTICE_XP, streak })
      return { grade, days: 0, xp: PRACTICE_XP, review: false }
    }
    const card = schedule(prev, grade, day)
    let cards = { ...s.cards, [p.id]: card }
    if (grade === 0 && prev) cards = pullSibling(cards, problems, p, day)
    const xp = Math.max(10, 50 - 10 * a.hints) + (grade === 3 ? 25 : 0)
    setS({ ...s, xp: s.xp + xp, cards, streak, newDay: prev ? s.newDay : day })
    return { grade, days: card.interval, xp, review: true }
  }

  const lvl = level(s.xp)
  const [lo, hi] = [50 * (lvl - 1) ** 2, 50 * lvl ** 2]
  const streakAlive = s.streak.lastDay === day || bumpStreak(s.streak, day).count > 1
  const open = (id: string) => setView({ screen: 'problem', id })

  return (
    <>
      <nav className="top">
        <button className="brand" onClick={() => setView({ screen: 'today' })}>LeetLadder</button>
        <button className={view.screen === 'today' ? 'on' : ''} onClick={() => setView({ screen: 'today' })}>Today</button>
        <button className={view.screen === 'map' ? 'on' : ''} onClick={() => setView({ screen: 'map' })}>Patterns</button>
        <span className="stats">
          <span title={`${s.xp} XP`}>
            Lv {lvl}
            <progress value={s.xp - lo} max={hi - lo} />
          </span>
          <span title="Day streak">🔥 {streakAlive ? s.streak.count : 0}</span>
          {s.streak.freezes > 0 && <span title="Streak freezes: cover a missed day">❄️ {s.streak.freezes}</span>}
        </span>
      </nav>

      <main>
        {view.screen === 'problem' &&
          (() => {
            const p = problems.find(x => x.id === view.id)!
            return (
              <Ladder
                key={p.id}
                problem={p}
                showPrimer={!s.seenPatterns.includes(p.pattern)}
                onPrimerDone={() =>
                  setS(s => (s.seenPatterns.includes(p.pattern) ? s : { ...s, seenPatterns: [...s.seenPatterns, p.pattern] }))
                }
                onXp={addXp}
                onPass={a => pass(p, a)}
                onBack={() => setView({ screen: 'today' })}
              />
            )
          })()}

        {view.screen === 'today' && <Today s={s} day={day} open={open} />}
        {view.screen === 'map' && <PatternMap s={s} day={day} open={open} />}
      </main>

      <footer>
        <button className="link" onClick={() => exportState(s)}>Export progress</button>
        <label className="link">
          Import
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={async e => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                setS(await importState(f))
              } catch (err) {
                alert(String(err))
              }
            }}
          />
        </label>
      </footer>
    </>
  )
}

function Today({ s, day, open }: { s: State; day: string; open: (id: string) => void }) {
  const queue = dailyQueue(problems, s.cards, day, s.newDay === day)
  return (
    <section>
      <h2>Today</h2>
      {queue.length === 0 ? (
        <p className="empty">You're done for today 🎉 Come back tomorrow to keep your streak alive.</p>
      ) : (
        <ul className="queue">
          {queue.map(p => (
            <li key={p.id}>
              <button onClick={() => open(p.id)}>
                <span className={`tag ${s.cards[p.id] ? 'review' : 'new'}`}>{s.cards[p.id] ? 'Review' : 'New'}</span>
                <strong>{p.title}</strong>
                <span className="muted">{patterns.find(x => x.id === p.pattern)?.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function PatternMap({ s, day, open }: { s: State; day: string; open: (id: string) => void }) {
  return (
    <section>
      <h2>Patterns</h2>
      {patterns.map(pat => {
        const ps = problems.filter(p => p.pattern === pat.id)
        if (ps.length === 0) return null
        const mastered = ps.filter(p => s.cards[p.id]?.mastered).length
        return (
          <div className="pattern" key={pat.id}>
            <h3>
              {pat.name} <span className="muted">{mastered}/{ps.length} mastered</span>
            </h3>
            <progress value={mastered} max={ps.length} />
            <div className="chips">
              {ps.map(p => {
                const c = s.cards[p.id]
                const status = !c ? 'new' : c.mastered ? 'mastered' : 'learning'
                return (
                  <button key={p.id} className={`chip ${status}`} onClick={() => open(p.id)}>
                    {p.title}
                    <small>{!c ? 'new' : c.due <= day ? 'due' : `in ${daysUntil(day, c.due)}d`}</small>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </section>
  )
}

const daysUntil = (from: string, to: string) => Math.round((+new Date(to) - +new Date(from)) / 864e5)
