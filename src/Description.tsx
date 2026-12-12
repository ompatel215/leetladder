import { useEffect, useRef, type ReactNode } from 'react'
import type { Problem } from './data'
import ExampleVisual from './ExampleVisual'
import { Icon } from './ui'

// Inline markup used in descriptions: `code` and **bold**.
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part,
      )}
    </>
  )
}

// Parameter names from the method's signature: "def twoSum(self, nums: List[int], target: int)" -> [nums, target].
// Matched by name, since starters can open with LeetCode's ListNode/TreeNode/Node class (commented or in a docstring).
// Codec-style problems name a class, so they fall back to the first uncommented method.
const params = (starter: string, fn: string): string[] =>
  (
    (
      new RegExp(`def ${fn}\\(self,?\\s*([^)]*)\\)`).exec(starter) ??
      /def \w+\(self,?\s*([^)]*)\)/.exec(starter.replace(/^\s*#.*$/gm, ''))
    )?.[1] ?? ''
  )
    .split(',')
    .map(a => a.split(':')[0].trim())
    .filter(Boolean)

const show = (x: unknown) => JSON.stringify(x)

export default function Description({ p, hints }: { p: Problem; hints: number }) {
  // Bring each newly opened hint into view; it's at the bottom of a long description.
  const newest = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!hints) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    newest.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' })
  }, [hints])
  const names = params(p.starter, p.fn)
  const blocks: ReactNode[] = p.description.statement.split('\n\n').map((block, i) =>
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
  )
  return (
    <div className="description">
      {blocks}

      {p.description.examples.map((e, i) => (
        <div key={i} className="example">
          <h4>Example {i + 1}</h4>
          <pre>
            <b>Input: </b>
            {e.ops ? `${show(e.ops)}\n${show(e.args)}` : e.args.map((a, k) => `${names[k] ?? `arg${k + 1}`} = ${show(a)}`).join(', ')}
            {'\n'}
            <b>Output: </b>
            {show(e.expected)}
            {e.explanation && (
              <>
                {'\n'}
                <b>Explanation: </b>
                <span className="why">{e.explanation}</span>
              </>
            )}
          </pre>
          {!e.ops && <ExampleVisual id={p.id} args={e.args} expected={e.expected} />}
        </div>
      ))}

      <h4>Constraints</h4>
      <ul className="constraints">
        {p.description.constraints.map(c => (
          <li key={c}>
            <Rich text={c} />
          </li>
        ))}
      </ul>

      <div className="goal">
        <Icon name="bulb" size={18} />
        <span>
          Aim for <b>{p.complexity.time}</b> time and <b>{p.complexity.space}</b> extra space.
        </span>
      </div>

      {hints > 0 && (
        <>
          <h4>Hints</h4>
          <ul className="list">
            {p.hints.slice(0, hints).map((h, i) => (
              <li key={h} ref={i === hints - 1 ? newest : undefined} className="row hint">
                <span className="row-icon">{i + 1}</span>
                <Rich text={h} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
