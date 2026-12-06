import type { Problem, Test } from './data'
import HARNESS from './harness.py?raw'

export type TestResult = { pass: boolean; got: unknown; error?: string }
export type RandomResult = {
  passed: number
  total: number
  timeout?: boolean
  fail?: { case: Test; expected: unknown; got: unknown; error?: string | null }
}
export type BigResult = { status: 'pass' | 'fail' | 'slow'; ms?: number; refMs?: number; error?: string }
export type RunResult = { results: TestResult[]; stdout: string; error?: string; random?: RandomResult; big?: BigResult }

// Stages run in order and stop at the first failure (mirrors src/harness.py's judge()).
const TESTS_TIMEOUT = 5000
const RANDOM_TIMEOUT = 10000
const BENCH_TIMEOUT = 30000
const SLOW_FACTOR = 10 // keep in sync with harness.py
const SLOW_GRACE_MS = 1000
const SLACK_MS = 1000 // message passing and adapter overhead

let worker: Worker | null = null
let ready: Promise<string | undefined>

export function warmUp() {
  if (worker) return
  worker = new Worker(new URL('./runner.worker.ts', import.meta.url))
  ready = new Promise(res => (worker!.onmessage = e => res(e.data.loadError)))
  worker.postMessage({ type: 'init', harness: HARNESS })
}

// Pyodide can't be interrupted, so a timeout costs us the worker; the next run boots a fresh one.
async function stage(msg: object, timeout: number): Promise<any | null> {
  warmUp()
  const w = worker!
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      w.terminate()
      worker = null
      resolve(null)
    }, timeout)
    w.onmessage = e => {
      clearTimeout(timer)
      resolve(e.data)
    }
    w.postMessage(msg)
  })
}

const skip = (out: RunResult, r: any) => {
  console.error('Judge problem, skipping extra checks:', r?.judgeError ?? 'timeout')
  return out
}

export async function runTests(p: Problem, code: string): Promise<RunResult> {
  warmUp()
  const loadError = await ready
  if (loadError) return { results: [], stdout: '', error: `Python failed to load (offline?): ${loadError}` }

  const t = await stage({ stage: 'tests', code, problem: p }, TESTS_TIMEOUT)
  if (!t) return { results: [], stdout: '', error: `Timed out after ${TESTS_TIMEOUT / 1000}s. Infinite loop?` }
  if (t.judgeError) return { results: [], stdout: '', error: t.judgeError }
  const out: RunResult = t
  if (out.error || !out.results.every(r => r.pass) || !p.generator) return out

  const r = await stage({ stage: 'random', code, problem: p }, RANDOM_TIMEOUT)
  if (r?.judgeError) return skip(out, r) // our bug, not the user's: skip the remaining checks
  out.random = r ?? { passed: 0, total: 40, timeout: true }
  if (!r || r.passed < r.total) return out

  const b = await stage({ stage: 'bench', code, problem: p }, BENCH_TIMEOUT)
  if (!b || b.judgeError) return skip(out, b) // reference couldn't finish (our problem, not the user's): skip the speed check
  const big = await stage({ stage: 'big', code, problem: p }, SLOW_FACTOR * b.ms + SLOW_GRACE_MS + SLACK_MS)
  out.big = big ?? { status: 'slow', refMs: b.ms }
  return out
}

export const allPassed = (r: RunResult) =>
  !r.error &&
  r.results.length > 0 &&
  r.results.every(t => t.pass) &&
  (!r.random || r.random.passed === r.random.total) &&
  (!r.big || r.big.status === 'pass')
