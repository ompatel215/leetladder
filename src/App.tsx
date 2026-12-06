import { useEffect, useState, type ReactNode } from 'react'
import Ladder, { type PassSummary } from './Ladder'
import Lesson from './Lesson'
import { patternById, patterns, problems, type Problem } from './data'
import {
  REIGNITE_ITEMS,
  addDays,
  dailyQueue,
  gradeAttempt,
  level,
  pullSibling,
  reigniteOffer,
  schedule,
  streakCount,
  today,
  type Attempt,
} from './srs'
import { exportState, importState, load, save, type State } from './storage'
import { Heatmap, HeatLegend, Icon, WeekStrip, type IconName } from './ui'

type Tab = 'today' | 'learn' | 'progress'
type View = { screen: Tab } | { screen: 'problem'; id: string } | { screen: 'lesson'; pattern: string }

const PRACTICE_XP = 10
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'learn', label: 'Learn', icon: 'learn' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
]

export default function App() {
  const [s, setS] = useState<State>(load)
  const [view, setView] = useState<View>({ screen: 'today' })
  const [toast, setToast] = useState<{ id: number; n: number } | null>(null)
  useEffect(() => save(s), [s])
  const day = today()

  const addXp = (n: number) => {
    setS(s => ({ ...s, xp: s.xp + n }))
    setToast({ id: Date.now(), n })
  }

  // Every finished item counts toward today's square; the 3rd item of a reignite day refills the gap.
  const logItem = (st: State): State => {
    const offer = reigniteOffer(st.activity, st.repaired, st.repairs, day)
    const activity = { ...st.activity, [day]: (st.activity[day] ?? 0) + 1 }
    if (offer && activity[day] >= REIGNITE_ITEMS)
      return { ...st, activity, repaired: [...st.repaired, ...offer.missed], repairs: [...st.repairs, day] }
    return { ...st, activity }
  }

  function pass(p: Problem, a: Attempt): PassSummary {
    const grade = gradeAttempt(a, p.difficulty)
    const prev = s.cards[p.id]
    if (prev && prev.due > day) {
      // Not due: a practice rep earns a little XP but doesn't touch the schedule.
      setS(logItem({ ...s, xp: s.xp + PRACTICE_XP }))
      return { grade, days: 0, xp: PRACTICE_XP, review: false }
    }
    const card = schedule(prev, grade, day)
    let cards = { ...s.cards, [p.id]: card }
    if (grade === 0 && prev) cards = pullSibling(cards, problems, p, day)
    const xp = Math.max(10, 50 - 10 * a.hints) + (grade === 3 ? 25 : 0)
    setS(logItem({ ...s, xp: s.xp + xp, cards, newDay: prev ? s.newDay : day }))
    return { grade, days: card.interval, xp, review: true }
  }

  const open = (id: string) => setView({ screen: 'problem', id })
  const tab: Tab = view.screen === 'problem' ? 'today' : view.screen === 'lesson' ? 'learn' : view.screen

  let content: ReactNode
  if (view.screen === 'problem') {
    const p = problems.find(x => x.id === view.id)!
    content = (
      <Ladder
        key={p.id}
        problem={p}
        showLesson={!s.seenPatterns.includes(p.pattern)}
        onLessonDone={() =>
          setS(s => logItem(s.seenPatterns.includes(p.pattern) ? s : { ...s, seenPatterns: [...s.seenPatterns, p.pattern] }))
        }
        onXp={addXp}
        onItem={() => setS(logItem)}
        onPass={a => pass(p, a)}
        onBack={() => setView({ screen: 'today' })}
      />
    )
  } else if (view.screen === 'lesson') {
    const back = () => setView({ screen: 'learn' })
    content = (
      <div className="page">
        <button className="back" onClick={back}>
          <Icon name="chevronLeft" /> Learn
        </button>
        <Lesson
          pattern={patternById(view.pattern)}
          onXp={addXp}
          onDone={() => {
            setS(logItem)
            back()
          }}
        />
      </div>
    )
  } else if (view.screen === 'today') content = <Today s={s} day={day} open={open} />
  else if (view.screen === 'learn') content = <Learn s={s} day={day} open={open} lesson={id => setView({ screen: 'lesson', pattern: id })} />
  else content = <Progress s={s} setS={setS} day={day} />

  return (
    <div className="shell">
      <nav className="tabs">
        <div className="brand">LeetLadder</div>
        {TABS.map(t => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setView({ screen: t.id })}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <main className="content">{content}</main>
      {toast && (
        <div className="toast" key={toast.id} onAnimationEnd={() => setToast(null)}>
          +{toast.n} XP
        </div>
      )}
    </div>
  )
}

const longDate = (d: string) => new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

function Today({ s, day, open }: { s: State; day: string; open: (id: string) => void }) {
  const queue = dailyQueue(problems, s.cards, day, s.newDay === day)
  const streak = streakCount(s.activity, s.repaired, day)
  const doneToday = (s.activity[day] ?? 0) > 0
  const offer = reigniteOffer(s.activity, s.repaired, s.repairs, day)
  const todayCount = s.activity[day] ?? 0
  return (
    <div className="page">
      <header className="page-head">
        <small className="eyebrow">{longDate(day)}</small>
        <h1>Today</h1>
      </header>

      <div className="card streak-card">
        <div className={`flame ${doneToday ? 'lit' : ''}`}>
          <Icon name="flame" size={40} />
        </div>
        <div>
          <div className="streak-num">
            {streak} <span>day streak</span>
          </div>
          <p className="muted">
            {doneToday ? 'Today counts. See you tomorrow.' : streak ? 'One thing today keeps it alive.' : 'One thing today starts a streak.'}
          </p>
        </div>
        <WeekStrip activity={s.activity} repaired={s.repaired} day={day} />
      </div>

      {offer && (
        <div className="card reignite">
          <div className="row-icon orange">
            <Icon name="flame" />
          </div>
          <div className="grow">
            <b>Reignite your {offer.prior}-day streak</b>
            <p className="muted">
              You missed {offer.missed.length === 1 ? 'a day' : '2 days'}. Finish {REIGNITE_ITEMS} items today to bring it back. One reignite a week.
            </p>
            <div className="bar orange">
              <i style={{ width: `${(Math.min(todayCount, REIGNITE_ITEMS) / REIGNITE_ITEMS) * 100}%` }} />
            </div>
            <small className="muted">
              {todayCount} of {REIGNITE_ITEMS}
            </small>
          </div>
        </div>
      )}

      <h3 className="section-title">Up next</h3>
      {queue.length ? (
        <ul className="list">
          {queue.map(p => {
            const isNew = !s.cards[p.id]
            return (
              <li key={p.id}>
                <button className="row link" onClick={() => open(p.id)}>
                  <span className={`row-icon ${isNew ? 'indigo' : 'orange'}`}>
                    <Icon name={isNew ? 'play' : 'today'} size={18} />
                  </span>
                  <span className="grow">
                    <b>{p.title}</b>
                    <small>
                      {patternById(p.pattern).name} · {isNew ? 'New' : 'Review'}
                    </small>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="card empty">
          <div className="seal small">
            <Icon name="check" size={24} />
          </div>
          <b>All caught up</b>
          <p className="muted">Nothing is due. Practice anything in Learn, or come back tomorrow.</p>
        </div>
      )}
    </div>
  )
}

function Learn({ s, day, open, lesson }: { s: State; day: string; open: (id: string) => void; lesson: (id: string) => void }) {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Learn</h1>
      </header>
      {patterns.map(pat => {
        const ps = problems.filter(p => p.pattern === pat.id)
        if (ps.length === 0) return null
        const mastered = ps.filter(p => s.cards[p.id]?.mastered).length
        return (
          <section key={pat.id} className="group">
            <div className="group-head">
              <div>
                <h3>{pat.name}</h3>
                <small className="muted">{pat.tagline}</small>
              </div>
              <small className="muted">
                {mastered}/{ps.length} mastered
              </small>
            </div>
            <div className="bar green">
              <i style={{ width: `${(mastered / ps.length) * 100}%` }} />
            </div>
            <ul className="list">
              <li>
                <button className="row link" onClick={() => lesson(pat.id)}>
                  <span className="row-icon indigo">
                    <Icon name="bulb" size={18} />
                  </span>
                  <span className="grow">
                    <b>Concept lesson</b>
                    <small>{s.seenPatterns.includes(pat.id) ? 'Replay anytime' : 'Start here'}</small>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </button>
              </li>
              {ps.map(p => {
                const c = s.cards[p.id]
                const [label, tone] = !c
                  ? ['New', '']
                  : c.mastered
                    ? ['Mastered', 'green']
                    : c.due <= day
                      ? ['Due', 'orange']
                      : [`In ${daysUntil(day, c.due)}d`, '']
                return (
                  <li key={p.id}>
                    <button className="row link" onClick={() => open(p.id)}>
                      <span className="grow">
                        <b>{p.title}</b>
                        <small>{p.difficulty}</small>
                      </span>
                      <span className={`pill ${tone}`}>{label}</span>
                      <Icon name="chevronRight" size={18} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Progress({ s, setS, day }: { s: State; setS: (s: State) => void; day: string }) {
  const lvl = level(s.xp)
  const [lo, hi] = [50 * (lvl - 1) ** 2, 50 * lvl ** 2]
  const since = addDays(day, -365)
  const recent = Object.entries(s.activity)
    .filter(([d]) => d > since)
    .reduce((n, [, c]) => n + c, 0)
  const mastered = Object.values(s.cards).filter(c => c.mastered).length
  return (
    <div className="page">
      <header className="page-head">
        <h1>Progress</h1>
      </header>
      <div className="stats-grid">
        <div className="card stat-card">
          <small>Level</small>
          <b>{lvl}</b>
          <div className="bar">
            <i style={{ width: `${((s.xp - lo) / (hi - lo)) * 100}%` }} />
          </div>
          <small className="muted">{hi - s.xp} XP to level {lvl + 1}</small>
        </div>
        <div className="card stat-card">
          <small>Day streak</small>
          <b className="orange-text">{streakCount(s.activity, s.repaired, day)}</b>
        </div>
        <div className="card stat-card">
          <small>Total XP</small>
          <b>{s.xp}</b>
        </div>
        <div className="card stat-card">
          <small>Mastered</small>
          <b className="green-text">
            {mastered}
            <span className="muted"> / {problems.length}</span>
          </b>
        </div>
      </div>

      <div className="card">
        <div className="group-head">
          <h3>Activity</h3>
          <small className="muted">{recent} items this year</small>
        </div>
        <Heatmap activity={s.activity} repaired={s.repaired} day={day} />
        <HeatLegend />
      </div>

      <h3 className="section-title">Your data</h3>
      <ul className="list">
        <li>
          <button className="row link" onClick={() => exportState(s)}>
            <span className="grow">
              <b>Export progress</b>
              <small>Download a backup file</small>
            </span>
            <Icon name="chevronRight" size={18} />
          </button>
        </li>
        <li>
          <label className="row link">
            <span className="grow">
              <b>Import progress</b>
              <small>Restore from a backup file</small>
            </span>
            <Icon name="chevronRight" size={18} />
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
        </li>
      </ul>
    </div>
  )
}

const daysUntil = (from: string, to: string) => Math.round((+new Date(to) - +new Date(from)) / 864e5)
