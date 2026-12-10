import { CATALOG, slugify } from './catalog'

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
  fn: string // Solution method under test, or the class name for design/Codec problems
  design?: boolean
  // Judge settings, interpreted by src/harness.py (see docs/PROBLEM_FORMAT.md).
  compare?: 'exact' | 'sorted' | 'nested-sorted' | 'float'
  adapt?: { args?: (string | null)[]; ret?: string; inplace?: number }
  prelude?: string
  checker?: string
  generator?: string
  tests: Test[]
  hints: string[]
  brute: string
  solution: string
  lineNotes: Record<string, string> // solution line number (1-based) -> why
  complexity: { time: string; space: string }
  // Other valid approaches, each checked by scripts/verify.py like the main solution.
  approaches?: { name: string; idea: string; time: string; space: string; code: string }[]
}

export type Quiz = { q: string; choices: string[]; answer: number; why: string }
// A lesson section: text (paragraphs, "- " bullets, `code`, **bold**), an optional picture or code block, and an
// optional table of [what, Python, cost]. `after` sections come after the hands-on example (e.g. common mistakes).
export type Section = { title: string; body: string; code?: string; table?: [string, string, string][]; after?: boolean }
export type Pattern = { id: string; name: string; tagline: string; intro: Section[]; quiz: Quiz[] }

import patternData from './patterns.json'
export const patterns = patternData as Pattern[]
// Patterns without a lesson yet (lessons are added one pattern at a time) get a name from the catalog.
export const patternById = (id: string): Pattern =>
  patterns.find(p => p.id === id) ?? {
    id,
    name: CATALOG.find(e => slugify(e.category) === id)?.category ?? id,
    tagline: '',
    intro: [],
    quiz: [],
  }
export const hasLesson = (id: string) => patterns.some(p => p.id === id)

// Only the fields lists and scheduling need are bundled up front (Vite tree-shakes the rest of each
// JSON file); the full problem loads when it's opened. `?raw` keeps that a separate chunk per problem.
const field = {
  title: import.meta.glob<string>('./problems/*.json', { eager: true, import: 'title' }),
  difficulty: import.meta.glob<Difficulty>('./problems/*.json', { eager: true, import: 'difficulty' }),
  pattern: import.meta.glob<string>('./problems/*.json', { eager: true, import: 'pattern' }),
}
const full = import.meta.glob<string>('./problems/*.json', { query: '?raw', import: 'default' })

export type ProblemMeta = Pick<Problem, 'id' | 'title' | 'difficulty' | 'pattern'>
const rank = (id: string) => CATALOG.findIndex(e => e.slug === id)
export const problems: ProblemMeta[] = Object.keys(field.title)
  .map(path => ({
    id: path.slice('./problems/'.length, -'.json'.length),
    title: field.title[path],
    difficulty: field.difficulty[path],
    pattern: field.pattern[path],
  }))
  .sort((a, b) => rank(a.id) - rank(b.id))
export const problemById = new Map(problems.map(p => [p.id, p]))

export const loadProblem = async (id: string): Promise<Problem> => JSON.parse(await full[`./problems/${id}.json`]())
