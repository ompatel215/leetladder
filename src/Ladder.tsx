import { useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { basicSetup } from 'codemirror'
import { EditorView, keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { python } from '@codemirror/lang-python'
import { oneDark } from '@codemirror/theme-one-dark'
import { hasLesson, patternById, type Problem } from './data'
import { FeedbackButton } from './Account'
import Description from './Description'
import { sims } from './sim'
import Simulate from './sim/Simulate'
import Lesson from './Lesson'
import { allPassed, runTests, warmUp, type RunResult } from './runner'
import { sfx } from './sound'
import type { Attempt, Grade } from './srs'
import { Icon } from './ui'

// The app's theme setting wins over the OS setting (see data-theme in App).
const isDark = () => {
  const t = document.documentElement.dataset.theme
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
}

// What a solve returns: the app's suggested grade, and grade(g) to record the learner's pick.
export type PassSummary = {
  suggested: Grade
  reason: string
  xp: number
  review: boolean // false for a practice rep of a problem that isn't due
  preview: (g: Grade) => number // days until the next review for each grade
  grade: (g: Grade) => void
}

type Props = {
  problem: Problem
  onLessonDone: () => void
  onXp: (n: number) => void
  onItem: () => void
  onPass: (a: Attempt, code: string) => PassSummary
  mySolution?: string // the learner's last passing code for this problem
  draft?: { code: string; blank?: string } // code left from an earlier visit
  onDraft: (d: { code: string }) => void
  onBack: () => void
}

// Three tabs, open in any order. One editor holds your code throughout; the concept lesson opens from the
// pattern tag (and from Learn and Today), not as a step.
type Step = 'lesson' | 'code' | 'walkthrough' | 'parsons'
const RUNGS: { name: string; step: Step }[] = [
  { name: 'Code', step: 'code' },
  { name: 'Solution', step: 'walkthrough' },
  { name: 'Rebuild', step: 'parsons' },
]
// The learner's grade decides when the problem comes back. One plain rule each.
const GRADES: { name: string; rule: string }[] = [
  { name: 'Again', rule: 'I couldn’t solve it on my own' },
  { name: 'Hard', rule: 'I solved it, but it was a real struggle' },
  { name: 'Good', rule: 'I solved it with some effort' },
  { name: 'Easy', rule: 'I solved it quickly, no doubts' },
]
const when = (days: number) => (days === 1 ? 'Tomorrow' : `${days} days`)
const CONFETTI_COLORS = ['#5856D6', '#34C759', '#FF9500', '#007AFF', '#FF2D55']

export default function Ladder({ problem: p, onLessonDone, onXp, onItem, onPass, mySolution, draft, onDraft, onBack }: Props) {
  const [step, setStep] = useState<Step>('code') // the lesson is optional, opened from the pattern pill
  // Drafts from the old two-editor layout keep whichever editor had work in it.
  const [code, setCode] = useState(draft ? (draft.code === p.starter && draft.blank ? draft.blank : draft.code) : p.starter)
  const [visited, setVisited] = useState<Step[]>(['code'])
  const [hints, setHints] = useState(0)
  const [viewedSolution, setViewedSolution] = useState(false)
  const [usedParsons, setUsedParsons] = useState(false)
  const [run, setRun] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)
  const [passed, setPassed] = useState<(PassSummary & { secs: number }) | null>(null)
  const [sheet, setSheet] = useState(false)
  const [graded, setGraded] = useState<Grade | null>(null) // the learner's pick; changeable after closing the sheet
  const [start] = useState(() => Date.now())
  const [pane, setPane] = useState<'problem' | 'work'>('problem') // phones show one pane at a time
  useEffect(warmUp, [])

  // Save work as you type (debounced), so leaving, viewing the solution or reloading never loses it.
  const save = useRef(onDraft)
  useEffect(() => {
    save.current = onDraft
  })
  const changed = code !== (draft?.code ?? p.starter)
  useEffect(() => {
    if (!changed || passed) return
    const id = setTimeout(() => save.current({ code }), 500)
    return () => clearTimeout(id)
  }, [code, changed, passed])

  const pattern = patternById(p.pattern)
  const sim = sims[p.id] // an interactive simulation replaces the code puzzle where one exists

  async function runIt() {
    setRunning(true)
    const r = await runTests(p, code)
    setRun(r)
    setRunning(false)
    const allPass = allPassed(r)
    if (!allPass) sfx.wrong()
    else if (passed) sfx.right()
    if (!passed && allPass) {
      sfx.solve()
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.7 }, colors: CONFETTI_COLORS })
      const secs = Math.round((Date.now() - start) / 1000)
      setPassed({ ...onPass({ viewedSolution, hints, usedParsons, minutes: secs / 60 }, code), secs })
      setSheet(true)
    }
  }

  // Switching tabs also flips phones to the work pane. Opening the solution or the puzzle is remembered for
  // the suggested grade, whichever way it's opened.
  function show(st: Step) {
    if (st === 'walkthrough') setViewedSolution(true)
    if (st === 'parsons') setUsedParsons(true)
    setVisited(v => (v.includes(st) ? v : [...v, st]))
    setStep(st)
    setPane('work')
  }
  const tryAgain = () => show('code') // back to your own code, kept as you left it

  const work =
    step === 'code' ? (
      <>
        <Editor value={code} onChange={setCode} />
        <div className="actions">
          <button className="btn filled" onClick={runIt} disabled={running}>
            <Icon name="play" size={16} /> {running ? 'Running…' : 'Run tests'}
          </button>
          {hints < p.hints.length && !viewedSolution && (
            <button
              className="btn tinted"
              onClick={() => {
                setHints(h => h + 1)
                setPane('problem') // on phones the hint shows in the Problem pane
              }}
            >
              <Icon name="bulb" size={16} /> Hint {hints + 1} of {p.hints.length}
            </button>
          )}
          {viewedSolution ? (
            <button className="btn plain" onClick={() => show('walkthrough')}>See solution</button>
          ) : (
            <button className="btn plain" onClick={() => show('walkthrough')}>
              I'm stuck, show me
            </button>
          )}
          {passed && !sheet && (
            <button className="btn tinted" onClick={() => setSheet(true)}>
              {passed.review && graded !== null ? `Graded: ${GRADES[graded].name} · Change` : 'Results'}
            </button>
          )}
          {code !== p.starter && (
            <button
              className="btn plain"
              onClick={() => confirm('Reset your code to the starter code?') && setCode(p.starter)}
            >
              Reset
            </button>
          )}
        </div>
        {passed && <ComplexityCard answer={p.complexity.time} onXp={onXp} />}
        {run && <Results p={p} run={run} />}
      </>
    ) : step === 'walkthrough' ? (
      <>
        {mySolution && (
          <details className="card">
            <summary>Your solution (last time you passed)</summary>
            <pre>{mySolution}</pre>
          </details>
        )}
        <details className="card">
          <summary>Start from brute force</summary>
          <pre>{p.brute}</pre>
        </details>
        <h3 className="section-title">
          Recommended · {p.complexity.time} time · {p.complexity.space} space
        </h3>
        <ol className="walk card">
          {p.solution.split('\n').map((line, i) => (
            <li key={i}>
              <pre>{line}</pre>
              {p.lineNotes[i + 1] && <span className="note">{p.lineNotes[i + 1]}</span>}
            </li>
          ))}
        </ol>
        {p.approaches && (
          <>
            <h3 className="section-title">Other approaches</h3>
            {p.approaches.map(a => (
              <details key={a.name} className="card approach">
                <summary>
                  {a.name} · {a.time} time · {a.space} space
                </summary>
                <p className="muted">{a.idea}</p>
                <pre>{a.code}</pre>
              </details>
            ))}
          </>
        )}
        <p className="muted credit">
          Code written for LeetLadder and checked automatically. These are standard approaches; for another explanation,{' '}
          <a className="inline-link" href={p.videoUrl} target="_blank" rel="noreferrer">
            watch NeetCode's video <Icon name="external" size={14} />
          </a>
          .
        </p>
        <div className="actions">
          <button className="btn filled" onClick={() => show('parsons')}>
            {sim ? 'Simulate it' : 'Rebuild it'}
          </button>
          <button className="btn plain" onClick={tryAgain}>Try again</button>
        </div>
      </>
    ) : (
      <>
        {sim ? (
          <Simulate
            sim={sim}
            onDone={() => {
              onXp(10)
              onItem()
            }}
          />
        ) : (
          <>
        <p className="hint-text">Tap the lines in order. Some lines can go in more than one place; any order that works counts. Tap a placed line to send it back.</p>
        <Parsons
          solution={p.solution}
          check={async code => allPassed(await runTests(p, code))}
          onSolved={() => {
            onXp(10)
            onItem()
          }}
        />
          </>
        )}
        <div className="actions">
          <button className="btn filled" onClick={tryAgain}>Try again</button>
        </div>
      </>
    )

  return (
    <div className={`page ${step === 'lesson' ? '' : 'wide'}`}>
      <div className="problem-bar">
        <button className="back" onClick={onBack}>
          <Icon name="chevronLeft" /> Today
        </button>
        <h1>{p.title}</h1>
        <div className="meta">
          <span className={`pill ${p.difficulty}`}>{p.difficulty}</span>
          {hasLesson(p.pattern) ? (
            <button className="pill" onClick={() => setStep('lesson')}>{pattern.name}</button>
          ) : (
            <span className="pill">{pattern.name}</span>
          )}
          <a className="pill" href={p.leetcodeUrl} target="_blank" rel="noreferrer">
            LeetCode <Icon name="external" size={14} />
          </a>
          <FeedbackButton page={p.id} className="pill" label="Report an issue" />
        </div>
      </div>

      <div className="stepper" role="tablist" aria-label="Steps">
        {RUNGS.map(r => (
          <button
            key={r.name}
            role="tab"
            aria-selected={step === r.step}
            className={step === r.step ? 'now' : visited.includes(r.step) ? 'done' : ''}
            onClick={() => show(r.step)}
          >
            <i />
            <span>{r.step === 'parsons' && sim ? 'Simulate' : r.name}</span>
          </button>
        ))}
      </div>

      {step === 'lesson' ? (
        <Lesson
          pattern={pattern}
          onXp={onXp}
          onDone={() => {
            onLessonDone()
            setVisited(v => (v.includes('lesson') ? v : [...v, 'lesson']))
            setStep('code')
          }}
        />
      ) : (
        <>
          <div className="segmented pane-switch" role="tablist">
            <button className={pane === 'problem' ? 'on' : ''} onClick={() => setPane('problem')}>Problem</button>
            <button className={pane === 'work' ? 'on' : ''} onClick={() => setPane('work')}>
              {step === 'walkthrough' ? 'Solution' : step === 'parsons' ? (sim ? 'Simulate' : 'Rebuild') : 'Code'}
            </button>
          </div>
          <div className={`workspace show-${pane}`}>
            <aside className="card panel-left">
              <Description p={p} hints={hints} />
            </aside>
            <section className="panel-right">{work}</section>
          </div>
        </>
      )}

      {sheet && passed && (
        <FinishSheet
          s={passed}
          graded={passed.review ? graded : passed.suggested}
          onGrade={g => {
            passed.grade(g)
            setGraded(g)
          }}
          onClose={() => setSheet(false)}
          onBack={onBack}
        />
      )}
    </div>
  )
}

export function Editor({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView>(null)
  const initial = useRef(value)
  const change = useRef(onChange)
  useEffect(() => {
    change.current = onChange
  })
  // Mount once; external value changes (reset to starter) sync in the effect below.
  useEffect(() => {
    const v = new EditorView({
      doc: initial.current,
      parent: host.current!,
      extensions: [
        basicSetup,
        python(),
        indentUnit.of('    '), // PEP 8 / LeetCode use 4 spaces; CodeMirror defaults to 2, which breaks Python blocks
        EditorState.tabSize.of(4),
        keymap.of([indentWithTab]),
        isDark() ? oneDark : [],
        EditorView.updateListener.of(u => u.docChanged && change.current(u.state.doc.toString())),
      ],
    })
    view.current = v
    return () => v.destroy()
  }, [])
  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
  }, [value])
  return <div className="editor" ref={host} />
}

// What the learner's print() calls wrote, like a terminal.
const Output = ({ text }: { text: string }) => (
  <>
    <h3 className="section-title">Output</h3>
    <pre className="trace stdout">{text}</pre>
  </>
)

function Results({ p, run }: { p: Problem; run: RunResult }) {
  if (run.error)
    return (
      <>
        <h3 className="section-title">Error</h3>
        <pre className="trace">{run.error}</pre>
        {run.stdout && <Output text={run.stdout} />}
      </>
    )
  const show = (x: unknown) => JSON.stringify(x)
  // Design problems read as a call sequence: push(-2) · getMin() …
  const input = (i: number) => {
    const t = p.tests[i]
    return t.ops
      ? t.ops
          .slice(1)
          .map((op, k) => `${op}(${(t.args[k + 1] as unknown[]).map(show).join(', ')})`)
          .join(' · ')
      : `(${t.args.map(show).join(', ')})`
  }
  const expected = (i: number) => {
    const e = p.tests[i].expected
    return show(p.tests[i].ops ? (e as unknown[]).slice(1) : e)
  }
  const got = (i: number) => {
    const g = run.results[i].got
    return show(p.tests[i].ops && Array.isArray(g) ? g.slice(1) : g)
  }
  const passing = run.results.filter(r => r.pass).length
  const rnd = run.random
  const big = run.big
  return (
    <>
      <h3 className="section-title">
        {passing} of {run.results.length} tests passing
      </h3>
      <ul className="list results">
        {run.results.map((r, i) => (
          <li key={i} className={`row ${r.pass ? 'pass' : 'fail'}`}>
            <Icon name={r.pass ? 'check' : 'x'} size={16} />
            <span className="grow">
              <code>
                {input(i)} → {expected(i)}
                {!r.pass && !r.error && <span className="got"> · got {got(i)}</span>}
              </code>
              {r.error && <pre className="trace">{r.error}</pre>}
            </span>
          </li>
        ))}
      </ul>
      {(rnd || big) && (
        <ul className="list results">
          {rnd && (
            <li className={`row ${rnd.passed === rnd.total ? 'pass' : 'fail'}`}>
              <Icon name={rnd.passed === rnd.total ? 'check' : 'x'} size={16} />
              <span className="grow">
                <b>Random tests</b>
                <small>
                  {rnd.timeout
                    ? 'Timed out on random inputs. Infinite loop?'
                    : rnd.passed === rnd.total
                      ? `${rnd.total} of ${rnd.total} passed`
                      : `Failed random case ${rnd.passed + 1} of ${rnd.total}`}
                </small>
                {rnd.fail && (
                  <code>
                    {rnd.fail.case.ops ? 'ops ' + show(rnd.fail.case.ops) + ' ' : ''}input {show(rnd.fail.case.args)} → expected{' '}
                    {show(rnd.fail.expected)}
                    {!rnd.fail.error && <span className="got"> · got {show(rnd.fail.got)}</span>}
                  </code>
                )}
                {rnd.fail?.error && <pre className="trace">{rnd.fail.error}</pre>}
              </span>
            </li>
          )}
          {big && (
            <li className={`row ${big.status === 'pass' ? 'pass' : 'fail'}`}>
              <Icon name={big.status === 'pass' ? 'check' : 'x'} size={16} />
              <span className="grow">
                <b>Large inputs</b>
                <small>
                  {big.status === 'pass'
                    ? `Fast enough (${((big.ms ?? 0) / 1000).toFixed(2)}s)`
                    : big.status === 'slow'
                      ? `Too slow on maximum-size inputs. Aim for ${p.complexity.time}.`
                      : 'Wrong answer or crash on a maximum-size input'}
                </small>
                {big.error && <pre className="trace">{big.error}</pre>}
              </span>
            </li>
          )}
        </ul>
      )}
      {run.stdout && <Output text={run.stdout} />}
    </>
  )
}

// After a pass: XP, time, and the learner's grade. Closing without picking keeps the suggestion; the grade can
// be changed later from the "Graded" button next to Run tests.
function FinishSheet({
  s,
  graded,
  onGrade,
  onClose,
  onBack,
}: {
  s: PassSummary & { secs: number }
  graded: Grade | null
  onGrade: (g: Grade) => void
  onClose: () => void
  onBack: () => void
}) {
  const [changing, setChanging] = useState(false)
  const time = `${Math.floor(s.secs / 60)}:${String(s.secs % 60).padStart(2, '0')}`
  const pickGrade = (g: Grade) => {
    onGrade(g)
    setChanging(false)
  }
  const leave = (then: () => void) => () => {
    if (graded === null) onGrade(s.suggested)
    then()
  }
  const picking = s.review && (graded === null || changing)
  return (
    <div className="backdrop" onClick={leave(onClose)}>
      <div className="sheet" role="dialog" aria-label="Problem solved" onClick={e => e.stopPropagation()}>
        <div className="seal">
          <Icon name="check" size={40} />
        </div>
        <h2>Solved</h2>
        <div className="tiles-row">
          <div className="stat xp"><b>+{s.xp}</b><span>XP</span></div>
          <div className="stat"><b>{time}</b><span>Time</span></div>
          <div className="stat review">
            <b>{!s.review ? '—' : graded === null ? '?' : `${s.preview(graded)}d`}</b>
            <span>Next review</span>
          </div>
        </div>
        {!s.review ? (
          <p className="muted">Practice rep. Your review schedule is unchanged.</p>
        ) : picking ? (
          <>
            <h3 className="grade-title">How did it go?</h3>
            <p className="muted grade-hint">
              Suggested: <b>{GRADES[s.suggested].name}</b>. {s.reason}.
            </p>
            <div className="grades">
              {GRADES.map((g, i) => (
                <button
                  key={g.name}
                  className={`grade g${i} ${i === s.suggested ? 'suggested' : ''} ${i === graded ? 'picked' : ''}`}
                  onClick={() => pickGrade(i as Grade)}
                >
                  <b>{g.name}</b>
                  <small>{g.rule}</small>
                  <span className="when">{when(s.preview(i as Grade))}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          graded !== null && (
            <p className="muted">
              {GRADES[graded].name}. See you {s.preview(graded) === 1 ? 'tomorrow' : `in ${s.preview(graded)} days`}.{' '}
              <button className="inline-link" onClick={() => setChanging(true)}>
                Change
              </button>
            </p>
          )
        )}
        {!picking && (
          <>
            <button className="cta" onClick={onBack}>Continue</button>
            <button className="btn plain wide" onClick={onClose}>Look at my code</button>
          </>
        )}
      </div>
    </div>
  )
}

// Bonus question under the editor after a pass, so the learner can read their loops while answering.
const BIG_O = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)']
function ComplexityCard({ answer, onXp }: { answer: string; onXp: (n: number) => void }) {
  const [pick, setPick] = useState<string | null>(null)
  // Answers outside the five common ones (O(n·k), O(m·n)...) replace the last choice, so one is always right.
  const choices = BIG_O.includes(answer) ? BIG_O : [...BIG_O.slice(0, 4), answer]
  return (
    <div className="card bonus-card">
      <p className="bonus">Bonus +5 XP: what's the time complexity of the optimal solution?</p>
      <div className="choices">
        {choices.map(c => (
          <button
            key={c}
            disabled={pick !== null}
            className={`choice ${pick === null ? '' : c === answer ? 'right' : c === pick ? 'wrong' : ''}`}
            onClick={() => {
              setPick(c)
              if (c === answer) {
                sfx.right()
                onXp(5)
              } else sfx.wrong()
            }}
          >
            {c}
          </button>
        ))}
      </div>
      {pick !== null && <p className="muted">{pick === answer ? 'Right.' : `It's ${answer}.`} The Solution tab explains why, line by line.</p>}
    </div>
  )
}

type Line = { t: string; i: number }
const shuffle = <T,>(a: T[]) => {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// The rebuild puzzle. Many lines can go in more than one place (e.g. res = [] anywhere before it's used), so an
// order counts as solved when it matches the reference or, failing that, when the arranged code passes the tests.
function Parsons({ solution, onSolved, check }: { solution: string; onSolved: () => void; check: (code: string) => Promise<boolean> }) {
  const lines = useMemo(() => solution.split('\n').filter(l => l.trim()), [solution])
  const [pool, setPool] = useState<Line[]>(() => shuffle(lines.map((t, i) => ({ t, i }))))
  const [placed, setPlaced] = useState<Line[]>([])
  const [status, setStatus] = useState<'building' | 'checking' | 'solved' | 'wrong'>('building')
  const solved = status === 'solved'

  function win() {
    setStatus('solved')
    sfx.solve()
    confetti({ particleCount: 70, spread: 60, colors: CONFETTI_COLORS })
    onSolved()
  }

  async function place(l: Line) {
    const next = [...placed, l]
    setPlaced(next)
    setPool(pool.filter(x => x !== l))
    if (next.length < lines.length) {
      if (l.t === lines[next.length - 1]) sfx.right()
      return
    }
    if (next.every((x, k) => x.t === lines[k])) return win()
    setStatus('checking')
    if (await check(next.map(x => x.t).join('\n'))) win()
    else {
      setStatus('wrong')
      sfx.wrong()
    }
  }

  function unplace(l: Line) {
    setPlaced(placed.filter(x => x !== l))
    setPool([...pool, l])
    setStatus('building')
  }

  return (
    <div className="parsons">
      <div className={`placed ${solved ? 'solved' : ''}`}>
        {placed.length === 0 && <p className="placeholder">Your solution builds here</p>}
        {placed.map((l, k) => (
          // Green when it matches the reference position; other positions may still be valid, so no red.
          <button key={l.i} className={`line ${l.t === lines[k] ? 'right' : ''}`} disabled={solved || status === 'checking'} onClick={() => unplace(l)}>
            {l.t}
          </button>
        ))}
        {solved && <p className="solved-msg"><Icon name="check" size={16} /> Rebuilt. +10 XP</p>}
        {status === 'checking' && <p className="muted">Different order from ours. Running it to check…</p>}
        {status === 'wrong' && <p className="muted">That order doesn't pass the tests. Tap a line to send it back and try again.</p>}
      </div>
      {pool.length > 0 && (
        <div className="pool">
          {pool.map(l => (
            <button key={l.i} className="line" onClick={() => place(l)}>
              {l.t}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
