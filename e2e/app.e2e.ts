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

// A fake Anthropic API: each reply streams as server-sent events, like the real Messages API.
function sse(text: string) {
  const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`
  const usage = { input_tokens: 1000, output_tokens: 0 }
  return [
    ev('message_start', { message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, usage } }),
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
    ...text.split(' ').map(w => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: w + ' ' } })),
    ev('content_block_stop', { index: 0 }),
    ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 50 } }),
    ev('message_stop', {}),
  ].join('')
}

// The mock interview end to end under the production CSP, with the API faked so CI spends nothing.
test('mock interview streams replies and keeps the key off the synced state', async ({ page }) => {
  const violations: string[] = []
  page.on('console', m => /Content Security Policy|Refused to/.test(m.text()) && violations.push(m.text()))
  const bodies: { model: string; messages: unknown[] }[] = []
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }
  await page.route('https://api.anthropic.com/**', route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    bodies.push(route.request().postDataJSON())
    const reply = bodies.length === 1 ? 'Today we will look at a problem. Any clarifying questions?' : 'Good question, assume the input fits in memory.'
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse(reply) })
  })

  await page.goto('http://localhost:4173/')
  await onboard(page)
  await click(page, 'Interview')
  await page.getByPlaceholder('sk-ant-…').fill('sk-ant-test-key')
  await click(page, 'Save')
  await click(page, /Start a mock interview/)
  await expect(page.getByText('Any clarifying questions?')).toBeVisible()

  await page.getByPlaceholder(/Ask a question/).fill('Does the input fit in memory?')
  await page.keyboard.press('Enter')
  await expect(page.getByText('assume the input fits in memory.')).toBeVisible()

  expect(bodies[0].model).toBe('claude-opus-5-5')
  expect(bodies[1].messages).toHaveLength(3) // opener, interviewer's reply, the question
  expect(await page.evaluate(() => localStorage.getItem('leetladder'))).not.toContain('sk-ant-test-key')
  expect(violations).toEqual([])
})
