import { expect, test } from 'vitest'
import { mergeStates } from './sync'
import { EMPTY, stampSettings, type State } from './storage'
import type { Card } from './srs'

const card = (due: string, interval: number, reps: number): Card => ({ due, interval, ease: 2.5, reps, streak: reps, mastered: false })
const st = (over: Partial<State>): State => ({ ...EMPTY, onboarded: true, ...over })

test('merge keeps the most recently reviewed version of each card, and cards from both sides', () => {
  // laptop reviewed two-sum on Dec 10; phone's copy is from an earlier review on Dec 5
  const laptop = st({ cards: { 'two-sum': card('2026-12-13', 3, 2) } }) // last review Dec 10
  const phone = st({ cards: { 'two-sum': card('2026-12-06', 1, 1), 'valid-anagram': card('2026-12-08', 1, 1) } })
  const m = mergeStates(phone, laptop)
  expect(m.cards['two-sum']).toEqual(laptop.cards['two-sum'])
  expect(m.cards['valid-anagram']).toEqual(phone.cards['valid-anagram'])
})

test('a lapse (failed review) is newer than the older pass it replaced', () => {
  const before = st({ cards: { p: card('2026-12-20', 10, 3) } }) // last review Dec 10
  const lapsed = st({ cards: { p: card('2026-12-13', 1, 0) } }) // failed on Dec 12, back tomorrow
  expect(mergeStates(before, lapsed).cards.p).toEqual(lapsed.cards.p)
  expect(mergeStates(lapsed, before).cards.p).toEqual(lapsed.cards.p)
})

test('progress only moves forward: max XP and activity, union of badges and streak repairs', () => {
  const a = st({ xp: 120, activity: { '2026-12-01': 2, '2026-12-02': 1 }, badges: ['first'], repaired: ['2026-11-20'] })
  const b = st({ xp: 90, activity: { '2026-12-02': 3, '2026-12-03': 1 }, badges: ['ten'], repaired: [] })
  const m = mergeStates(a, b)
  expect(m.xp).toBe(120)
  expect(m.activity).toEqual({ '2026-12-01': 2, '2026-12-02': 3, '2026-12-03': 1 })
  expect(m.badges).toEqual(['first', 'ten'])
  expect(m.repaired).toEqual(['2026-11-20'])
})

test('merging is order-independent and safe to repeat', () => {
  const a = st({ xp: 5, cards: { x: card('2026-12-09', 2, 1) }, today: { day: '2026-12-07', newCount: 1, solved: ['x'] } })
  const b = st({ xp: 9, cards: { y: card('2026-12-08', 1, 1) }, today: { day: '2026-12-07', newCount: 2, solved: ['y'] } })
  const ab = mergeStates(a, b)
  const { resume: _r1, ...left } = ab
  const { resume: _r2, ...right } = mergeStates(b, a)
  expect(left).toEqual(right)
  expect(mergeStates(ab, ab)).toEqual(ab)
  expect(ab.today).toEqual({ day: '2026-12-07', newCount: 2, solved: ['x', 'y'] })
})

test('a new device that signs in before setup takes the account\'s settings and progress', () => {
  const fresh = { ...EMPTY } // not onboarded
  const account = st({ path: 'blind75', newPerDay: 3, palette: 'ocean', cards: { x: card('2026-12-09', 2, 1) } })
  const m = mergeStates(fresh, account)
  expect(m).toMatchObject({ onboarded: true, path: 'blind75', newPerDay: 3, palette: 'ocean' })
  expect(m.cards.x).toEqual(account.cards.x)
})

test('saved solutions from both devices are kept; this device wins for the same problem', () => {
  const local = st({ mySolutions: { a: 'local a', b: 'local b' } })
  const remote = st({ mySolutions: { b: 'remote b', c: 'remote c' } })
  expect(mergeStates(local, remote).mySolutions).toEqual({ a: 'local a', b: 'local b', c: 'remote c' })
})

test('settings follow the account: the most recently changed device wins', () => {
  const phone = st({ theme: 'dark', palette: 'ocean', maxGap: 45, settingsAt: 2000 })
  const laptop = st({ theme: 'light', palette: 'indigo', maxGap: 30, settingsAt: 1000 })
  expect(mergeStates(laptop, phone)).toMatchObject({ theme: 'dark', palette: 'ocean', maxGap: 45, settingsAt: 2000 })
  expect(mergeStates(phone, laptop)).toMatchObject({ theme: 'dark', palette: 'ocean', maxGap: 45, settingsAt: 2000 })
})

test('changing a setting stamps the time; other updates do not', () => {
  const s = st({ settingsAt: 0 })
  expect(stampSettings(s, { ...s, xp: 10 }).settingsAt).toBe(0)
  expect(stampSettings(s, { ...s, theme: 'dark' }).settingsAt).toBeGreaterThan(0)
})
