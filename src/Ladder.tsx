import { useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { basicSetup } from 'codemirror'
import { EditorView, keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { python } from '@codemirror/lang-python'
import { oneDark } from '@codemirror/theme-one-dark'
import { patternById, type Pattern, type Problem } from './data'
import { runTests, warmUp, type RunResult } from './runner'
import type { Attempt, Grade } from './srs'

export type PassSummary = { grade: Grade; days: number; xp: number; review: boolean }

type Props = {
  problem: Problem
  showPrimer: boolean
  onPrimerDone: () => void
  onXp: (n: number) => void
  onPass: (a: Attempt) => PassSummary
  onBack: () => void
}

type Step = 'primer' | 'code' | 'walkthrough' | 'parsons'
const RUNGS = ['Concept', 'Attempt', 'Understand', 'Rebuild', 'Code it']
const GRADE_MSG = [
  "You learned it today. Tomorrow you'll code it without help.",
  'Solid. A few more reps and it sticks.',
  'Nice, you know this one.',
  'Clean solve! No hints, on time.',
]

export default function Ladder({ problem: p, showPrimer, onPrimerDone, onXp, onPass, onBack }: Props) {
  const [step, setStep] = useState<Step>(showPrimer ? 'primer' : 'code')
  const [code, setCode] = useState(p.starter)
  const [hints, setHints] = useState(0)
  const [viewedSolution, setViewedSolution] = useState(false)
  const [usedParsons, setUsedParsons] = useState(false)
  const [run, setRun] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)
  const [passed, setPassed] = useState<PassSummary | null>(null)
  const [start] = useState(() => Date.now())
  useEffect(warmUp, [])

  const rung = passed ? 5 : step === 'primer' ? 0 : step === 'walkthrough' ? 2 : step === 'parsons' ? 3 : viewedSolution ? 4 : 1

  async function runIt() {
    setRunning(true)
    const r = await runTests(p, code)
    setRun(r)
    setRunning(false)
    if (!passed && !r.error && r.results.length > 0 && r.results.every(t => t.pass)) {
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.7 } })
      setPassed(onPass({ viewedSolution, hints, usedParsons, minutes: (Date.now() - start) / 60000 }))
    }
  }

  function fromBlank() {
    setCode(p.starter)
    setRun(null)
    setStep('code')
  }

  return (
    <div className="ladder">
      <header className="problem-head">
        <button className="link" onClick={onBack}>← Today</button>
        <h2>{p.title}</h2>
        <span className={`diff ${p.difficulty}`}>{p.difficulty}</span>
        <button className="link" onClick={() => setStep('primer')}>{patternById(p.pattern).name}</button>
        <a href={p.leetcodeUrl} target="_blank" rel="noreferrer">LeetCode ↗</a>
      </header>

      <ol className="rungs">
        {RUNGS.map((r, i) => (
          <li key={r} className={i < rung ? 'done' : i === rung ? 'now' : ''}>{r}</li>
        ))}
      </ol>

      {step === 'primer' && (
        <Primer
          pattern={patternById(p.pattern)}
          onXp={onXp}
          onDone={() => {
            onPrimerDone()
            setStep('code')
          }}
        />
      )}

      {step === 'code' && (
        <section>
          <p className="summary">{p.summary}</p>
          <Editor value={code} onChange={setCode} />
          <div className="actions">
            <button className="primary" onClick={runIt} disabled={running}>
              {running ? 'Running…' : 'Run tests'}
            </button>
            {hints < p.hints.length && !viewedSolution && (
              <button onClick={() => setHints(h => h + 1)}>
                Hint {hints + 1}/{p.hints.length}
              </button>
            )}
            {viewedSolution ? (
              <button onClick={() => setStep('walkthrough')}>Walkthrough</button>
            ) : (
              <button
                onClick={() => {
                  setViewedSolution(true)
                  setStep('walkthrough')
                }}
              >
                I'm stuck: show solution
              </button>
            )}
          </div>
          {hints > 0 && (
            <ol className="hints">
              {p.hints.slice(0, hints).map(h => <li key={h}>{h}</li>)}
            </ol>
          )}
          {run && <Results p={p} run={run} />}
          {passed && <Win p={p} s={passed} onXp={onXp} onBack={onBack} />}
        </section>
      )}

      {step === 'walkthrough' && (
        <section>
          <p className="summary">{p.summary}</p>
          <details>
            <summary>Start from brute force</summary>
            <pre>{p.brute}</pre>
          </details>
          <h3>
            Optimal: {p.complexity.time} time · {p.complexity.space} space
          </h3>
          <ol className="walk">
            {p.solution.split('\n').map((line, i) => (
              <li key={i}>
                <pre>{line}</pre>
                {p.lineNotes[i + 1] && <span className="note">{p.lineNotes[i + 1]}</span>}
              </li>
            ))}
          </ol>
          <a href={p.videoUrl} target="_blank" rel="noreferrer">Watch the NeetCode explanation ↗</a>
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                setUsedParsons(true)
                setStep('parsons')
              }}
            >
              Rebuild it: puzzle →
            </button>
            <button onClick={fromBlank}>Code it from blank</button>
          </div>
        </section>
      )}

      {step === 'parsons' && (
        <section>
          <p>Tap the lines in order to rebuild the solution. Tap a placed line to send it back.</p>
          <Parsons solution={p.solution} onSolved={() => onXp(10)} />
          <div className="actions">
            <button className="primary" onClick={fromBlank}>Now code it from blank →</button>
          </div>
        </section>
      )}
    </div>
  )
}

function Editor({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView>(null)
  // Mount once; external value changes (reset to starter) sync in the effect below.
  useEffect(() => {
    const v = new EditorView({
      doc: value,
      parent: host.current!,
      extensions: [
        basicSetup,
        python(),
        keymap.of([indentWithTab]),
        matchMedia('(prefers-color-scheme: dark)').matches ? oneDark : [],
        EditorView.updateListener.of(u => u.docChanged && onChange(u.state.doc.toString())),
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

function Results({ p, run }: { p: Problem; run: RunResult }) {
  if (run.error) return <pre className="results err">{run.error}</pre>
  const show = (x: unknown) => JSON.stringify(x)
  return (
    <div className="results">
      {run.results.map((r, i) => (
        <div key={i} className={r.pass ? 'pass' : 'fail'}>
          {r.pass ? '✓' : '✗'} ({p.tests[i].args.map(show).join(', ')}) → {show(p.tests[i].expected)}
          {!r.pass && <span> · got {r.error ?? show(r.got)}</span>}
        </div>
      ))}
      {run.stdout && <pre>{run.stdout}</pre>}
    </div>
  )
}

function Win({ p, s, onXp, onBack }: { p: Problem; s: PassSummary; onXp: (n: number) => void; onBack: () => void }) {
  const [pick, setPick] = useState<string | null>(null)
  const choices = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)']
  return (
    <div className="win">
      <strong>All tests pass! +{s.xp} XP</strong>
      <p>
        {s.review ? `${GRADE_MSG[s.grade]} Next review in ${s.days} day${s.days === 1 ? '' : 's'}.` : 'Practice rep. Your review schedule is unchanged.'}
      </p>
      <p>Bonus: what's the time complexity of the optimal solution?</p>
      <div className="choices">
        {choices.map(c => (
          <button
            key={c}
            disabled={pick !== null}
            className={pick === null ? '' : c === p.complexity.time ? 'right' : c === pick ? 'wrong' : ''}
            onClick={() => {
              setPick(c)
              if (c === p.complexity.time) onXp(5)
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <button className="primary" onClick={onBack}>Back to today</button>
    </div>
  )
}

function Primer({ pattern, onXp, onDone }: { pattern: Pattern; onXp: (n: number) => void; onDone: () => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [combo, setCombo] = useState(0)
  return (
    <section>
      <h3>Concept: {pattern.name}</h3>
      <ul className="primer">
        {pattern.primer.map(t => <li key={t}>{t}</li>)}
      </ul>
      {pattern.quiz.map((q, qi) => (
        <div className="quiz" key={q.q}>
          <p>{q.q}</p>
          <div className="choices">
            {q.choices.map((c, ci) => (
              <button
                key={c}
                disabled={qi in answers}
                className={!(qi in answers) ? '' : ci === q.answer ? 'right' : ci === answers[qi] ? 'wrong' : ''}
                onClick={() => {
                  setAnswers(a => ({ ...a, [qi]: ci }))
                  if (ci === q.answer) {
                    onXp(5 + combo * 2)
                    setCombo(c => c + 1)
                  } else setCombo(0)
                }}
              >
                {c}
              </button>
            ))}
          </div>
          {qi in answers && <p className="why">{q.why}</p>}
        </div>
      ))}
      {combo >= 2 && <p className="combo">🔥 Combo ×{combo}</p>}
      <button className="primary" onClick={onDone}>Start the problem →</button>
    </section>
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

function Parsons({ solution, onSolved }: { solution: string; onSolved: () => void }) {
  const lines = useMemo(() => solution.split('\n'), [solution])
  const [pool, setPool] = useState<Line[]>(() => shuffle(lines.map((t, i) => ({ t, i }))))
  const [placed, setPlaced] = useState<Line[]>([])
  const solved = placed.length === lines.length && placed.every((l, k) => l.t === lines[k])

  function place(l: Line) {
    const next = [...placed, l]
    setPlaced(next)
    setPool(pool.filter(x => x !== l))
    if (next.length === lines.length && next.every((x, k) => x.t === lines[k])) {
      confetti({ particleCount: 70, spread: 60 })
      onSolved()
    }
  }

  return (
    <div className="parsons">
      <div className="placed">
        {placed.map((l, k) => (
          <button
            key={l.i}
            className={`line ${l.t === lines[k] ? 'right' : 'wrong'}`}
            disabled={solved}
            onClick={() => {
              setPlaced(placed.filter(x => x !== l))
              setPool([...pool, l])
            }}
          >
            {l.t}
          </button>
        ))}
        {solved && <p className="combo">Rebuilt! +10 XP</p>}
      </div>
      <div className="pool">
        {pool.map(l => (
          <button key={l.i} className="line" onClick={() => place(l)}>
            {l.t}
          </button>
        ))}
      </div>
    </div>
  )
}
