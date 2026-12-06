import type { ReactNode } from 'react'
import type { Problem } from './data'
import { Icon } from './ui'

// Inline markup used in descriptions: `code` and **bold**.
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part,
      )}
    </>
  )
}

// Parameter names from the starter signature: "def twoSum(self, nums: List[int], target: int)" -> [nums, target]
const params = (starter: string) =>
  (/def \w+\(self,?\s*([^)]*)\)/.exec(starter)?.[1] ?? '')
    .split(',')
    .map(a => a.split(':')[0].trim())
    .filter(Boolean)

const show = (x: unknown) => JSON.stringify(x)

export default function Description({ p, hints }: { p: Problem; hints: number }) {
  const names = params(p.starter)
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
              <li key={h} className="row hint">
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
