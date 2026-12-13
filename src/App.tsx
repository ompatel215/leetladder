import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react'
import confetti from 'canvas-confetti'
import type { PassSummary } from './Ladder'
import Lesson from './Lesson'
import Mock from './Mock'
import Onboarding, { type Setup } from './Onboarding'
import { LISTS, NC250_PENDING, inList, slugify } from './catalog'
import { hasLesson, loadProblem, patternById, patterns, problemById, problems, type Problem } from './data'
import { ACHIEVEMENTS, medal, type Medal } from './rewards'
import { setMuted, sfx } from './sound'
import { track } from './analytics'
import { AccountSection, SignInButtons, SyncNudge } from './Account'
import { syncAvailable, useSync } from './sync'
import {
  REIGNITE_ITEMS,
  addDays,
  bestStreak,
  backlog,
  dailyQueue,
  daysLate,
  gradeAttempt,
  gradeReason,
  level,
  MAX_GAPS,
  pullSibling,
  reigniteOffer,
  schedule,
  seedCard,
  streakCount,
  today,
  type Attempt,
} from './srs'
import { PALETTES, exportState, importState, load, save, stampSettings, type Palette, type State, type Theme } from './storage'
import { Heatmap, HeatLegend, Icon, Logo, WeekStrip, type IconName } from './ui'

const Ladder = lazy(() => import('./Ladder'))

type Tab = 'today' | 'learn' | 'mock' | 'progress'
type View = { screen: Tab } | { screen: 'problem'; problem: Problem } | { screen: 'lesson'; pattern: string; from: 'today' | 'learn' }

const PRACTICE_XP = 10
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'learn', label: 'Learn', icon: 'learn' },
  { id: 'mock', label: 'Interview', icon: 'mic' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
]

const todayOf = (s: State, day: string) => (s.today.day === day ? s.today : { day, newCount: 0, solved: [] })
const pathProblems = (s: State) => inList(s.path).flatMap(e => problemById.get(e.slug) ?? [])
const patternProblems = (id: string) => problems.filter(p => p.pattern === id)
// Every pattern that has at least one problem, lesson or not.
const allPatterns = [...new Set(problems.map(p => p.pattern))].map(patternById)
const listName = (id: string) => LISTS.find(l => l.id === id)!.name

// Checklist answers become check-in review cards for every built problem that has no card yet
// (so answers for problems added in later versions apply once they ship).
function applyPrior(s: State, day: string): State {
  const todo = problems.filter(p => s.prior[p.id] && !s.cards[p.id])
  if (!todo.length) return s
  const cards = { ...s.cards }
  todo.forEach((p, i) => (cards[p.id] = seedCard(s.prior[p.id], i, day)))
  return { ...s, cards }
}

export default function App() {
  const [s, setRaw] = useState<State>(() => applyPrior(load(), today()))
  // Every update goes through here, so changed settings get a timestamp for cross-device sync.
  const setS = useCallback(
    (u: State | ((s: State) => State)) => setRaw(prev => stampSettings(prev, typeof u === 'function' ? u(prev) : u)),
    [],
  )
  const [view, setView] = useState<View>({ screen: 'today' })
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const day = today()
  useEffect(() => save(s), [s])
  const sync = useSync(s, setS)
  useEffect(() => setMuted(s.muted), [s.muted])
  useEffect(() => {
    const root = document.documentElement
    if (s.theme === 'system') delete root.dataset.theme
    else root.dataset.theme = s.theme
    root.dataset.palette = s.palette
  }, [s.theme, s.palette])

  // A soft click on every tap; answer buttons play their own right/wrong sounds instead.
  useEffect(() => {
    const onTap = (e: PointerEvent) => {
      // Action buttons only; menus, tabs and list rows stay quiet.
      const b = (e.target as Element).closest('.btn, .cta, .grade')
      if (b && !b.matches(':disabled')) sfx.tap()
    }
    document.addEventListener('pointerdown', onTap)
    return () => document.removeEventListener('pointerdown', onTap)
  }, [])

  // A new level shows until dismissed; dismissing marks it celebrated.
  const levelUp = level(s.xp) > s.levelSeen ? level(s.xp) : null
  const closeLevelUp = () => setS(s => ({ ...s, levelSeen: Math.max(s.levelSeen, level(s.xp)) }))
  useEffect(() => {
    if (!levelUp) return
    sfx.level()
    confetti({ particleCount: 200, spread: 110, origin: { y: 0.5 } })
  }, [levelUp])

  // Unlock achievements once each.
  useEffect(() => {
    const lvl = level(s.xp)
    const stats = {
      solved: Object.values(s.cards).filter(c => !c.prior).length,
      clean: Object.values(s.cards).some(c => c.streak > 0 && !c.prior),
      lessons: s.seenPatterns.length,
      best: bestStreak(s.activity, s.repaired),
      level: lvl,
      medals: allPatterns.map(p => medal(patternProblems(p.id), s.cards)),
    }
    const fresh = ACHIEVEMENTS.filter(a => !s.badges.includes(a.id) && a.done(stats))
    if (fresh.length) {
      // Unlocks follow from any state change (a solve, a streak, a sync merge), so this reacts here, not in one event handler.
      // oxlint-disable-next-line react/set-state-in-effect
      setToast({ id: Date.now(), text: `Achievement: ${fresh[0].name}` })
      setS(s => ({ ...s, badges: [...new Set([...s.badges, ...fresh.map(a => a.id)])] }))
    }
  }, [s.xp, s.cards, s.seenPatterns, s.activity, s.repaired, s.badges, setS])

  const addXp = (n: number) => {
    setS(s => ({ ...s, xp: s.xp + n }))
    setToast({ id: Date.now(), text: `+${n} XP` })
  }

  // Every finished item counts toward today's square; the 3rd item of a reignite day refills the gap.
  const logItem = (st: State): State => {
    const offer = reigniteOffer(st.activity, st.repaired, st.repairs, day)
    const activity = { ...st.activity, [day]: (st.activity[day] ?? 0) + 1 }
    if (offer && activity[day] >= REIGNITE_ITEMS)
      return { ...st, activity, repaired: [...st.repaired, ...offer.missed], repairs: [...st.repairs, day] }
    return { ...st, activity }
  }

  // Solving counts right away (streak, today's plan); the learner's grade then sets the next review and awards XP.
  function pass(p: Problem, a: Attempt, code: string): PassSummary {
    // Passing saves the code and clears the draft, so the next review starts fresh.
    setS(st => {
      const { [p.id]: _done, ...drafts } = st.drafts
      return { ...st, mySolutions: { ...st.mySolutions, [p.id]: code }, drafts }
    })
    const suggested = gradeAttempt(a, p.difficulty)
    const reason = gradeReason(a, p.difficulty)
    const prev = s.cards[p.id]
    if (prev && prev.due > day) {
      // Not due: a practice rep earns a little XP but doesn't touch the schedule.
      setS(st => logItem({ ...st, xp: st.xp + PRACTICE_XP, resume: null }))
      return { suggested, reason, xp: PRACTICE_XP, review: false, preview: () => 0, grade: () => {} }
    }
    const xp = Math.max(10, 50 - 10 * a.hints) + (suggested === 3 ? 25 : 0) // bonus from evidence, so it can't be self-awarded
    setS(st => {
      const t = todayOf(st, day)
      const plan = { day, newCount: t.newCount + (prev ? 0 : 1), solved: [...t.solved, p.id] }
      return logItem({ ...st, today: plan, resume: null })
    })
    let paid = false
    return {
      suggested,
      reason,
      xp,
      review: true,
      preview: g => schedule(prev, g, day, s.maxGap).interval,
      // Can be called again to change the grade: it reschedules from the card as it was before this solve,
      // and the XP is only paid the first time.
      grade: g => {
        const pay = !paid
        paid = true
        setS(st => {
          let cards = { ...st.cards, [p.id]: schedule(prev, g, day, st.maxGap) }
          if (g === 0 && prev) cards = pullSibling(cards, problems, p, day)
          // XP lands with the grade, so a level-up popup can't cover the grade buttons.
          return { ...st, cards, xp: st.xp + (pay ? xp : 0) }
        })
        track('problem_solved', { id: p.id, pattern: p.pattern, difficulty: p.difficulty, grade: g, hints: a.hints, review: !!prev })
      },
    }
  }

  const finishSetup = (setup: Setup) => {
    track('onboarding_completed', { experience: setup.experience, path: setup.path, new_per_day: setup.newPerDay, prior_count: Object.keys(setup.prior).length })
    setS(s => applyPrior({ ...s, ...setup, list: setup.path, onboarded: true }, day))
  }
  if (!s.onboarded) return <Onboarding onFinish={finishSetup} signIn={syncAvailable && sync.status === 'signed-out' && <SignInButtons />} />

  const open = (id: string) => {
    setS(s => ({ ...s, resume: id }))
    // The editor and the problem load on demand, together, so the screen appears in one step.
    Promise.all([loadProblem(id), import('./Ladder')]).then(
      ([problem]) => setView({ screen: 'problem', problem }),
      () => alert('Couldn’t load this problem. Check your connection and try again.'),
    )
  }
  const tab: Tab = view.screen === 'problem' ? 'today' : view.screen === 'lesson' ? view.from : view.screen

  let content: ReactNode
  if (view.screen === 'problem') {
    const p = view.problem
    content = (
      <Suspense>
        <Ladder
          key={p.id}
          problem={p}
          onLessonDone={() =>
            setS(s => logItem(s.seenPatterns.includes(p.pattern) ? s : { ...s, seenPatterns: [...s.seenPatterns, p.pattern] }))
          }
          onXp={addXp}
          onItem={() => setS(logItem)}
          onPass={(a, code) => pass(p, a, code)}
          mySolution={s.mySolutions[p.id]}
          draft={s.drafts[p.id]}
          onDraft={d => setS(st => ({ ...st, drafts: { ...st.drafts, [p.id]: d } }))}
          onBack={() => setView({ screen: 'today' })}
        />
      </Suspense>
    )
  } else if (view.screen === 'lesson') {
    const back = () => setView({ screen: view.from })
    content = (
      <div className="page">
        <button className="back" onClick={back}>
          <Icon name="chevronLeft" /> {view.from === 'today' ? 'Today' : 'Learn'}
        </button>
        <Lesson
          pattern={patternById(view.pattern)}
          onXp={addXp}
          onDone={() => {
            setS(s => logItem(s.seenPatterns.includes(view.pattern) ? s : { ...s, seenPatterns: [...s.seenPatterns, view.pattern] }))
            back()
          }}
        />
      </div>
    )
  } else if (view.screen === 'today') content = (
      <Today
        s={s}
        day={day}
        open={open}
        lesson={id => setView({ screen: 'lesson', pattern: id, from: 'today' })}
        // Ask once there's progress worth saving; never before.
        nudge={
          sync.status === 'signed-out' && !s.syncNudgeDismissed && Object.values(s.cards).some(c => !c.prior) ? (
            <SyncNudge onDismiss={() => setS(s => ({ ...s, syncNudgeDismissed: true }))} />
          ) : null
        }
      />
    )
  else if (view.screen === 'learn')
    content = <Learn s={s} setS={setS} day={day} open={open} lesson={id => setView({ screen: 'lesson', pattern: id, from: 'learn' })} />
  else if (view.screen === 'mock') content = <Mock sync={sync} />
  else content = <Progress s={s} setS={setS} day={day} account={<AccountSection sync={sync} />} />

  return (
    <div className="shell">
      <nav className={`tabs ${s.navCollapsed ? 'collapsed' : ''}`}>
        <div className="brand">
          <Logo size={30} />
          <span>LeetLadder</span>
          <button
            className="collapse"
            aria-label={s.navCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={s.navCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setS(s => ({ ...s, navCollapsed: !s.navCollapsed }))}
          >
            <Icon name={s.navCollapsed ? 'chevronRight' : 'chevronLeft'} size={18} />
          </button>
        </div>
        {TABS.map(t => (
          <button key={t.id} title={t.label} className={tab === t.id ? 'on' : ''} onClick={() => setView({ screen: t.id })}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <main className="content">{content}</main>
      {toast && (
        <div className="toast" key={toast.id} onAnimationEnd={() => setToast(null)}>
          {toast.text}
        </div>
      )}
      {levelUp && (
        <div className="backdrop" onClick={closeLevelUp}>
          <div className="sheet" role="dialog" aria-label="Level up" onClick={e => e.stopPropagation()}>
            <div className="level-badge">{levelUp}</div>
            <h2>Level {levelUp}</h2>
            <p className="muted">Every rep adds up. {50 * levelUp ** 2 - s.xp} XP to level {levelUp + 1}.</p>
            <button className="cta" onClick={closeLevelUp}>Keep going</button>
          </div>
        </div>
      )}
    </div>
  )
}

const longDate = (d: string) => new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

function Today({ s, day, open, lesson, nudge }: { s: State; day: string; open: (id: string) => void; lesson: (id: string) => void; nudge: ReactNode }) {
  const t = todayOf(s, day)
  const ordered = pathProblems(s)
  const queue = dailyQueue(problems, s.cards, day, s.newPerDay - t.newCount, 4, ordered)
  const done = t.solved.length
  const total = done + queue.length
  const streak = streakCount(s.activity, s.repaired, day)
  const doneToday = (s.activity[day] ?? 0) > 0
  const offer = reigniteOffer(s.activity, s.repaired, s.repairs, day)
  const todayCount = s.activity[day] ?? 0

  // Hero: resume what's open, else the next plan item, else extra practice (next new, then soonest review).
  const resume = s.resume && !t.solved.includes(s.resume) ? problemById.get(s.resume) : undefined
  const practice =
    ordered.find(p => !s.cards[p.id]) ??
    [...problems].filter(p => s.cards[p.id]).sort((a, b) => s.cards[a.id].due.localeCompare(s.cards[b.id].due))[0]
  const hero = resume ?? queue[0] ?? practice
  // "· 3 days late" on reviews past their due date.
  const late = (id: string) => {
    const n = s.cards[id] ? daysLate(s.cards[id], day) : 0
    return n ? ` · ${n} day${n > 1 ? 's' : ''} late` : ''
  }
  const heroLabel = resume
    ? 'Continue where you left off'
    : queue[0]
      ? s.cards[hero.id]
        ? `Up next · Review${late(hero.id)}`
        : 'Up next · New problem'
      : 'Practice more'
  // More reviews due than fit in a day: new problems wait (srs.ts dailyQueue).
  const behind = backlog(problems, s.cards, day, 4)
  const rest = queue.filter(p => p !== hero)
  // Starting a pattern you haven't studied: offer its lesson as a separate, optional item (never forced).
  const newPattern = hero && !s.cards[hero.id] && hasLesson(hero.pattern) && !s.seenPatterns.includes(hero.pattern) ? patternById(hero.pattern) : null

  // Fetch today's problems and the editor in the background, so they open instantly and work offline.
  const planIds = [hero, ...rest].filter(Boolean).map(p => p.id).join()
  useEffect(() => {
    const id = setTimeout(() => {
      const ignore = () => {} // best effort; opening the problem retries and reports errors
      import('./Ladder').catch(ignore)
      for (const pid of planIds.split(',').filter(Boolean)) loadProblem(pid).catch(ignore)
    }, 2000)
    return () => clearTimeout(id)
  }, [planIds])

  return (
    <div className="page">
      <header className="page-head">
        <small className="eyebrow">{longDate(day)}</small>
        <h1>Today</h1>
      </header>

      {hero && (
        <div className="card hero">
          <small className="eyebrow">{heroLabel}</small>
          <h2>{hero.title}</h2>
          <p className="muted">
            {patternById(hero.pattern).name} · {hero.difficulty}
          </p>
          <button className="cta" onClick={() => open(hero.id)}>
            {resume ? 'Continue' : queue[0] ? 'Start' : 'Practice'}
          </button>
        </div>
      )}

      {behind > 0 && s.newPerDay - t.newCount > 0 && (
        <div className="card catchup">
          <b>Catching up</b>
          <p className="muted">
            {behind} more review{behind > 1 ? 's are' : ' is'} waiting after today's. New problems pause until you're caught up, so what you've
            already learned doesn't slip.
          </p>
        </div>
      )}

      {newPattern && (
        <button className="card row link lesson-offer" onClick={() => lesson(newPattern.id)}>
          <span className="row-icon accent">
            <Icon name="bulb" size={18} />
          </span>
          <span className="grow">
            <b>New pattern: {newPattern.name}</b>
            <small>Optional: test your knowledge first with a short lesson and quiz</small>
          </span>
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      {nudge}

      <div className="card plan">
        <div className="group-head">
          <div>
            <h3>Today's plan</h3>
            <small className="muted">Path: {listName(s.path)}</small>
          </div>
          <small className="muted">
            {Math.min(done, total)} of {total} done
          </small>
        </div>
        <div className="bar green">
          <i style={{ width: `${total ? (done / total) * 100 : 100}%` }} />
        </div>
        <p className="muted plan-note">
          {queue.length === 0
            ? 'Plan complete. Extra practice still earns XP.'
            : `${queue.length} left: ${queue.filter(p => s.cards[p.id]).length} review${queue.filter(p => s.cards[p.id]).length === 1 ? '' : 's'}, ${queue.filter(p => !s.cards[p.id]).length} new.`}
        </p>
      </div>

      {rest.length > 0 && (
        <ul className="list">
          {rest.map(p => {
            const isNew = !s.cards[p.id]
            return (
              <li key={p.id}>
                <button className="row link" onClick={() => open(p.id)}>
                  <span className={`row-icon ${isNew ? 'accent' : 'orange'}`}>
                    <Icon name={isNew ? 'play' : 'today'} size={18} />
                  </span>
                  <span className="grow">
                    <b>{p.title}</b>
                    <small>
                      {patternById(p.pattern).name} · {isNew ? 'New' : `Review${late(p.id)}`}
                    </small>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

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

      <div className="card streak-card">
        <div className={`flame ${doneToday ? 'lit' : ''}`}>
          <Icon name="flame" size={34} />
        </div>
        <div>
          <div className="streak-num">
            {streak} <span>day streak</span>
          </div>
          <p className="muted">{doneToday ? 'Today already counts toward your streak.' : 'One finished item today keeps it alive.'}</p>
        </div>
        <WeekStrip activity={s.activity} repaired={s.repaired} day={day} />
      </div>
    </div>
  )
}

function MedalBadge({ m }: { m: Medal }) {
  return (
    <span className={`medal ${m ?? 'none'}`} title={m ? `${m[0].toUpperCase()}${m.slice(1)} medal` : 'No medal yet'}>
      <Icon name="check" size={12} />
    </span>
  )
}

function Learn({
  s,
  setS,
  day,
  open,
  lesson,
}: {
  s: State
  setS: (f: (s: State) => State) => void
  day: string
  open: (id: string) => void
  lesson: (id: string) => void
}) {
  const entries = inList(s.list)
  const categories = [...new Set(entries.map(e => e.category))]
  const ready = entries.filter(e => problemById.has(e.slug)).length
  return (
    <div className="page">
      <header className="page-head">
        <h1>Learn</h1>
      </header>
      <div className="segmented" role="tablist">
        {LISTS.map(l => (
          <button key={l.id} role="tab" aria-selected={s.list === l.id} className={s.list === l.id ? 'on' : ''} onClick={() => setS(s => ({ ...s, list: l.id }))}>
            {l.short}
          </button>
        ))}
      </div>
      <p className="muted list-note">
        {ready} of {entries.length + (s.list === 'nc250' ? NC250_PENDING : 0)} problems ready.{' '}
        {s.list === s.path ? 'This is your path: new problems in Today come from it.' : `Browsing only. Your path is ${listName(s.path)}.`}
      </p>
      {s.list !== s.path && (
        <button className="btn tinted" onClick={() => setS(s => ({ ...s, path: s.list }))}>
          Make {listName(s.list)} my path
        </button>
      )}

      {categories.map(cat => {
        const rows = entries.filter(e => e.category === cat)
        const built = rows.flatMap(e => problemById.get(e.slug) ?? [])
        const pat = patterns.find(p => p.id === slugify(cat))
        const mastered = built.filter(p => s.cards[p.id]?.mastered).length
        // Solved here at least once; setup-checklist cards (prior) don't count until solved for real.
        const solved = built.filter(p => s.cards[p.id] && !s.cards[p.id].prior).length
        const complete = built.length > 0 && solved === built.length
        return (
          <details key={cat} className={`group ${complete ? 'complete' : ''}`} open={built.length > 0}>
            <summary className="group-head">
              <div>
                <h3>
                  {complete && <Icon name="check" size={20} />}
                  {cat} {pat && built.length > 0 && <MedalBadge m={medal(patternProblems(pat.id), s.cards)} />}
                </h3>
                <small className="muted">{pat ? pat.tagline : `${rows.length} problem${rows.length === 1 ? '' : 's'} · lesson coming soon`}</small>
              </div>
              <small className={complete ? 'group-count complete' : 'muted group-count'}>
                {!built.length ? '' : complete ? `All ${built.length} solved · ${mastered} mastered` : `${solved}/${built.length} solved · ${mastered} mastered`}
              </small>
            </summary>
            <ul className="list">
              {pat && (
                <li>
                  <button className="row link" onClick={() => lesson(pat.id)}>
                    <span className="row-icon accent">
                      <Icon name="bulb" size={18} />
                    </span>
                    <span className="grow">
                      <b>Test your knowledge</b>
                      <small>{s.seenPatterns.includes(pat.id) ? 'Concept lesson and quiz · replay anytime' : 'Concept lesson and quiz · start here'}</small>
                    </span>
                    <Icon name="chevronRight" size={18} />
                  </button>
                </li>
              )}
              {rows.map(e => {
                const p = problemById.get(e.slug)
                if (!p)
                  return (
                    <li key={e.slug}>
                      <a className="row link locked" href={`https://leetcode.com/problems/${e.slug}/`} target="_blank" rel="noreferrer">
                        <span className="grow">
                          <b>{e.title}</b>
                          <small>Not in LeetLadder yet · open on LeetCode</small>
                        </span>
                        <span className="pill">Soon</span>
                        <Icon name="external" size={16} />
                      </a>
                    </li>
                  )
                const c = s.cards[p.id]
                const [label, tone] = !c
                  ? ['New', '']
                  : c.mastered
                    ? ['Mastered', 'green']
                    : c.due < day
                      ? [`${daysLate(c, day)}d late`, daysLate(c, day) >= 7 ? 'red' : 'orange']
                      : c.due === day
                        ? ['Due', 'orange']
                        : [`In ${daysUntil(day, c.due)}d`, '']
                return (
                  <li key={p.id}>
                    <button className="row link" onClick={() => open(p.id)}>
                      <span className="grow">
                        <b>{p.title}</b>
                        <small>{p.difficulty}</small>
                      </span>
                      {c && !c.prior && <span className="done-dot" role="img" aria-label="Completed" />}
                      <span className={`pill ${tone}`}>{label}</span>
                      <Icon name="chevronRight" size={18} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </details>
        )
      })}
      {s.list === 'nc250' && (
        <div className="card muted">The other {NC250_PENDING} NeetCode 250 problems will be listed here soon.</div>
      )}
    </div>
  )
}

function Progress({
  s,
  setS,
  day,
  account,
}: {
  s: State
  setS: (f: State | ((s: State) => State)) => void
  day: string
  account: ReactNode
}) {
  const lvl = level(s.xp)
  const [lo, hi] = [50 * (lvl - 1) ** 2, 50 * lvl ** 2]
  const since = addDays(day, -365)
  const recent = Object.entries(s.activity)
    .filter(([d]) => d > since)
    .reduce((n, [, c]) => n + c, 0)
  const mastered = Object.values(s.cards).filter(c => c.mastered).length
  const builtPatterns = allPatterns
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
          <small className="muted">Best {bestStreak(s.activity, s.repaired)}</small>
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

      <h3 className="section-title">Medals</h3>
      <div className="medals card">
        {builtPatterns.map(p => {
          const m = medal(patternProblems(p.id), s.cards)
          return (
            <div key={p.id} className="medal-item">
              <span className={`medal big ${m ?? 'none'}`}>
                <Icon name="check" size={20} />
              </span>
              <b>{p.name}</b>
              <small className="muted">{m ? `${m[0].toUpperCase()}${m.slice(1)}` : 'Solve all to earn bronze'}</small>
            </div>
          )
        })}
      </div>
      <p className="muted list-note">Bronze: solve every problem in a pattern. Silver: pass a review on each. Gold: master them all.</p>

      <h3 className="section-title">Achievements</h3>
      <div className="badges">
        {ACHIEVEMENTS.map(a => {
          const got = s.badges.includes(a.id)
          return (
            <div key={a.id} className={`card badge ${got ? 'got' : ''}`}>
              <span className="badge-icon">
                <Icon name={got ? 'check' : 'flame'} size={18} />
              </span>
              <b>{a.name}</b>
              <small className="muted">{a.desc}</small>
            </div>
          )
        })}
      </div>

      <h3 className="section-title">Appearance</h3>
      <ul className="list">
        <li className="row">
          <span className="grow">
            <b>Theme</b>
          </span>
          <div className="segmented small">
            {(['system', 'light', 'dark'] as Theme[]).map(t => (
              <button key={t} className={s.theme === t ? 'on' : ''} onClick={() => setS(s => ({ ...s, theme: t }))}>
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </li>
        <li className="row">
          <span className="grow">
            <b>Color</b>
            <small>{s.palette[0].toUpperCase() + s.palette.slice(1)}</small>
          </span>
          <div className="swatches">
            {PALETTES.map((p: Palette) => (
              <button
                key={p}
                className={`swatch ${p} ${s.palette === p ? 'on' : ''}`}
                aria-label={`${p} palette`}
                onClick={() => setS(s => ({ ...s, palette: p }))}
              />
            ))}
          </div>
        </li>
      </ul>

      {account}

      <h3 className="section-title">Settings</h3>
      <ul className="list">
        <li className="row">
          <span className="grow">
            <b>Your path</b>
            <small>Where new problems come from</small>
          </span>
          <div className="segmented small">
            {LISTS.map(l => (
              <button key={l.id} className={s.path === l.id ? 'on' : ''} onClick={() => setS(s => ({ ...s, path: l.id, list: l.id }))}>
                {l.short}
              </button>
            ))}
          </div>
        </li>
        <li className="row">
          <span className="grow">
            <b>Sound effects</b>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            aria-label="Sound effects"
            checked={!s.muted}
            onChange={e => setS(s => ({ ...s, muted: !e.target.checked }))}
          />
        </li>
        <li className="row">
          <span className="grow">
            <b>New problems per day</b>
            <small>Reviews always come first</small>
          </span>
          <div className="segmented small">
            {[1, 2, 3].map(n => (
              <button key={n} className={s.newPerDay === n ? 'on' : ''} onClick={() => setS(s => ({ ...s, newPerDay: n }))}>
                {n}
              </button>
            ))}
          </div>
        </li>
        <li className="row">
          <span className="grow">
            <b>Longest gap between reviews</b>
            <small>Even easy problems come back at least this often</small>
          </span>
          <div className="segmented small">
            {MAX_GAPS.map(n => (
              <button key={n} className={s.maxGap === n ? 'on' : ''} onClick={() => setS(s => ({ ...s, maxGap: n }))}>
                {n}d
              </button>
            ))}
          </div>
        </li>
        <li>
          <button className="row link" onClick={() => setS(s => ({ ...s, onboarded: false }))}>
            <span className="grow">
              <b>Redo setup</b>
              <small>Experience, path, already-solved checklist, pace. Progress is kept.</small>
            </span>
            <Icon name="chevronRight" size={18} />
          </button>
        </li>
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
