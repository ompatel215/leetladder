import { expect, test } from 'vitest'
import type { Problem } from './data'
import { addDays, bumpStreak, dailyQueue, gradeAttempt, pullSibling, schedule, type Card, type Grade } from './srs'

const D = '2026-01-01'
const run = (grades: Grade[]) => {
  let c: Card | undefined
  let day = D
  for (const g of grades) {
    c = schedule(c, g, day)
    day = c.due
  }
  return c!
}

test('grade comes from evidence', () => {
  const a = { viewedSolution: false, hints: 0, usedParsons: false, minutes: 5 }
  expect(gradeAttempt(a, 'Easy')).toBe(3)
  expect(gradeAttempt({ ...a, minutes: 20 }, 'Easy')).toBe(2)
  expect(gradeAttempt({ ...a, minutes: 20 }, 'Medium')).toBe(3)
  expect(gradeAttempt({ ...a, hints: 1 }, 'Easy')).toBe(2)
  expect(gradeAttempt({ ...a, hints: 2 }, 'Easy')).toBe(1)
  expect(gradeAttempt({ ...a, usedParsons: true }, 'Easy')).toBe(1)
  expect(gradeAttempt({ ...a, viewedSolution: true }, 'Easy')).toBe(0)
})

test('learning steps 1d then 3d, then interval x ease', () => {
  expect(run([2]).interval).toBe(1)
  expect(run([2, 2]).interval).toBe(3)
  expect(run([2, 2, 2]).interval).toBe(8) // 3 * 2.5 = 7.5
  expect(run([3, 3, 3]).interval).toBeGreaterThan(run([2, 2, 2]).interval)
  expect(run([1, 1, 1]).interval).toBeLessThan(run([2, 2, 2]).interval)
})

test('again resets to tomorrow and lowers ease, floored at 1.3', () => {
  const c = run([2, 2, 2, 0])
  expect(c).toMatchObject({ interval: 1, reps: 0, streak: 0, ease: 2.3 })
  expect(run(Array(20).fill(0)).ease).toBe(1.3)
})

test('mastery needs 3 good passes in a row with the last gap >= 21d', () => {
  expect(run([2, 2, 2, 2, 2]).mastered).toBe(false) // gaps 1, 3, 8, 20, 50
  const m = run([2, 2, 2, 2, 2, 2]) // reviewed after the 50d gap
  expect(m.mastered).toBe(true)
  expect(m.interval).toBeGreaterThanOrEqual(60)
  expect(run([2, 2, 2, 2, 1, 2]).mastered).toBe(false) // a Hard breaks the streak
  expect(schedule(m, 0, D).mastered).toBe(false)
})

const P = (id: string, pattern: string) => ({ id, pattern }) as Problem
const probs = [P('a', 'x'), P('b', 'x'), P('c', 'y'), P('d', 'x')]
const card = (due: string) => ({ due, interval: 5, ease: 2.5, reps: 3, streak: 1, mastered: false })

test('failing pulls the earliest-due same-pattern sibling to tomorrow', () => {
  const cards = { a: card(D), b: card('2026-02-01'), c: card('2026-01-10'), d: card('2026-03-01') }
  const out = pullSibling(cards, probs, probs[0], D)
  expect(out.b.due).toBe(addDays(D, 1))
  expect(out.c.due).toBe('2026-01-10')
  expect(out.d.due).toBe('2026-03-01')
})

test('daily queue: due reviews oldest first, plus one new problem unless one was done today', () => {
  const cards = { a: card('2025-12-30'), b: card('2025-12-31'), c: card('2026-05-01') }
  expect(dailyQueue(probs, cards, D, false).map(p => p.id)).toEqual(['a', 'b', 'd'])
  expect(dailyQueue(probs, cards, D, true).map(p => p.id)).toEqual(['a', 'b'])
  expect(dailyQueue(probs, cards, D, false, 1).map(p => p.id)).toEqual(['a', 'd'])
})

test('streak: consecutive days grow, freezes cover gaps, earned every 7 days', () => {
  const s0 = { count: 0, lastDay: '', freezes: 0 }
  let s = bumpStreak(s0, D)
  expect(s).toEqual({ count: 1, lastDay: D, freezes: 0 })
  expect(bumpStreak(s, D)).toBe(s)
  for (let i = 1; i < 7; i++) s = bumpStreak(s, addDays(D, i))
  expect(s).toMatchObject({ count: 7, freezes: 1 })
  s = bumpStreak(s, addDays(D, 8)) // missed one day, freeze used
  expect(s).toMatchObject({ count: 8, freezes: 0 })
  expect(bumpStreak(s, addDays(D, 10)).count).toBe(1) // missed one, no freeze
})
