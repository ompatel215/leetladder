import { CATALOG } from './catalog'

export type Difficulty = 'Easy' | 'Medium' | 'Hard'

// Function problems use args/expected; design problems (e.g. Min Stack) replay LeetCode-style op sequences.
export type Test = { args: unknown[]; expected: unknown; ops?: string[] }

export type Problem = {
  id: string // LeetCode slug, matches the catalog
  title: string
  difficulty: Difficulty
  pattern: string
  leetcodeUrl: string
  videoUrl: string
  // Written in our own words (LeetCode's text is copyrighted). `code` and **bold** render; "- " lines are bullets.
  description: { statement: string; examples: (Test & { explanation?: string })[]; constraints: string[] }
  starter: string
  fn: string // Solution method under test, or the class name for design problems
  design?: boolean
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
const rank = (id: string) => CATALOG.findIndex(e => e.slug === id)
export const problems = Object.values(files).sort((a, b) => rank(a.id) - rank(b.id))
export const problemById = new Map(problems.map(p => [p.id, p]))
