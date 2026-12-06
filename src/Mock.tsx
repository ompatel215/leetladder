import { Icon } from './ui'

// Preview of the planned AI mock interview (not built yet). Steps mirror a real coding interview.
const STEPS = [
  ['Get a problem', 'Picked from patterns you’ve practiced, at your level. A 45-minute clock starts.'],
  ['Clarify', 'An AI interviewer presents the problem. Ask about edge cases and input sizes, like a real interview.'],
  ['Explain your approach first', 'Talk through your plan and its complexity before coding. The interviewer pushes back and asks “can you do better?”'],
  ['Code it', 'No hints and no solution. Tests stay hidden until you submit, just like the real thing.'],
  ['Follow-ups', '“What if the input doesn’t fit in memory?” “How would you test this?”'],
  ['Scorecard', 'Feedback on problem solving, communication, code quality and testing, plus what to review next.'],
]

export default function Mock() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>
          Mock Interview <span className="pill orange">Coming soon</span>
        </h1>
      </header>
      <div className="card hero">
        <small className="eyebrow">The finish line</small>
        <h2>Practice the real thing</h2>
        <p className="muted">
          Everything in LeetLadder builds toward this: solving a problem you haven't seen, out loud, against the clock.
        </p>
        <button className="cta" disabled>
          <Icon name="mic" size={18} /> Start a mock interview
        </button>
      </div>
      <h3 className="section-title">How it will work</h3>
      <ol className="list steps">
        {STEPS.map(([title, desc], i) => (
          <li key={title} className="row">
            <span className="row-icon accent">{i + 1}</span>
            <span className="grow">
              <b>{title}</b>
              <small>{desc}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="muted list-note">
        The interviewer will run on an AI model you connect, with your own API key or your Claude/ChatGPT subscription.
      </p>
    </div>
  )
}
