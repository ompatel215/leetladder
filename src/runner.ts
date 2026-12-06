import type { Problem } from './data'

export type TestResult = { pass: boolean; got: unknown; error?: string }
export type RunResult = { results: TestResult[]; stdout: string; error?: string }

const TIMEOUT_MS = 5000
let worker: Worker | null = null
let ready: Promise<string | undefined>

export function warmUp() {
  if (worker) return
  worker = new Worker(new URL('./runner.worker.ts', import.meta.url))
  ready = new Promise(res => (worker!.onmessage = e => res(e.data.loadError)))
}

export async function runTests(p: Problem, code: string): Promise<RunResult> {
  warmUp()
  const loadError = await ready
  if (loadError) return { results: [], stdout: '', error: `Python failed to load (offline?): ${loadError}` }
  const w = worker!
  return new Promise(resolve => {
    // Pyodide can't be interrupted, so an infinite loop costs us the worker; the next run boots a fresh one.
    const timer = setTimeout(() => {
      w.terminate()
      worker = null
      resolve({ results: [], stdout: '', error: `Timed out after ${TIMEOUT_MS / 1000}s. Infinite loop?` })
    }, TIMEOUT_MS)
    w.onmessage = e => {
      clearTimeout(timer)
      resolve(e.data)
    }
    w.postMessage({ code, fn: p.fn, tests: p.tests, compare: p.compare ?? 'exact', design: !!p.design })
  })
}
