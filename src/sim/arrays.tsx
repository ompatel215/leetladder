import { Chip, Empty, Row, type Sim } from './Simulate'

// Simulations for the Arrays & Hashing pattern (ADR-0019). Each is a state machine: moves(s) are the valid
// next taps; the demo replays the first, "your turn" accepts any.

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

// --- Contains Duplicate: a "seen" set; stop at the first number already in it -------------------------------
type DupS = { nums: number[]; i: number; seen: number[]; found: boolean | null }
export const containsDuplicate: Sim<DupS, { nums: number[] }> = {
  demo: { nums: [1, 2, 3, 1] },
  practice: { nums: [5, 9, 2, 7, 9, 4] },
  start: ({ nums }) => ({ nums, i: 0, seen: [], found: null }),
  moves: s => {
    if (s.found !== null) return []
    if (s.i === s.nums.length) return [{ target: 'none', say: 'Every number was new: no duplicates.', next: { ...s, found: false } }]
    const n = s.nums[s.i]
    return s.seen.includes(n)
      ? [{ target: `seen:${n}`, say: `${n} is already in seen: that's a duplicate. Stop here.`, next: { ...s, found: true } }]
      : [{ target: 'add', say: `${n} isn't in seen yet. Add it and move on.`, next: { ...s, seen: [...s.seen, n], i: s.i + 1 } }]
  },
  nudge: (s, t) => {
    const n = s.nums[s.i]
    if (t === 'add') return `Look first: ${n} is already in seen. Tap it there.`
    if (t.startsWith('seen:')) return `${n} isn't in seen, so it's new. Add it.`
    return 'Work on the highlighted number: is it already in seen?'
  },
  phase: s => (s.i < s.nums.length ? `Is ${s.nums[s.i]} already in seen?` : 'Reached the end'),
  done: s => (s.found ? 'Duplicate found in one pass: O(n) time, O(n) space for the set.' : 'No duplicates: every number was new.'),
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="nums">
        {s.nums.map((n, k) => (
          <span key={k} className={`sim-chip done ${k === s.i && s.found === null ? 'cur' : k < s.i ? 'faded' : ''}`}>{n}</span>
        ))}
      </Row>
      <Row label="seen (a set)">{s.seen.length ? s.seen.map(n => <Chip key={n} id={`seen:${n}`} label={n} hot={hot} onTap={onTap} />) : <Empty />}</Row>
      {s.found === null && s.i < s.nums.length && <Chip id="add" label={`Add ${s.nums[s.i]} to seen`} hot={hot} onTap={onTap} />}
      {s.found === null && s.i === s.nums.length && <Chip id="none" label="Reached the end: no duplicates" hot={hot} onTap={onTap} />}
    </div>
  ),
}

// --- Two Sum: for each number, look for its partner (target - n) in the map, else remember it --------------
type TwoS = { nums: number[]; target: number; i: number; seen: [number, number][]; answer: [number, number] | null }
export const twoSum: Sim<TwoS, { nums: number[]; target: number }> = {
  demo: { nums: [2, 7, 11, 15], target: 9 },
  practice: { nums: [3, 1, 6, 7, 4], target: 10 },
  start: ({ nums, target }) => ({ nums, target, i: 0, seen: [], answer: null }),
  moves: s => {
    if (s.answer || s.i === s.nums.length) return []
    const n = s.nums[s.i]
    const need = s.target - n
    const hit = s.seen.find(([v]) => v === need)
    return hit
      ? [{ target: `seen:${need}`, say: `${n} needs ${s.target} - ${n} = ${need}, and ${need} is in the map at index ${hit[1]}. Pair found.`, next: { ...s, answer: [hit[1], s.i] } }]
      : [{ target: 'add', say: `${n} needs ${need}, which isn't in the map yet. Remember ${n} at index ${s.i}.`, next: { ...s, seen: [...s.seen, [n, s.i]], i: s.i + 1 } }]
  },
  nudge: (s, t) => {
    const n = s.nums[s.i]
    const need = s.target - n
    if (t === 'add') return `Check first: ${n} needs ${need}, and ${need} is already in the map.`
    if (t.startsWith('seen:')) return `${n} needs ${s.target} - ${n} = ${need}. That's not it.`
    return 'Work on the highlighted number.'
  },
  phase: s => (s.answer ? 'Found' : `${s.nums[s.i]} needs ${s.target - s.nums[s.i]}. Is it in the map?`),
  done: s => `Answer: indices [${s.answer?.join(', ')}]. One pass with a map: O(n).`,
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label={`nums · target = ${s.target}`}>
        {s.nums.map((n, k) => (
          <span key={k} className={`sim-chip done ${k === s.i && !s.answer ? 'cur' : k < s.i ? 'faded' : ''}`}>{n}</span>
        ))}
      </Row>
      <Row label="map: value → index">
        {s.seen.length ? s.seen.map(([v, k]) => <Chip key={v} id={`seen:${v}`} label={`${v} → ${k}`} hot={hot} onTap={onTap} />) : <Empty />}
      </Row>
      {!s.answer && s.i < s.nums.length && <Chip id="add" label={`Remember ${s.nums[s.i]}`} hot={hot} onTap={onTap} />}
    </div>
  ),
}

// --- Valid Anagram: count up with s, down with t, then every count must be zero -----------------------------
type AnaS = { s: string; t: string; i: number; j: number; count: [string, number][]; verdict: boolean | null }
const bump = (count: [string, number][], c: string, d: number): [string, number][] =>
  count.some(([k]) => k === c) ? count.map(([k, v]) => [k, k === c ? v + d : v]) : [...count, [c, d]]
export const validAnagram: Sim<AnaS, { s: string; t: string }> = {
  demo: { s: 'rat', t: 'tar' },
  practice: { s: 'apple', t: 'paper' },
  start: ({ s, t }) => ({ s, t, i: 0, j: 0, count: [], verdict: null }),
  moves: s => {
    if (s.verdict !== null) return []
    if (s.i < s.s.length) {
      const c = s.s[s.i]
      return [{ target: `s:${s.i}`, say: `'${c}' from s: count it up.`, next: { ...s, count: bump(s.count, c, 1), i: s.i + 1 } }]
    }
    if (s.j < s.t.length) {
      const c = s.t[s.j]
      return [{ target: `t:${s.j}`, say: `'${c}' from t: count it down.`, next: { ...s, count: bump(s.count, c, -1), j: s.j + 1 } }]
    }
    const ok = s.count.every(([, v]) => v === 0)
    return [{ target: ok ? 'yes' : 'no', say: ok ? 'Every count is zero: same letters, same amounts.' : "Some count isn't zero: the letters differ.", next: { ...s, verdict: ok } }]
  },
  nudge: s =>
    s.i < s.s.length ? 'Count s first, left to right.' : s.j < s.t.length ? 'Now count t down, left to right.' : 'Look at the counts: are they all zero?',
  phase: s => (s.i < s.s.length ? 'Step 1 · Count up each letter of s' : s.j < s.t.length ? 'Step 2 · Count down each letter of t' : 'Step 3 · Are all counts zero?'),
  done: s => (s.verdict ? `"${s.s}" and "${s.t}" are anagrams. Two passes: O(n).` : `"${s.s}" and "${s.t}" are not anagrams.`),
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="s">{[...s.s].map((c, k) => <Chip key={k} id={`s:${k}`} label={c} used={k < s.i} hot={hot} onTap={onTap} />)}</Row>
      <Row label="t">{[...s.t].map((c, k) => <Chip key={k} id={`t:${k}`} label={c} used={k < s.j} hot={hot} onTap={onTap} />)}</Row>
      <Row label="count">{s.count.length ? s.count.map(([c, v]) => <span key={c} className={`sim-chip done ${v ? 'off' : ''}`}>{`${c}: ${v}`}</span>) : <Empty />}</Row>
      {s.i === s.s.length && s.j === s.t.length && s.verdict === null && (
        <div className="sim-chips">
          <Chip id="yes" label="All zero: anagram" hot={hot} onTap={onTap} />
          <Chip id="no" label="Not all zero" hot={hot} onTap={onTap} />
        </div>
      )}
    </div>
  ),
}

// --- Group Anagrams: words with the same letters share a key; drop each word in its group --------------------
type GrpS = { strs: string[]; i: number; groups: [string, string[]][] }
const keyOf = (w: string) => [...w].sort().join('')
export const groupAnagrams: Sim<GrpS, { strs: string[] }> = {
  demo: { strs: ['eat', 'tea', 'tan', 'ate', 'nat', 'bat'] },
  practice: { strs: ['dog', 'cat', 'god', 'act', 'odg', 'tac'] },
  start: ({ strs }) => ({ strs, i: 0, groups: [] }),
  moves: s => {
    if (s.i === s.strs.length) return []
    const w = s.strs[s.i]
    const k = keyOf(w)
    const next = { ...s, i: s.i + 1 }
    return s.groups.some(([g]) => g === k)
      ? [{ target: `g:${k}`, say: `"${w}" has letters ${k}: same key as that group, so it joins it.`, next: { ...next, groups: s.groups.map(([g, ws]) => [g, g === k ? [...ws, w] : ws] as [string, string[]]) } }]
      : [{ target: 'new', say: `"${w}" has letters ${k}: no group has that key yet, so start one.`, next: { ...next, groups: [...s.groups, [k, [w]] as [string, string[]]] } }]
  },
  nudge: s => {
    const w = s.strs[s.i]
    const k = keyOf(w)
    return s.groups.some(([g]) => g === k) ? `"${w}" sorts to ${k}, and that group already exists.` : `No group has key ${k} yet: start a new one.`
  },
  phase: s => (s.i < s.strs.length ? `Where does "${s.strs[s.i]}" go? (its letters sorted: ${keyOf(s.strs[s.i])})` : 'All grouped'),
  done: s =>
    `${plural(s.groups.length, 'group')}: ${s.groups.map(([, ws]) => `[${ws.join(', ')}]`).join(' ')}. The recommended solution uses letter counts as the key instead of sorting: same idea, O(n·k).`,
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="words">
        {s.strs.map((w, k) => (
          <span key={k} className={`sim-chip done ${k === s.i ? 'cur' : k < s.i ? 'faded' : ''}`}>{w}</span>
        ))}
      </Row>
      <Row label="groups (key → words)">
        {s.groups.map(([g, ws]) => (
          <Chip key={g} id={`g:${g}`} label={`${g} → ${ws.join(', ')}`} hot={hot} onTap={onTap} />
        ))}
        {s.i < s.strs.length && <Chip id="new" label="+ New group" hot={hot} onTap={onTap} />}
      </Row>
    </div>
  ),
}

// --- Product of Array Except Self: left products, then multiply in right products -------------------------
type ProdS = { nums: number[]; res: (number | null)[]; pass: 'left' | 'right' | 'done'; i: number; run: number }
export const productExceptSelf: Sim<ProdS, { nums: number[] }> = {
  demo: { nums: [1, 2, 3, 4] },
  practice: { nums: [2, 3, 4, 5] },
  start: ({ nums }) => ({ nums, res: nums.map(() => null), pass: 'left', i: 0, run: 1 }),
  moves: s => {
    if (s.pass === 'done') return []
    const res = [...s.res]
    if (s.pass === 'left') {
      res[s.i] = s.run
      const last = s.i === s.nums.length - 1
      return [
        {
          target: `res:${s.i}`,
          say: `res[${s.i}] = product of everything left of it = ${s.run}. Then the running product × ${s.nums[s.i]} = ${s.run * s.nums[s.i]}.`,
          next: last ? { ...s, res, pass: 'right', i: s.i, run: 1 } : { ...s, res, i: s.i + 1, run: s.run * s.nums[s.i] },
        },
      ]
    }
    res[s.i] = (res[s.i] ?? 1) * s.run
    return [
      {
        target: `res:${s.i}`,
        say: `res[${s.i}] × product of everything right of it (${s.run}) = ${res[s.i]}. Running product × ${s.nums[s.i]} = ${s.run * s.nums[s.i]}.`,
        next: s.i === 0 ? { ...s, res, pass: 'done' } : { ...s, res, i: s.i - 1, run: s.run * s.nums[s.i] },
      },
    ]
  },
  nudge: s => (s.pass === 'left' ? 'The first pass goes left to right: fill the next box.' : 'The second pass goes right to left: update the next box from the end.'),
  phase: s => (s.pass === 'left' ? `Pass 1 → · product of everything to the left: ${s.run}` : `Pass 2 ← · product of everything to the right: ${s.run}`),
  done: s => `res = [${s.res.join(', ')}]. Two passes, no division: O(n) time, O(1) extra space.`,
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="nums">
        {s.nums.map((n, k) => (
          <span key={k} className={`sim-chip done ${k === s.i && s.pass !== 'done' ? 'cur' : ''}`}>{n}</span>
        ))}
      </Row>
      <Row label="res">
        {s.res.map((v, k) => (
          <Chip key={k} id={`res:${k}`} label={v ?? '?'} hot={hot} onTap={onTap} />
        ))}
      </Row>
    </div>
  ),
}

// --- Longest Consecutive Sequence: only start counting at numbers with no n - 1, then walk up ---------------
type LcsS = { nums: number[]; set: number[]; i: number; run: number | null; len: number; best: number }
const lcsNext = (s: LcsS): LcsS => ({ ...s, i: s.i + 1, run: null, len: 0 })
export const longestConsecutive: Sim<LcsS, { nums: number[] }> = {
  demo: { nums: [100, 4, 200, 1, 3, 2] },
  practice: { nums: [9, 1, 4, 7, 3, 2, 8] },
  start: ({ nums }) => ({ nums, set: [...new Set(nums)], i: 0, run: null, len: 0, best: 0 }),
  moves: s => {
    if (s.i === s.set.length) return []
    const n = s.set[s.i]
    if (s.run === null)
      return s.set.includes(n - 1)
        ? [{ target: 'skip', say: `${n - 1} is in the set, so ${n} is in the middle of a run. Skip it.`, next: lcsNext(s) }]
        : [{ target: 'start', say: `${n - 1} isn't in the set, so a run starts at ${n}.`, next: { ...s, run: n, len: 1 } }]
    const nxt = s.run + s.len
    return s.set.includes(nxt)
      ? [{ target: `set:${nxt}`, say: `${nxt} is in the set: the run grows to ${s.len + 1}.`, next: { ...s, len: s.len + 1 } }]
      : [{ target: 'end', say: `${nxt} isn't there: the run from ${s.run} has length ${s.len}.`, next: lcsNext({ ...s, best: Math.max(s.best, s.len) }) }]
  },
  nudge: s => {
    const n = s.set[s.i]
    if (s.run === null) return s.set.includes(n - 1) ? `${n - 1} is in the set, so ${n} isn't the start of a run.` : `${n - 1} isn't in the set: ${n} starts a run.`
    const nxt = s.run + s.len
    return s.set.includes(nxt) ? `Keep walking: is ${nxt} in the set?` : `${nxt} isn't in the set, so the run ends.`
  },
  phase: s =>
    s.i === s.set.length
      ? 'Done'
      : s.run === null
        ? `Does a run start at ${s.set[s.i]}? (is ${s.set[s.i] - 1} in the set?)`
        : `Walking up from ${s.run}: is ${s.run + s.len} in the set?`,
  done: s => `Longest run: ${s.best}. Each number is walked at most once, so it's O(n).`,
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="set">
        {[...s.set]
          .sort((a, b) => a - b)
          .map(n => (
            <Chip key={n} id={`set:${n}`} label={n} used={s.run !== null && n >= s.run && n < s.run + s.len} hot={hot} onTap={onTap} />
          ))}
      </Row>
      <Row label="checking">{s.i < s.set.length ? <span className="sim-chip done cur">{s.set[s.i]}</span> : <Empty />}</Row>
      <Row label={`run · best so far = ${s.best}`}>
        {s.run !== null ? <span className="sim-chip done">{`${s.run} … ${s.run + s.len - 1} (length ${s.len})`}</span> : <Empty />}
      </Row>
      {s.i < s.set.length && (
        <div className="sim-chips">
          {s.run === null ? (
            <>
              <Chip id="start" label="Starts a run" hot={hot} onTap={onTap} />
              <Chip id="skip" label="Not a start (n − 1 exists)" hot={hot} onTap={onTap} />
            </>
          ) : (
            <Chip id="end" label="Run ends here" hot={hot} onTap={onTap} />
          )}
        </div>
      )}
    </div>
  ),
}

// --- Encode and Decode Strings: write length#word for each; read a length, then take that many characters ----
type CodecS = { strs: string[]; i: number; encoded: string; pos: number; want: number | null; out: string[] }
export const encodeDecode: Sim<CodecS, { strs: string[] }> = {
  demo: { strs: ['neet', 'code', 'love', 'you'] },
  practice: { strs: ['a#b', '', 'hi'] },
  start: ({ strs }) => ({ strs, i: 0, encoded: '', pos: 0, want: null, out: [] }),
  moves: s => {
    if (s.i < s.strs.length) {
      const w = s.strs[s.i]
      return [{ target: `w:${s.i}`, say: `Write "${w}" as its length, a #, then the word: ${w.length}#${w}.`, next: { ...s, encoded: s.encoded + `${w.length}#${w}`, i: s.i + 1 } }]
    }
    if (s.pos === s.encoded.length) return []
    if (s.want === null) {
      const j = s.encoded.indexOf('#', s.pos)
      const n = Number(s.encoded.slice(s.pos, j))
      return [{ target: 'len', say: `Read up to the first #: the next word has ${plural(n, 'character')}.`, next: { ...s, want: n, pos: j + 1 } }]
    }
    const w = s.encoded.slice(s.pos, s.pos + s.want)
    return [
      {
        target: 'take',
        say: `Take exactly ${s.want} characters: "${w}". A # inside a word can't confuse us, because we never look for # there.`,
        next: { ...s, out: [...s.out, w], pos: s.pos + s.want, want: null },
      },
    ]
  },
  nudge: s => (s.i < s.strs.length ? 'Encode the words in order, left to right.' : s.want === null ? 'Read the length first.' : 'Now take that many characters.'),
  phase: s => (s.i < s.strs.length ? 'Encode · tap each word in order' : 'Decode · read a length, then take that many characters'),
  done: s => `Decoded back to [${s.out.map(w => `"${w}"`).join(', ')}]. Length prefixes work for any characters, including # and empty strings.`,
  View: ({ s, onTap, hot }) => (
    <div className="sim-board">
      <Row label="words">
        {s.strs.map((w, k) => (
          <Chip key={k} id={`w:${k}`} label={`"${w}"`} used={k < s.i} hot={hot} onTap={onTap} />
        ))}
      </Row>
      <Row label="encoded string">
        {s.encoded ? (
          <code className="sim-tape">
            <span className="faded">{s.encoded.slice(0, s.pos)}</span>
            {s.encoded.slice(s.pos)}
          </code>
        ) : (
          <Empty />
        )}
      </Row>
      <Row label="decoded">{s.out.length ? s.out.map((w, k) => <span key={k} className="sim-chip done">{`"${w}"`}</span>) : <Empty />}</Row>
      {s.i === s.strs.length && s.pos < s.encoded.length && (
        <div className="sim-chips">
          <Chip id="len" label="Read length" hot={hot} onTap={onTap} />
          <Chip id="take" label={s.want === null ? 'Take characters' : `Take ${s.want} characters`} hot={hot} onTap={onTap} />
        </div>
      )}
    </div>
  ),
}
