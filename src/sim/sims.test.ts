import { expect, test } from 'vitest'
import { sims } from '.'
import type { Sim } from './Simulate'

// Play a simulation by always taking the first valid move; return the final state and how many moves it took.
// oxlint-disable-next-line typescript/no-explicit-any
function play(sim: Sim<any, any>, input: unknown) {
  let s = sim.start(input)
  let steps = 0
  for (let m = sim.moves(s); m.length; m = sim.moves(s)) {
    s = m[0].next
    if (++steps > 500) throw new Error('simulation never finished')
  }
  return { s, steps }
}

test('every simulation finishes its demo and practice, and explains the answer', () => {
  for (const [id, sim] of Object.entries(sims))
    for (const input of [sim.demo, sim.practice]) {
      const { s, steps } = play(sim, input)
      expect(steps, id).toBeGreaterThan(0)
      expect(sim.done(s), id).toMatch(/\w/)
    }
})

test('simulations reach the right answers', () => {
  const done = (id: string, which: 'demo' | 'practice') => sims[id].done(play(sims[id], sims[id][which]).s)
  expect(done('top-k-frequent-elements', 'practice')).toContain('[5, 8]')
  expect(done('contains-duplicate', 'practice')).toContain('Duplicate found')
  expect(done('two-sum', 'demo')).toContain('[0, 1]')
  expect(done('two-sum', 'practice')).toContain('[0, 3]') // 3 + 7
  expect(done('valid-anagram', 'demo')).toContain('are anagrams')
  expect(done('valid-anagram', 'practice')).toContain('not anagrams')
  expect(done('group-anagrams', 'demo')).toContain('3 groups')
  expect(done('product-of-array-except-self', 'demo')).toContain('[24, 12, 8, 6]')
  expect(done('product-of-array-except-self', 'practice')).toContain('[60, 40, 30, 24]')
  expect(done('longest-consecutive-sequence', 'demo')).toContain('Longest run: 4')
  expect(done('longest-consecutive-sequence', 'practice')).toContain('Longest run: 4')
  expect(done('encode-and-decode-strings', 'practice')).toContain('["a#b", "", "hi"]')
})
