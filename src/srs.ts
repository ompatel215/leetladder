import type { Difficulty, ProblemMeta } from './data'

// 0 Again · 1 Hard · 2 Good · 3 Easy
export type Grade = 0 | 1 | 2 | 3
// prior: seeded from onboarding's "already solved" checklist and not yet verified by a real review.
export type Card = { due: string; interval: number; ease: number; reps: number; streak: number; mastered: boolean; prior?: boolean }
export type Prior = 'cold' | 'shaky'
export type Attempt = { viewedSolution: boolean; hints: number; usedParsons: boolean; minutes: number }

const TARGET_MIN: Record<Difficulty, number> = { Easy: 15, Medium: 25, Hard: 40 }
// Learning steps (days) for the first two passes, by grade (Again, Hard, Good, Easy), so the pick matters from day one.
const STEPS = [
  [1, 1, 2, 4],
  [1, 2, 3, 7],
]
const MOD = [0, 0.8, 1.0, 1.3]
const EASE_DELTA = [-0.2, -0.15, 0, 0.15]
const MIN_EASE = 1.3
const MASTERY_STREAK = 3
const MASTERY_GAP = 21
// The longest a problem can go unseen (a setting). Mastered problems come back at this gap to stay warm.
export const MAX_GAPS = [30, 45, 60] as const
export type MaxGap = (typeof MAX_GAPS)[number]

export const today = (d = new Date()) => d.toLocaleDateString('en-CA') // YYYY-MM-DD, local time
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00')
  d.setDate(d.getDate() + n)
  return today(d)
}

// The suggested grade, from evidence of how you passed. The learner picks the final grade (ADR-0002).
export function gradeAttempt(a: Attempt, d: Difficulty): Grade {
  if (a.viewedSolution) return 0
  if (a.hints >= 2 || a.usedParsons) return 1
  if (a.hints === 1 || a.minutes > TARGET_MIN[d]) return 2
  return 3
}

// One-line reason for the suggestion, shown next to it.
export function gradeReason(a: Attempt, d: Difficulty) {
  if (a.viewedSolution) return 'You opened the solution'
  if (a.usedParsons) return 'You used the Rebuild/Simulate step'
  if (a.hints) return `You used ${a.hints} hint${a.hints > 1 ? 's' : ''}`
  return a.minutes > TARGET_MIN[d] ? `No help, over the ${TARGET_MIN[d]} min target` : `No help, under the ${TARGET_MIN[d]} min target`
}

// Days a review is past its due date (0 if not due yet).
export const daysLate = (c: Card, day: string) => Math.max(0, Math.round((Date.parse(day + 'T00:00') - Date.parse(c.due + 'T00:00')) / 864e5))

// Gaps grow exponentially: each pass multiplies the last gap by ease (2.5 to start, up with Easy, down with
// Hard) times 0.8 / 1.0 / 1.3 for Hard / Good / Easy, capped at maxGap. A late review that still went well earns
// credit for the extra days it was remembered (as Anki does): all of them for Easy, half for Good, none for Hard.
export function schedule(c: Card | undefined, g: Grade, day: string, maxGap: number = MAX_GAPS[0]): Card {
  c ??= { due: day, interval: 0, ease: 2.5, reps: 0, streak: 0, mastered: false }
  const ease = Math.max(MIN_EASE, +(c.ease + EASE_DELTA[g]).toFixed(2))
  if (g === 0) return { due: addDays(day, 1), interval: 1, ease, reps: 0, streak: 0, mastered: false }
  const streak = g >= 2 ? c.streak + 1 : 0
  const late = daysLate(c, day)
  const mastered = c.mastered || (streak >= MASTERY_STREAK && c.interval + late >= MASTERY_GAP) // the real gap counts
  const base = c.interval + (g === 3 ? late : g === 2 ? Math.floor(late / 2) : 0)
  const grown = c.reps < STEPS.length ? STEPS[c.reps][g] : Math.max(c.interval + 1, Math.round(base * ease * MOD[g]))
  const interval = mastered ? maxGap : Math.min(grown, maxGap)
  return { due: addDays(day, interval), interval, ease, reps: c.reps + 1, streak, mastered }
}

// Trust but verify: "know it cold" becomes a check-in review 1–3 weeks out, "shaky" within 1–3 days.
// i spreads the due dates so a big checklist doesn't land on one day.
export function seedCard(kind: Prior, i: number, day: string): Card {
  const cold = kind === 'cold'
  const interval = cold ? 7 + (i % 15) : 1 + (i % 3)
  return { due: addDays(day, interval), interval, ease: cold ? 2.5 : 2.3, reps: cold ? 2 : 1, streak: cold ? 1 : 0, mastered: false, prior: true }
}

// A failed problem pulls its earliest-due same-pattern sibling to tomorrow: test the concept, not one answer.
export function pullSibling(cards: Record<string, Card>, problems: ProblemMeta[], failed: ProblemMeta, day: string) {
  const tomorrow = addDays(day, 1)
  const sib = problems
    .filter(p => p.pattern === failed.pattern && p.id !== failed.id && cards[p.id] && cards[p.id].due > tomorrow)
    .sort((a, b) => cards[a.id].due.localeCompare(cards[b.id].due))[0]
  return sib ? { ...cards, [sib.id]: { ...cards[sib.id], due: tomorrow } } : cards
}

export type Activity = Record<string, number> // day -> items done (passes, reviews, puzzles, lessons)
export const REIGNITE_ITEMS = 3
const REIGNITE_MAX_GAP = 2
const REIGNITE_COOLDOWN = 7

const active = (a: Activity, repaired: string[], d: string) => (a[d] ?? 0) > 0 || repaired.includes(d)

// Consecutive active days ending today, or yesterday if today isn't done yet.
export function streakCount(a: Activity, repaired: string[], day: string) {
  let d = active(a, repaired, day) ? day : addDays(day, -1)
  let n = 0
  for (; active(a, repaired, d); d = addDays(d, -1)) n++
  return n
}

// Strict daily streak, but once a week a 1–2 day gap can be refilled by doing REIGNITE_ITEMS today.
export function reigniteOffer(a: Activity, repaired: string[], repairs: string[], day: string) {
  const missed: string[] = []
  let d = addDays(day, -1)
  for (; !active(a, repaired, d); d = addDays(d, -1)) {
    missed.push(d)
    if (missed.length > REIGNITE_MAX_GAP) return null
  }
  if (missed.length === 0 || repairs.some(r => r > addDays(day, -REIGNITE_COOLDOWN))) return null
  return { missed, prior: streakCount(a, repaired, d) }
}

export const level = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1

// Longest run of consecutive active days ever.
export function bestStreak(a: Activity, repaired: string[]) {
  let best = 0
  for (const d of [...Object.keys(a).filter(d => a[d] > 0), ...repaired]) {
    if (active(a, repaired, addDays(d, -1))) continue // only count from the start of each run
    let n = 0
    for (let x = d; active(a, repaired, x); x = addDays(x, 1)) n++
    best = Math.max(best, n)
  }
  return best
}

// Due reviews (oldest first, capped) plus today's remaining new problems, taken in `newOrder` (the chosen list).
// Reviews (excluding setup check-ins) due today or earlier, beyond what fits in one day; 0 means no backlog.
export const backlog = (problems: ProblemMeta[], cards: Record<string, Card>, day: string, maxReviews = 4) =>
  Math.max(0, problems.filter(p => cards[p.id] && !cards[p.id].prior && cards[p.id].due <= day).length - maxReviews)
const catchingUp = (problems: ProblemMeta[], cards: Record<string, Card>, day: string, maxReviews: number) => backlog(problems, cards, day, maxReviews) > 0

export function dailyQueue(
  problems: ProblemMeta[],
  cards: Record<string, Card>,
  day: string,
  newLeft: number,
  maxReviews = 4,
  newOrder = problems,
) {
  const dueAll = problems.filter(p => cards[p.id] && cards[p.id].due <= day).sort((a, b) => cards[a.id].due.localeCompare(cards[b.id].due))
  const due = dueAll.slice(0, maxReviews)
  // Catch-up: with more reviews due than fit in a day, new problems wait. Setup check-ins (prior) don't count,
  // so a long "already solved" checklist doesn't hold a new learner back.
  const fresh = catchingUp(problems, cards, day, maxReviews) ? [] : newOrder.filter(p => !cards[p.id]).slice(0, Math.max(0, newLeft))
  return [...due, ...fresh]
}
