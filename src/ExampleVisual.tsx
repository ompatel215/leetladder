import type { ReactNode } from 'react'

// Pictures under a problem's examples, like the diagrams on LeetCode, drawn from each example's own data so they
// always match it. Problems without an entry show no picture.
type Draw = (args: unknown[], expected: unknown) => ReactNode

// Vertical bars (heights), optional water on top of each bar, and highlighted bars.
function Bars({ heights, water = [], pick = [], level }: { heights: number[]; water?: number[]; pick?: number[]; level?: [number, number, number] }) {
  const unit = 14
  const gap = 6
  const top = Math.max(1, ...heights.map((h, i) => h + (water[i] ?? 0)))
  const scale = 110 / top
  const w = heights.length * (unit + gap) - gap
  const H = 110 + 18
  return (
    <svg className="viz" viewBox={`-2 -4 ${w + 4} ${H + 6}`} role="img" aria-label="Diagram of the example">
      {level && (
        // the container: from bar i to bar j, filled to the shorter one's height
        <rect className="viz-water" x={level[0] * (unit + gap)} width={(level[1] - level[0]) * (unit + gap) + unit} y={110 - level[2] * scale} height={level[2] * scale} />
      )}
      {heights.map((h, i) => {
        const x = i * (unit + gap)
        return (
          <g key={i}>
            {water[i] > 0 && <rect className="viz-water" x={x} width={unit} y={110 - (h + water[i]) * scale} height={water[i] * scale} />}
            <rect className={pick.includes(i) ? 'viz-bar hi' : 'viz-bar'} x={x} width={unit} y={110 - h * scale} height={h * scale} rx={2} />
            <text className="viz-label" x={x + unit / 2} y={H}>
              {h}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// A row of boxed values; `tone` colors chosen boxes.
function Cells({ values, tone = {}, label }: { values: (string | number)[]; tone?: Record<number, 'hi' | 'good' | 'bad'>; label?: (i: number) => string }) {
  return (
    <div className="viz-cells">
      {values.map((v, i) => (
        <div key={i} className={`viz-cell ${tone[i] ?? ''}`}>
          {label && <small>{label(i)}</small>}
          <span>{v}</span>
        </div>
      ))}
    </div>
  )
}

const Caption = ({ children }: { children: ReactNode }) => <p className="viz-caption">{children}</p>

const VISUALS: Record<string, Draw> = {
  'container-with-most-water': ([height]) => {
    const h = height as number[]
    let best: [number, number, number] = [0, 1, 0]
    for (let i = 0; i < h.length; i++)
      for (let j = i + 1; j < h.length; j++) {
        const area = (j - i) * Math.min(h[i], h[j])
        if (area > best[2]) best = [i, j, area]
      }
    const [i, j] = best
    const water = Math.min(h[i], h[j])
    return (
      <>
        <Bars heights={h} pick={[i, j]} level={[i, j, water]} />
        <Caption>
          Lines at positions {i} and {j}: width {j - i} × height {water} (the shorter line) = {best[2]}.
        </Caption>
      </>
    )
  },

  'trapping-rain-water': ([height]) => {
    const h = height as number[]
    const water = h.map((x, i) => Math.max(0, Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - x))
    return (
      <>
        <Bars heights={h} water={water} />
        <Caption>Blue is trapped water: at each spot, the lower of the tallest bars on its left and right, minus its own height. Total {water.reduce((a, b) => a + b, 0)}.</Caption>
      </>
    )
  },

  'two-sum-ii-input-array-is-sorted': ([numbers, target], expected) => {
    const n = numbers as number[]
    const [a, b] = (expected as number[]).map(k => k - 1)
    return (
      <>
        <Cells values={n} tone={{ [a]: 'hi', [b]: 'hi' }} label={i => String(i + 1)} />
        <Caption>
          Positions {a + 1} and {b + 1} (counting from 1): {n[a]} + {n[b]} = {target as number}.
        </Caption>
      </>
    )
  },

  'valid-palindrome': ([s]) => {
    const clean = [...(s as string).toLowerCase()].filter(c => /[a-z0-9]/.test(c))
    if (!clean.length) return <Caption>After removing everything but letters and digits, nothing is left. An empty string reads the same both ways.</Caption>
    const tone: Record<number, 'good' | 'bad'> = {}
    let bad = -1
    for (let l = 0, r = clean.length - 1; l < r; l++, r--) {
      const t = clean[l] === clean[r] ? 'good' : 'bad'
      tone[l] = tone[r] = t
      if (t === 'bad') {
        bad = l
        break
      }
    }
    return (
      <>
        <Cells values={clean} tone={tone} />
        <Caption>
          {bad < 0
            ? 'Letters and digits only, lowercased. Comparing from both ends inward, every pair matches.'
            : `Comparing from both ends inward: '${clean[bad]}' and '${clean[clean.length - 1 - bad]}' don't match.`}
        </Caption>
      </>
    )
  },

  '3sum': ([nums], expected) => {
    const sorted = [...(nums as number[])].sort((x, y) => x - y)
    const triplets = expected as number[][]
    if (!triplets.length)
      return (
        <>
          <Cells values={sorted} />
          <Caption>Sorted. No three numbers add up to 0.</Caption>
        </>
      )
    return (
      <>
        {triplets.map((t, k) => {
          const used = new Set<number>()
          for (const v of t) used.add(sorted.findIndex((x, i) => x === v && !used.has(i)))
          return <Cells key={k} values={sorted} tone={Object.fromEntries([...used].map(i => [i, 'hi']))} />
        })}
        <Caption>
          Sorted first. Each row is one answer: {triplets.map(t => `${t.join(' + ')} = 0`).join(', ')}.
        </Caption>
      </>
    )
  },
}

export default function ExampleVisual({ id, args, expected }: { id: string; args: unknown[]; expected: unknown }) {
  const draw = VISUALS[id]
  return draw ? <div className="viz-wrap">{draw(args, expected)}</div> : null
}
