export type Difficulty = 'Easy' | 'Medium' | 'Hard'

export type Test = { args: unknown[]; expected: unknown }

export type Problem = {
  id: string
  order: number // curriculum position; new problems are introduced in this order
  title: string
  difficulty: Difficulty
  pattern: string
  lists: string[]
  leetcodeUrl: string
  videoUrl: string
  summary: string // our own words, never LeetCode's text
  starter: string
  fn: string // Solution method under test
  compare?: 'exact' | 'sorted' | 'nested-sorted'
  tests: Test[]
  hints: string[]
  brute: string
  solution: string
  lineNotes: Record<string, string> // solution line number (1-based) -> why
  complexity: { time: string; space: string }
}

export type Quiz = { q: string; choices: string[]; answer: number; why: string }
export type Pattern = { id: string; name: string; tagline: string; intro: { title: string; body: string }[]; quiz: Quiz[] }

import patternData from './patterns.json'
export const patterns = patternData as Pattern[]
export const patternById = (id: string) => patterns.find(p => p.id === id)!

const files = import.meta.glob<Problem>('./problems/*.json', { eager: true, import: 'default' })
export const problems = Object.values(files).sort((a, b) => a.order - b.order)
