import type { ListId } from './catalog'
import type { Activity, Card, MaxGap, Prior } from './srs'

export type Experience = 'beginner' | 'some' | 'ready'
export type Theme = 'system' | 'light' | 'dark'
export const PALETTES = ['indigo', 'ocean', 'sunset', 'forest', 'candy'] as const
export type Palette = (typeof PALETTES)[number]

export type State = {
  xp: number
  cards: Record<string, Card>
  seenPatterns: string[]
  activity: Activity
  repaired: string[] // missed days refilled by a reignite
  repairs: string[] // days a reignite was used (once per week)
  today: { day: string; newCount: number; solved: string[] } // today's plan progress
  resume: string | null // problem opened but not yet solved
  list: ListId // list being browsed in Learn
  path: ListId // list Today draws new problems from
  experience: Experience
  onboarded: boolean
  prior: Record<string, Prior> // checklist answers, kept for problems not built yet
  theme: Theme
  palette: Palette
  newPerDay: number
  maxGap: MaxGap // longest a problem goes before it comes back
  navCollapsed: boolean
  muted: boolean
  badges: string[] // achievements already unlocked
  levelSeen: number // highest level already celebrated
  syncNudgeDismissed: boolean // "save your progress across devices" banner
  mySolutions: Record<string, string> // problem id -> the learner's latest passing code
  drafts: Record<string, { code: string; blank?: string }> // unsaved code per problem (blank: from the old second editor)
  settingsAt: number // when a setting last changed (ms), so the newest settings win across devices
}

// Preferences that follow the account: the most recently changed side wins when devices sync (sync.ts).
export const SETTINGS = [
  'onboarded',
  'experience',
  'list',
  'path',
  'newPerDay',
  'maxGap',
  'theme',
  'palette',
  'muted',
  'navCollapsed',
  'syncNudgeDismissed',
] as const satisfies readonly (keyof State)[]

// Stamps settingsAt whenever an update changes a setting.
export function stampSettings(prev: State, next: State): State {
  return SETTINGS.some(k => prev[k] !== next[k]) ? { ...next, settingsAt: Date.now() } : next
}

const KEY = 'leetladder'
export const EMPTY: State = {
  xp: 0,
  cards: {},
  seenPatterns: [],
  activity: {},
  repaired: [],
  repairs: [],
  today: { day: '', newCount: 0, solved: [] },
  resume: null,
  list: 'nc150',
  path: 'nc150',
  experience: 'some',
  onboarded: false,
  prior: {},
  theme: 'system',
  palette: 'indigo',
  newPerDay: 2,
  maxGap: 30,
  navCollapsed: false,
  muted: false,
  badges: [],
  levelSeen: 1,
  syncNudgeDismissed: false,
  mySolutions: {},
  drafts: {},
  settingsAt: 0,
}

export function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    // Saves from before onboarding existed: anyone with progress has effectively onboarded.
    const onboarded = saved.onboarded ?? Object.keys(saved.cards ?? {}).length > 0
    return { ...EMPTY, path: saved.list ?? EMPTY.path, ...saved, onboarded }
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
