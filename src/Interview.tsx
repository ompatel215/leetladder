import { useEffect, useRef, useState } from 'react'
import type Anthropic from '@anthropic-ai/sdk'
import type { Problem } from './data'
import { Rich } from './Description'
import { Editor } from './Ladder'
import { errorText, submission, turn } from './interviewer'
import { runTests, warmUp, type RunResult } from './runner'
import { Icon } from './ui'

type Line = { who: 'ai' | 'me' | 'note'; text: string }
const OPENER = 'Hi, I’m ready to start.'

// What the interviewer (and the candidate) learn from a submission. Hidden test inputs stay hidden; the first
// failing example is shown, like an interviewer pointing at a case.
function summarize(p: Problem, r: RunResult) {
  if (r.error) return r.error
  const passed = r.results.filter(t => t.pass).length
  const out = [`${passed} of ${r.results.length} example tests passed`]
  const i = r.results.findIndex(t => !t.pass)
  if (i >= 0) out.push(`first failure: input ${JSON.stringify(p.tests[i].args)}, expected ${JSON.stringify(p.tests[i].expected)}, got ${JSON.stringify(r.results[i].got)}`)
  if (r.random) out.push(`${r.random.passed} of ${r.random.total} random tests passed`)
  if (r.big) out.push(r.big.status === 'pass' ? 'fast enough on large inputs' : r.big.status === 'slow' ? 'too slow on large inputs' : 'failed on large inputs')
  return out.join('; ')
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`

export default function Interview({ problem: p, apiKey, onBack }: { problem: Problem; apiKey: string; onBack: () => void }) {
  const [history, setHistory] = useState<Anthropic.Beta.BetaMessageParam[]>([{ role: 'user', content: OPENER }])
  const [log, setLog] = useState<Line[]>([])
  const [live, setLive] = useState('')
  const [busy, setBusy] = useState(true)
  const [ended, setEnded] = useState(false)
  const [cost, setCost] = useState(0)
  const [code, setCode] = useState(p.starter)
  const [draft, setDraft] = useState('')
  const [secs, setSecs] = useState(0)
  const [pane, setPane] = useState<'chat' | 'code'>('chat') // phones show one pane at a time
  const started = useRef(false)
  const bottom = useRef<HTMLDivElement>(null)

  // Ask the interviewer for its next turn, given the history ending in the candidate's message.
  async function ask(next: Anthropic.Beta.BetaMessageParam[], effort: 'low' | 'high' = 'low') {
    try {
      const r = await turn(apiKey, p, next, t => setLive(s => s + t), effort)
      const text = r.msg.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('')
      // A declined turn isn't kept, so the next message simply continues the conversation.
      if (r.refused) setLog(l => [...l, { who: 'note', text: 'The interviewer couldn’t answer that. Try rephrasing.' }])
      else {
        setHistory([...next, { role: 'assistant', content: r.msg.content }])
        setLog(l => [...l, { who: 'ai', text }])
      }
      setCost(c => c + r.cost)
    } catch (e) {
      const text = await errorText(e)
      setLog(l => [...l, { who: 'note', text }])
    }
    setLive('')
    setBusy(false)
  }

  useEffect(() => {
    warmUp()
    if (started.current) return // StrictMode mounts twice in development
    started.current = true
    ask(history)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- opens the interview once

  useEffect(() => {
    if (ended) return
    const id = setInterval(() => setSecs(s => s + 1), 1000)
    return () => clearInterval(id)
  }, [ended])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' }) // braces: newer browsers return a Promise here, not a cleanup
  }, [log, live])

  function send(content: string, shown: string, effort: 'low' | 'high' = 'low') {
    const next: Anthropic.Beta.BetaMessageParam[] = [...history, { role: 'user', content }]
    setLog(l => [...l, { who: 'me', text: shown }])
    setBusy(true)
    ask(next, effort)
  }

  async function submit() {
    setBusy(true)
    const r = await runTests(p, code)
    const results = summarize(p, r)
    setLog(l => [...l, { who: 'note', text: `Tests: ${results}` }])
    send(submission(code, results), 'Submitted my code.')
    setPane('chat')
  }

  function end() {
    setEnded(true)
    send('I’m done. Please give me my scorecard now.', 'Ending the interview.', 'high')
  }

  const say = () => {
    if (!draft.trim()) return
    send(draft, draft)
    setDraft('')
  }

  return (
    <div className="page wide">
      <div className="problem-bar">
        <button className="back" onClick={onBack}>
          <Icon name="chevronLeft" /> Interview
        </button>
        <h1>{p.title}</h1>
        <div className="meta">
          <span className={`pill ${p.difficulty}`}>{p.difficulty}</span>
          <span className={`pill ${secs > 45 * 60 ? 'orange' : ''}`}>{clock(secs)} / 45:00</span>
          <span className="pill" title="Charged to your Anthropic account">${cost.toFixed(2)}</span>
        </div>
      </div>

      <div className="segmented pane-switch" role="tablist">
        <button className={pane === 'chat' ? 'on' : ''} onClick={() => setPane('chat')}>Interviewer</button>
        <button className={pane === 'code' ? 'on' : ''} onClick={() => setPane('code')}>Code</button>
      </div>
      <div className={`workspace show-${pane === 'chat' ? 'problem' : 'work'}`}>
        <aside className="card panel-left chat">
          {log.map((l, i) => (
            <p key={i} className={`bubble ${l.who}`}>
              <Rich text={l.text} />
            </p>
          ))}
          {busy && <p className="bubble ai">{live ? <Rich text={live} /> : <span className="muted">Thinking…</span>}</p>}
          <div ref={bottom} />
          {!ended && (
            <form
              className="chat-input"
              onSubmit={e => {
                e.preventDefault()
                say()
              }}
            >
              <textarea
                value={draft}
                rows={2}
                placeholder="Ask a question or explain your approach"
                onChange={e => setDraft(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (!busy) say()
                  }
                }}
              />
              <button className="btn filled" disabled={busy || !draft.trim()}>Send</button>
            </form>
          )}
        </aside>
        <section className="panel-right">
          <Editor value={code} onChange={setCode} />
          <div className="actions">
            {ended ? (
              <button className="btn filled" onClick={onBack}>Done</button>
            ) : (
              <>
                <button className="btn filled" disabled={busy} onClick={submit}>Submit code</button>
                <button className="btn plain" disabled={busy} onClick={end}>End and get scorecard</button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
