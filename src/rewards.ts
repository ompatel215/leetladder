import type { ProblemMeta } from './data'
import type { Card } from './srs'

export type Medal = 'bronze' | 'silver' | 'gold' | null

// Per pattern: bronze = every problem solved once, silver = every one passed a review, gold = all mastered.
export function medal(ps: ProblemMeta[], cards: Record<string, Card>): Medal {
  const cs = ps.map(p => cards[p.id])
  if (cs.length === 0 || cs.some(c => !c || c.prior)) return null // unverified checklist work doesn't count
  if (cs.every(c => c.mastered)) return 'gold'
  if (cs.every(c => c.reps >= 2)) return 'silver'
  return 'bronze'
}

export type Stats = { solved: number; clean: boolean; lessons: number; best: number; level: number; medals: Medal[] }

export const ACHIEVEMENTS: { id: string; name: string; desc: string; done: (s: Stats) => boolean }[] = [
  { id: 'first-solve', name: 'First Solve', desc: 'Pass every test on a problem', done: s => s.solved >= 1 },
  { id: 'clean', name: 'No Hints Needed', desc: 'Solve with at most one hint and no solution', done: s => s.clean },
  { id: 'lessons', name: 'Concept Explorer', desc: 'Finish 3 concept lessons', done: s => s.lessons >= 3 },
  { id: 'ten', name: 'Double Digits', desc: 'Solve 10 different problems', done: s => s.solved >= 10 },
  { id: 'week', name: 'Week Streak', desc: 'Keep a 7-day streak', done: s => s.best >= 7 },
  { id: 'month', name: 'Month Streak', desc: 'Keep a 30-day streak', done: s => s.best >= 30 },
  { id: 'medal', name: 'On the Podium', desc: 'Earn a medal in any pattern', done: s => s.medals.some(Boolean) },
  { id: 'gold', name: 'Gold Standard', desc: 'Master every problem in a pattern', done: s => s.medals.includes('gold') },
  { id: 'level5', name: 'Level 5', desc: 'Reach level 5', done: s => s.level >= 5 },
]
