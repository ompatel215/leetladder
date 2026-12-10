import { useState, type ReactNode } from 'react'
import type { Pattern, Section } from './data'
import { Rich } from './Description'
import { sfx } from './sound'

// A sandbox is a scripted walk through one example where the learner makes every move.
type Move = { view: ReactNode; prompt: string; choices: string[]; answer: number; why: string }

function hashMoves(): Move[] {
  const nums = [4, 7, 2, 9, 7, 5]
  const seen: number[] = []
  const moves: Move[] = []
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i]
    const dup = seen.includes(n)
    moves.push({
      view: (
        <div className="sb">
          <div className="tiles">
            {nums.map((x, k) => (
              <span key={k} className={`tile ${k === i ? 'cur' : k < i ? 'past' : ''}`}>{x}</span>
            ))}
          </div>
          <div className="box">
            <small>Seen</small>
            {seen.length === 0 && <em>empty</em>}
            {seen.map(x => (
              <span key={x} className={`chip-sm ${dup && x === n ? 'hit' : ''}`}>{x}</span>
            ))}
          </div>
        </div>
      ),
      prompt: `Is ${n} already in Seen?`,
      choices: ['No, add it', 'Yes, it’s a duplicate'],
      answer: dup ? 1 : 0,
      why: dup ? `${n} is already in Seen. You found the duplicate in a single pass.` : `${n} isn’t there yet, so drop it in and move on.`,
    })
    if (dup) break
    seen.push(n)
  }
  return moves
}

function pairMoves(): Move[] {
  const arr = [1, 3, 4, 6, 8, 11]
  const target = 10
  const moves: Move[] = []
  for (let l = 0, r = arr.length - 1; l < r; ) {
    const sum = arr[l] + arr[r]
    const answer = sum === target ? 2 : sum > target ? 1 : 0
    moves.push({
      view: (
        <div className="sb">
          <div className="tiles">
            {arr.map((x, k) => (
              <span key={k} className={`tile ${k === l || k === r ? 'cur' : k < l || k > r ? 'past' : ''}`}>
                {x}
                {k === l && <b className="ptr">L</b>}
                {k === r && <b className="ptr">R</b>}
              </span>
            ))}
          </div>
          <p className="sb-note">Target {target}</p>
        </div>
      ),
      prompt: `${arr[l]} + ${arr[r]} = ${sum}`,
      choices: ['Move L right', 'Move R left', 'Found it'],
      answer,
      why:
        answer === 2
          ? `Exactly ${target}. Found in ${moves.length + 1} moves, without trying every pair.`
          : answer === 1
            ? 'Too big. R moves left to a smaller number.'
            : 'Too small. L moves right to a bigger number.',
    })
    if (answer === 2) break
    if (answer === 1) r--
    else l++
  }
  return moves
}

function stackMoves(): Move[] {
  const s = '{[()]}'
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
  const pile: string[] = []
  const view = (i: number, p: string[]) => (
    <div className="sb">
      <div className="tiles">
        {[...s].map((c, k) => (
          <span key={k} className={`tile mono ${k === i ? 'cur' : k < i ? 'past' : ''}`}>{c}</span>
        ))}
      </div>
      <div className="pile">
        <small>Pile (top first)</small>
        {p.length === 0 && <em>empty</em>}
        {[...p].reverse().map((c, k) => (
          <span key={k} className="plate mono">{c}</span>
        ))}
      </div>
    </div>
  )
  const moves: Move[] = [...s].map((c, i) => {
    const closer = c in pairs
    const m: Move = {
      view: view(i, [...pile]),
      prompt: `Next character: ${c}`,
      choices: ['Push it', 'Pop and match'],
      answer: closer ? 1 : 0,
      why: closer ? `${c} closes the ${pile[pile.length - 1]} on top. Pop it.` : 'An opener waits on the pile until it’s closed.',
    }
    if (closer) pile.pop()
    else pile.push(c)
    return m
  })
  moves.push({
    view: view(s.length, []),
    prompt: 'End of the string, and the pile is empty. Valid?',
    choices: ['Valid', 'Invalid'],
    answer: 0,
    why: 'Every opener was closed in the right order.',
  })
  return moves
}

const SANDBOXES: Partial<Record<string, () => Move[]>> = { 'arrays-hashing': hashMoves, 'two-pointers': pairMoves, stack: stackMoves }

function MovePlayer({ moves, onDone }: { moves: Move[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const m = moves[i]
  const right = picked === m.answer
  return (
    <div className="sandbox">
      {m.view}
      <p className="prompt">{m.prompt}</p>
      <div className="choices">
        {m.choices.map((c, ci) => (
          <button
            key={c}
            className={`choice ${picked === ci ? (right ? 'right' : 'wrong') : ''}`}
            disabled={right}
            onClick={() => {
              setPicked(ci)
              if (ci === m.answer) sfx.right()
              else sfx.wrong()
            }}
          >
            {c}
          </button>
        ))}
      </div>
      {picked !== null && <p className={`feedback ${right ? 'good' : 'bad'}`}>{right ? m.why : 'Not quite. Look at the picture and try again.'}</p>}
      {right && (
        <button
          className="cta"
          onClick={() => {
            if (i + 1 < moves.length) {
              setI(i + 1)
              setPicked(null)
            } else onDone()
          }}
        >
          {i + 1 < moves.length ? 'Next' : 'Continue'}
        </button>
      )}
    </div>
  )
}

// Paragraphs separated by blank lines; lines starting with "- " become a bulleted list.
function Prose({ text }: { text: string }) {
  return (
    <>
      {text.split('\n\n').map((block, i) =>
        block.startsWith('- ') ? (
          <ul key={i}>
            {block.split('\n').map(l => (
              <li key={l}>
                <Rich text={l.slice(2)} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            <Rich text={block} />
          </p>
        ),
      )}
    </>
  )
}

function SectionCard({ c, onNext }: { c: Section; onNext: () => void }) {
  return (
    <div className="lesson-card" key={c.title}>
      <h2>{c.title}</h2>
      <div className="lesson-prose">
        <Prose text={c.body} />
      </div>
      {c.code && <pre className="lesson-code">{c.code}</pre>}
      {c.table && (
        <table className="lesson-table">
          <tbody>
            {c.table.map(([what, code, cost]) => (
              <tr key={what}>
                <td>{what}</td>
                <td>
                  <code>{code}</code>
                </td>
                <td>{cost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="cta" onClick={onNext}>Continue</button>
    </div>
  )
}

// Beginner lesson for a pattern: what it is, Python operations, how to spot it, a hands-on example, common
// mistakes, then a quiz. Skippable at any point; only finishing marks it done.
export default function Lesson({ pattern, onXp, onDone, onSkip }: { pattern: Pattern; onXp: (n: number) => void; onDone: () => void; onSkip: () => void }) {
  const sandbox = SANDBOXES[pattern.id]
  const [moves] = useState(() => sandbox?.() ?? [])
  const before = pattern.intro.filter(c => !c.after)
  const after = pattern.intro.filter(c => c.after)
  const cards = before.length
  const stages = cards + (sandbox ? 1 : 0) + after.length + pattern.quiz.length
  const [stage, setStage] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [combo, setCombo] = useState(0)
  const next = () => {
    setPicked(null)
    if (stage + 1 < stages) setStage(stage + 1)
    else onDone()
  }

  let body: ReactNode
  const afterStart = cards + (sandbox ? 1 : 0)
  if (stage < cards) {
    body = <SectionCard key={stage} c={before[stage]} onNext={next} />
  } else if (stage >= afterStart && stage < afterStart + after.length) {
    body = <SectionCard key={stage} c={after[stage - afterStart]} onNext={next} />
  } else if (sandbox && stage === cards) {
    body = (
      <div className="lesson-card wide">
        <h2>Try it yourself</h2>
        <MovePlayer
          moves={moves}
          onDone={() => {
            onXp(10)
            next()
          }}
        />
      </div>
    )
  } else {
    const q = pattern.quiz[stage - afterStart - after.length]
    const right = picked === q.answer
    body = (
      <div className="lesson-card" key={stage}>
        <small className="eyebrow">Check</small>
        <h2>{q.q}</h2>
        <div className="choices stack">
          {q.choices.map((c, ci) => (
            <button
              key={c}
              disabled={picked !== null}
              className={`choice ${picked === null ? '' : ci === q.answer ? 'right' : ci === picked ? 'wrong' : ''}`}
              onClick={() => {
                setPicked(ci)
                if (ci === q.answer) {
                  sfx.right()
                  onXp(5 + combo * 2)
                  setCombo(combo + 1)
                } else {
                  sfx.wrong()
                  setCombo(0)
                }
              }}
            >
              {c}
            </button>
          ))}
        </div>
        {picked !== null && (
          <>
            <p className={`feedback ${right ? 'good' : 'bad'}`}>
              {right && combo >= 2 && <strong className="combo">{combo} in a row. </strong>}
              {q.why}
            </p>
            <button className="cta" onClick={next}>{stage + 1 < stages ? 'Continue' : 'Start the problem'}</button>
          </>
        )}
      </div>
    )
  }

  return (
    <section className="lesson">
      <div className="lesson-top">
        <span className="eyebrow">{pattern.name}</span>
        <div className="bar"><i style={{ width: `${(stage / stages) * 100}%` }} /></div>
        <button className="btn plain" onClick={onSkip}>Skip lesson</button>
      </div>
      {body}
    </section>
  )
}
