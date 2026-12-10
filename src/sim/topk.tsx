import type { Sim } from './Simulate'

// Top K Frequent Elements: count every number, drop each into the bucket for its count, then take from the
// highest bucket down until there are k.
type Input = { nums: number[]; k: number }
type State = Input & {
  counted: number // nums[0..counted) are in the counter
  count: [number, number][] // value -> times seen, in first-seen order
  buckets: number[][] // buckets[c] = values seen exactly c times
  taken: number[]
}

const bucketed = (s: State) => new Set(s.buckets.flat())
// The highest bucket that still has a value to take.
const top = (s: State) => {
  for (let c = s.buckets.length - 1; c > 0; c--) if (s.buckets[c].some(v => !s.taken.includes(v))) return c
  return 0
}

const topk: Sim<State, Input> = {
  demo: { nums: [1, 1, 1, 2, 2, 3], k: 2 },
  practice: { nums: [5, 8, 5, 2, 8, 5, 9, 8, 5], k: 2 },

  start: ({ nums, k }) => ({ nums, k, counted: 0, count: [], buckets: nums.map(() => []).concat([[]]), taken: [] }),

  moves: s => {
    if (s.counted < s.nums.length) {
      const n = s.nums[s.counted]
      const seen = (s.count.find(([v]) => v === n)?.[1] ?? 0) + 1
      const count =
        seen === 1
          ? [...s.count, [n, 1] as [number, number]]
          : s.count.map(([v, c]) => [v, v === n ? c + 1 : c] as [number, number])
      return [
        {
          target: `num:${s.counted}`,
          say: `Count ${n}: seen ${seen} time${seen > 1 ? 's' : ''} so far.`,
          next: { ...s, counted: s.counted + 1, count },
        },
      ]
    }
    const placed = bucketed(s)
    const waiting = s.count.filter(([v]) => !placed.has(v))
    if (waiting.length)
      return waiting.map(([v, c]) => ({
        target: `cnt:${v}`,
        say: `${v} appears ${c} time${c > 1 ? 's' : ''}, so it goes in bucket ${c}.`,
        next: { ...s, buckets: s.buckets.map((b, i) => (i === c ? [...b, v] : b)) },
      }))
    if (s.taken.length === s.k) return []
    const c = top(s)
    return s.buckets[c]
      .filter(v => !s.taken.includes(v))
      .map(v => ({
        target: `b:${v}`,
        say: `Take ${v} from bucket ${c}, the highest one left. ${s.taken.length + 1} of ${s.k}.`,
        next: { ...s, taken: [...s.taken, v] },
      }))
  },

  nudge: (s, target) => {
    if (s.counted < s.nums.length)
      return target.startsWith('num:')
        ? `Go left to right: count the number at position ${s.counted + 1} next.`
        : 'First, count every number.'
    if (bucketed(s).size < s.count.length)
      return target.startsWith('b:')
        ? 'Not yet: put every counted number into a bucket first.'
        : 'Everything is counted. Tap a number in the counter to drop it in its bucket.'
    return target.startsWith('b:')
      ? `Take from the highest non-empty bucket first (bucket ${top(s)}): those are the most frequent.`
      : 'Now take numbers from the buckets, starting with the highest one.'
  },

  phase: s =>
    s.counted < s.nums.length
      ? 'Step 1 · Count each number'
      : bucketed(s).size < s.count.length
        ? 'Step 2 · Put each number in the bucket for its count'
        : `Step 3 · Take from the highest bucket until you have k = ${s.k}`,

  done: s =>
    `Done: the ${s.k} most frequent are [${s.taken.join(', ')}]. Counting and bucketing are each one pass, so this is O(n).`,

  View: ({ s, onTap, hot }) => {
    const placed = bucketed(s)
    const chip = (target: string, label: string, used: boolean) => (
      <button
        key={target}
        className={`sim-chip ${used ? 'used' : ''} ${hot.includes(target) ? 'hot' : ''}`}
        disabled={!onTap || used}
        onClick={() => onTap?.(target)}
      >
        {label}
      </button>
    )
    const max = Math.max(1, ...s.count.map(([, c]) => c))
    return (
      <div className="sim-board">
        <div className="sim-row">
          <small>nums · k = {s.k}</small>
          <div className="sim-chips">{s.nums.map((n, i) => chip(`num:${i}`, String(n), i < s.counted))}</div>
        </div>
        <div className="sim-row">
          <small>counter</small>
          <div className="sim-chips">
            {s.count.length ? (
              s.count.map(([v, c]) => chip(`cnt:${v}`, `${v} × ${c}`, placed.has(v)))
            ) : (
              <span className="muted">empty</span>
            )}
          </div>
        </div>
        <div className="sim-row">
          <small>buckets (index = how many times)</small>
          <div className="sim-buckets">
            {s.buckets.slice(1, max + 1).map((b, i) => (
              <div key={i} className={`sim-bucket ${top(s) === i + 1 && placed.size === s.count.length ? 'active' : ''}`}>
                <div className="sim-chips">{b.map(v => chip(`b:${v}`, String(v), s.taken.includes(v)))}</div>
                <small>{i + 1}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="sim-row">
          <small>answer</small>
          <div className="sim-chips">
            {s.taken.length ? (
              s.taken.map(v => (
                <span key={v} className="sim-chip done">
                  {v}
                </span>
              ))
            ) : (
              <span className="muted">empty</span>
            )}
          </div>
        </div>
      </div>
    )
  },
}

export default topk
