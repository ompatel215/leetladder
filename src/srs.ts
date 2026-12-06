import type { Difficulty, Problem } from './data'

// 0 Again · 1 Hard · 2 Good · 3 Easy
export type Grade = 0 | 1 | 2 | 3
export type Card = { due: string; interval: number; ease: number; reps: number; streak: number; mastered: boolean }
export type Attempt = { viewedSolution: boolean; hints: number; usedParsons: boolean; minutes: number }

const TARGET_MIN: Record<Difficulty, number> = { Easy: 15, Medium: 25, Hard: 40 }
const STEPS = [1, 3] // learning steps (days) for the first passes
const MOD = [0, 0.8, 1.0, 1.3]
const EASE_DELTA = [-0.2, -0.15, 0, 0.15]
const MIN_EASE = 1.3
const MASTERY_STREAK = 3
const MASTERY_GAP = 21
const KEEP_WARM = 60

export const today = (d = new Date()) => d.toLocaleDateString('en-CA') // YYYY-MM-DD, local time
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00')
  d.setDate(d.getDate() + n)
  return today(d)
}

// Grade comes from evidence of how you passed, not self-rating.
export function gradeAttempt(a: Attempt, d: Difficulty): Grade {
  if (a.viewedSolution) return 0
  if (a.hints >= 2 || a.usedParsons) return 1
  if (a.hints === 1 || a.minutes > TARGET_MIN[d]) return 2
  return 3
}

export function schedule(c: Card | undefined, g: Grade, day: string): Card {
  c ??= { due: day, interval: 0, ease: 2.5, reps: 0, streak: 0, mastered: false }
  const ease = Math.max(MIN_EASE, +(c.ease + EASE_DELTA[g]).toFixed(2))
  if (g === 0) return { due: addDays(day, 1), interval: 1, ease, reps: 0, streak: 0, mastered: false }
  const streak = g >= 2 ? c.streak + 1 : 0
  const mastered = c.mastered || (streak >= MASTERY_STREAK && c.interval >= MASTERY_GAP)
  let interval =
    c.reps < STEPS.length ? STEPS[c.reps] : Math.max(c.interval + 1, Math.round(c.interval * ease * MOD[g]))
  if (mastered) interval = Math.max(interval, KEEP_WARM)
  return { due: addDays(day, interval), interval, ease, reps: c.reps + 1, streak, mastered }
}

// A failed problem pulls its earliest-due same-pattern sibling to tomorrow: test the concept, not one answer.
export function pullSibling(cards: Record<string, Card>, problems: Problem[], failed: Problem, day: string) {
  const tomorrow = addDays(day, 1)
  const sib = problems
    .filter(p => p.pattern === failed.pattern && p.id !== failed.id && cards[p.id] && cards[p.id].due > tomorrow)
    .sort((a, b) => cards[a.id].due.localeCompare(cards[b.id].due))[0]
  return sib ? { ...cards, [sib.id]: { ...cards[sib.id], due: tomorrow } } : cards
}

export type Streak = { count: number; lastDay: string; freezes: number }
const MAX_FREEZES = 2

// Freezes cover missed days; one is earned every 7-day streak.
export function bumpStreak(s: Streak, day: string): Streak {
  if (s.lastDay === day) return s
  const missed = s.lastDay ? Math.round((+new Date(day) - +new Date(s.lastDay)) / 864e5) - 1 : Infinity
  let { count, freezes } = s
  if (missed <= freezes) {
    freezes -= missed
    count++
  } else count = 1
  if (count % 7 === 0) freezes = Math.min(freezes + 1, MAX_FREEZES)
  return { count, lastDay: day, freezes }
}

export const level = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1

// Due reviews (oldest first, capped) plus at most one new problem per day.
export function dailyQueue(problems: Problem[], cards: Record<string, Card>, day: string, newToday: boolean, maxReviews = 4) {
  const due = problems
    .filter(p => cards[p.id] && cards[p.id].due <= day)
    .sort((a, b) => cards[a.id].due.localeCompare(cards[b.id].due))
    .slice(0, maxReviews)
  const fresh = newToday ? [] : problems.filter(p => !cards[p.id]).slice(0, 1)
  return [...due, ...fresh]
}
