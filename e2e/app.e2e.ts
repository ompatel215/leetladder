import { expect, test, type Page } from '@playwright/test'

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
test('every reference solution and alternative passes every judge stage in the browser', async ({ page }) => {
  await page.goto('/')
  const fails = await page.evaluate(async ([RUNNER, DATA]) => {
    const { runTests, allPassed } = await import(RUNNER)
    const { problems, loadProblem } = await import(DATA)
    const out: string[] = []
    for (const { id } of problems) {
      const p = await loadProblem(id)
      // The recommended solution and every alternative approach shown to learners.
      for (const [label, code] of [['solution', p.solution], ...(p.approaches ?? []).map((a: { name: string; code: string }) => [a.name, a.code])]) {
        const r = await runTests(p, code)
        const full = !p.generator || (r.random && r.big?.status === 'pass')
        if (!allPassed(r) || !full) out.push(`${p.id} (${label}): ${JSON.stringify({ e: r.error, random: r.random?.passed, big: r.big })}`)
      }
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

const click = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click()

// A new user's setup: some practice, Blind 75, nothing solved yet, default pace.
async function onboard(page: Page) {
  for (const step of ['Get started', /^Some practice/, 'Continue', /^Blind 75/, 'Continue', "I'm new to these", 'Start learning'])
    await click(page, step)
}

// Opens a problem with no concept lesson (so the editor shows right away) and runs the starter code.
async function runReverseLinkedList(page: Page) {
  await click(page, 'Learn')
  await click(page, /^Reverse Linked List/)
  await click(page, 'Run tests')
  await expect(page.getByText(/\d+ of \d+ tests passing/)).toBeVisible({ timeout: 60_000 })
}

// Problems and the editor load on demand (src/data.ts, App.tsx); this is the path a new user takes.
test('a new user can finish setup and open a problem', async ({ page }) => {
  await page.goto('/')
  await onboard(page)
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
  await onboard(page)
  await runReverseLinkedList(page)
  expect(violations).toEqual([])
})

// PWA: after one online session, the app and the Python judge keep working with no network.
test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('http://localhost:4173/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await onboard(page)
  await runReverseLinkedList(page) // caches the problem, the editor and Pyodide
  await context.setOffline(true)
  await page.reload()
  await runReverseLinkedList(page)
})

// Before launch, AI interviews are a waitlist: no API key is ever asked for.
test('the Interview tab is a waitlist, not an API key form', async ({ page }) => {
  await page.goto('/')
  await onboard(page)
  await click(page, 'Interview')
  await expect(page.getByText('Coming soon')).toBeVisible()
  await expect(page.getByPlaceholder(/sk-ant/)).toHaveCount(0)
})
