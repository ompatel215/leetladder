import { expect, test } from 'vitest'
import { CATALOG, inList, slugify } from './catalog'
import { problems, type ProblemMeta } from './data'
import { medal } from './rewards'
import { addDays, backlog, bestStreak, dailyQueue, daysLate, gradeAttempt, pullSibling, reigniteOffer, schedule, seedCard, streakCount, type Card, type Grade } from './srs'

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

test('first two passes use learning steps by grade, then interval x ease', () => {
  expect(run([2]).interval).toBe(2)
  expect(run([1]).interval).toBe(1)
  expect(run([3]).interval).toBe(4)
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
  expect(run([2, 2, 2, 2, 2]).mastered).toBe(false) // gaps 2, 3, 8, 20, 30 (capped)
  const m = run([2, 2, 2, 2, 2, 2]) // reviewed after the 30d gap
  expect(m.mastered).toBe(true)
  expect(m.interval).toBe(30) // mastered problems come back at the cap
  expect(run([2, 2, 2, 2, 1, 2]).mastered).toBe(false) // a Hard breaks the streak
  expect(schedule(m, 0, D).mastered).toBe(false)
})

const P = (id: string, pattern: string) => ({ id, pattern }) as ProblemMeta
const probs = [P('a', 'x'), P('b', 'x'), P('c', 'y'), P('d', 'x')]
const card = (due: string) => ({ due, interval: 5, ease: 2.5, reps: 3, streak: 1, mastered: false })

test('gaps grow exponentially but never pass the max gap', () => {
  const gaps = (grades: Grade[], max?: number) => {
    let c: Card | undefined
    let day = D
    return grades.map(g => {
      c = schedule(c, g, day, max)
      day = c.due
      return c.interval
    })
  }
  expect(gaps([3, 3, 3, 3, 3])).toEqual([4, 7, 27, 30, 30]) // Easy: 27 -> 105 is capped at 30
  expect(gaps([3, 3, 3, 3, 3], 60)).toEqual([4, 7, 27, 60, 60])
  expect(gaps([2, 2, 2, 2])).toEqual([2, 3, 8, 20])
  expect(gaps([1, 1, 1, 1, 1])).toEqual([1, 2, 3, 5, 7]) // Hard still grows, slower
})

test('failing pulls the earliest-due same-pattern sibling to tomorrow', () => {
  const cards = { a: card(D), b: card('2026-02-01'), c: card('2026-01-10'), d: card('2026-03-01') }
  const out = pullSibling(cards, probs, probs[0], D)
  expect(out.b.due).toBe(addDays(D, 1))
  expect(out.c.due).toBe('2026-01-10')
  expect(out.d.due).toBe('2026-03-01')
})

test('daily queue: due reviews oldest first, plus the remaining new problems', () => {
  const cards = { a: card('2025-12-30'), b: card('2025-12-31'), c: card('2026-05-01') }
  expect(dailyQueue(probs, cards, D, 1).map(p => p.id)).toEqual(['a', 'b', 'd'])
  expect(dailyQueue(probs, cards, D, 0).map(p => p.id)).toEqual(['a', 'b'])
  // catch-up: 2 reviews due but room for 1, so new problems wait until the backlog is cleared
  expect(dailyQueue(probs, cards, D, 1, 1).map(p => p.id)).toEqual(['a'])
  expect(backlog(probs, cards, D, 1)).toBe(1)
  // setup check-ins (prior) don't count toward the backlog
  const prior = { a: { ...card('2025-12-30'), prior: true }, b: card('2025-12-31') }
  expect(dailyQueue(probs, prior, D, 1, 1).map(p => p.id)).toEqual(['a', 'c'])
})

test('late reviews: days late, and credit for remembering past the due date', () => {
  const c = { due: D, interval: 5, ease: 2.5, reps: 3, streak: 1, mastered: false }
  expect(daysLate(c, D)).toBe(0)
  expect(daysLate(c, addDays(D, 6))).toBe(6)
  const on = (g: Grade) => schedule(c, g, D).interval
  const late = (g: Grade) => schedule(c, g, addDays(D, 6)).interval
  expect(late(3)).toBeGreaterThan(on(3)) // Easy: all 6 extra days count
  expect(late(2)).toBeGreaterThan(on(2)) // Good: half of them
  expect(late(1)).toBe(on(1)) // Hard: none
  expect(schedule(c, 0, addDays(D, 6)).interval).toBe(1) // Again: tomorrow, late or not
  expect(late(3)).toBeLessThanOrEqual(30) // never past the max gap
})

test('mastery counts the real gap, including lateness', () => {
  const c = { due: D, interval: 15, ease: 2.5, reps: 4, streak: 2, mastered: false }
  expect(schedule(c, 2, D).mastered).toBe(false) // a 15-day gap isn't enough
  expect(schedule(c, 2, addDays(D, 7)).mastered).toBe(true) // remembered after 22 days
})

test('streak: consecutive active days, today optional until done', () => {
  const a = { [addDays(D, -2)]: 1, [addDays(D, -1)]: 3 }
  expect(streakCount(a, [], D)).toBe(2)
  expect(streakCount({ ...a, [D]: 1 }, [], D)).toBe(3)
  expect(streakCount(a, [], addDays(D, 1))).toBe(0) // a missed day resets: strict
  expect(streakCount({}, [], D)).toBe(0)
})

test('reignite: 1-2 missed days, once per 7 days, refilled days count', () => {
  const a = { [addDays(D, -5)]: 1, [addDays(D, -4)]: 1, [addDays(D, -3)]: 2 }
  const offer = reigniteOffer(a, [], [], D)!
  expect(offer.missed.sort()).toEqual([addDays(D, -2), addDays(D, -1)])
  expect(offer.prior).toBe(3)
  expect(streakCount({ ...a, [D]: 3 }, offer.missed, D)).toBe(6)
  expect(reigniteOffer(a, [], [addDays(D, -3)], D)).toBeNull() // used this week
  expect(reigniteOffer(a, [], [addDays(D, -7)], D)).not.toBeNull()
  expect(reigniteOffer({ [addDays(D, -4)]: 1 }, [], [], D)).toBeNull() // 3 missed: too late
  expect(reigniteOffer({ [addDays(D, -1)]: 1 }, [], [], D)).toBeNull() // nothing missed
  expect(reigniteOffer({}, [], [], D)).toBeNull()
})

test('daily queue: new problems follow the chosen list order, up to the remaining count', () => {
  const cards = { a: card('2026-05-01') }
  expect(dailyQueue(probs, cards, D, 2).map(p => p.id)).toEqual(['b', 'c'])
  expect(dailyQueue(probs, cards, D, 2, 4, [probs[3], probs[1]]).map(p => p.id)).toEqual(['d', 'b'])
  expect(dailyQueue(probs, cards, D, -1)).toEqual([])
})

test('best streak finds the longest run, counting reignited days', () => {
  const a = { [addDays(D, -10)]: 1, [addDays(D, -9)]: 1, [addDays(D, -5)]: 1, [addDays(D, -3)]: 1, [addDays(D, -2)]: 2 }
  expect(bestStreak(a, [])).toBe(2)
  expect(bestStreak(a, [addDays(D, -4)])).toBe(4)
  expect(bestStreak({}, [])).toBe(0)
})

test('medals: bronze when all solved, silver when all reviewed, gold when all mastered', () => {
  const ps = [P('a', 'x'), P('b', 'x')]
  expect(medal(ps, { a: card(D) })).toBeNull()
  expect(medal(ps, { a: { ...card(D), reps: 1 }, b: card(D) })).toBe('bronze')
  expect(medal(ps, { a: card(D), b: card(D) })).toBe('silver')
  expect(medal(ps, { a: { ...card(D), mastered: true }, b: { ...card(D), mastered: true } })).toBe('gold')
})

test('catalog: list sizes, unique slugs, every built problem is catalogued, Blind 75 + NC150 all built', () => {
  expect(inList('blind75')).toHaveLength(75)
  expect(inList('nc150')).toHaveLength(150)
  expect(new Set(CATALOG.map(e => e.slug)).size).toBe(CATALOG.length)
  for (const p of problems) expect(CATALOG.some(e => e.slug === p.id), p.id).toBe(true)
  for (const p of problems) {
    const entry = CATALOG.find(e => e.slug === p.id)!
    expect(p.pattern, p.id).toBe(slugify(entry.category))
  }
  for (const list of ['starter', 'blind75', 'nc150'] as const)
    for (const e of inList(list)) expect(problems.some(p => p.id === e.slug), e.slug).toBe(true)
})

test('seeded prior work: cold checks in after 1-3 weeks, shaky within days, verified by the first real review', () => {
  const cold = seedCard('cold', 0, D)
  expect(cold).toMatchObject({ due: addDays(D, 7), prior: true, reps: 2 })
  expect(seedCard('cold', 14, D).interval).toBe(21)
  expect(seedCard('shaky', 5, D).due).toBe(addDays(D, 3))
  const verified = schedule(cold, 2, cold.due)
  expect(verified.prior).toBeUndefined()
  expect(verified.interval).toBeGreaterThan(7)
  expect(schedule(cold, 0, cold.due)).toMatchObject({ interval: 1, reps: 0 })
  expect(medal([P('a', 'x')], { a: cold })).toBeNull() // unverified work doesn't earn medals
})
