import type { Activity, Card } from './srs'

export type State = {
  xp: number
  cards: Record<string, Card>
  seenPatterns: string[]
  activity: Activity
  repaired: string[] // missed days refilled by a reignite
  repairs: string[] // days a reignite was used (once per week)
  newDay: string // last day a new problem was learned (caps new problems at 1/day)
}

const KEY = 'leetladder'
const EMPTY: State = { xp: 0, cards: {}, seenPatterns: [], activity: {}, repaired: [], repairs: [], newDay: '' }

export function load(): State {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}

export function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // storage blocked (private mode); progress lives for this session only
  }
}

export function exportState(s: State) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }))
  a.download = `leetladder-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export async function importState(f: File): Promise<State> {
  const s = JSON.parse(await f.text())
  if (typeof s?.xp !== 'number' || typeof s?.cards !== 'object') throw new Error('Not a LeetLadder backup')
  return { ...EMPTY, ...s }
}
