import { expect, test } from '@playwright/test'

// Vite serves these to the page. Passed in as arguments (evaluate() serializes the callback), and as
// variables so TypeScript doesn't try to resolve them from Node.
const RUNNER = '/src/runner.ts'
const DATA = '/src/data.ts'

test('app loads without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await expect(page.locator('body')).toContainText(/LeetLadder|Welcome|Today/)
  expect(errors).toEqual([])
})

// The real in-browser judge (Pyodide), not CPython: catches bugs scripts/verify.py can't see
// (32-bit overflow, small stack, JS turning 2.0 into 2).
test('every reference solution passes every judge stage in the browser', async ({ page }) => {
  await page.goto('/')
  const fails = await page.evaluate(async ([RUNNER, DATA]) => {
    const { runTests, allPassed } = await import(RUNNER)
    const { problems } = await import(DATA)
    const out: string[] = []
    for (const p of problems) {
      const r = await runTests(p, p.solution)
      const full = !p.generator || (r.random && r.big?.status === 'pass')
      if (!allPassed(r) || !full) out.push(`${p.id}: ${JSON.stringify({ e: r.error, random: r.random?.passed, big: r.big })}`)
    }
    return out
  }, [RUNNER, DATA])
  expect(fails).toEqual([])
})

test('a quadratic solution is rejected as too slow', async ({ page }) => {
  await page.goto('/')
  const status = await page.evaluate(async ([RUNNER, DATA]) => {
    const { runTests } = await import(RUNNER)
    const { problemById } = await import(DATA)
    const p = problemById.get('trapping-rain-water')
    return (await runTests(p, p.brute)).big?.status
  }, [RUNNER, DATA])
  expect(status).toBe('slow')
})
