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
    const { problems, loadProblem } = await import(DATA)
    const out: string[] = []
    for (const { id } of problems) {
      const p = await loadProblem(id)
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
    const { loadProblem } = await import(DATA)
    const p = await loadProblem('trapping-rain-water')
    return (await runTests(p, p.brute)).big?.status
  }, [RUNNER, DATA])
  expect(status).toBe('slow')
})

// Problems and the editor load on demand (src/data.ts, App.tsx); this is the path a new user takes.
test('a new user can finish setup and open a problem', async ({ page }) => {
  await page.goto('/')
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click()
  await click('Get started')
  await click(/^Some practice/)
  await click('Continue')
  await click(/^Blind 75/)
  await click('Continue')
  await click("I'm new to these")
  await click('Start learning')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Contains Duplicate' })).toBeVisible()
})

// The built app under the production Content Security Policy: Pyodide (self-hosted) must boot and judge code,
// and nothing may trip the policy.
test('production build runs code under the security headers', async ({ page }) => {
  const violations: string[] = []
  page.on('console', m => /Content Security Policy|Refused to/.test(m.text()) && violations.push(m.text()))
  const res = await page.goto('http://localhost:4173/')
  expect(res?.headers()['content-security-policy']).toContain("default-src 'self'")
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click()
  await click('Get started')
  await click(/^Some practice/)
  await click('Continue')
  await click(/^Blind 75/)
  await click('Continue')
  await click("I'm new to these")
  await click('Start learning')
  await click('Learn')
  await click(/^Reverse Linked List/)
  await click('Run tests')
  await expect(page.getByText(/\d+ of \d+ tests passing/)).toBeVisible({ timeout: 60_000 })
  expect(violations).toEqual([])
})
