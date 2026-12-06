import { useEffect, useRef } from 'react'
import { addDays, type Activity } from './srs'

const PATHS = {
  chevronRight: 'M9 6l6 6-6 6',
  chevronLeft: 'M15 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M6 6l12 12M18 6L6 18',
  today: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  learn: 'M4 19V6a2 2 0 0 1 2-2h13v13H6a2 2 0 0 0-2 2zM8 8h7',
  progress: 'M5 20V11M12 20V4M19 20v-6',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  play: 'M8 5v14l11-7z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3M8 21h8',
}
const FLAME = 'M12 2.5c.6 3.2 4.8 5.3 4.8 10.4a4.8 4.8 0 0 1-9.6 0c0-2.4 1.3-4 2.4-5 .2 1.5 1 2.6 2.3 3-.3-3.3-.9-5.9.1-8.4z'

export type IconName = keyof typeof PATHS | 'flame'

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="icon">
      {name === 'flame' ? (
        <path d={FLAME} fill="currentColor" />
      ) : (
        <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

// Two interlocking L's (one upright in the accent color, one upside down) read as a ladder's rails and rungs.
export function Logo({ size = 28 }: { size?: number }) {
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="LeetLadder" className="logo">
      <path d="M9 4v20h10" stroke="var(--accent)" strokeWidth={4.5} {...line} />
      <path d="M23 28V8H13" stroke="currentColor" strokeWidth={3} {...line} />
    </svg>
  )
}

const heat = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4)
const fmt = (d: string) => new Date(d + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

// GitHub-style grid: one column per week (Sun..Sat), greener = more items that day.
export function Heatmap({ activity, repaired, day, weeks = 52 }: { activity: Activity; repaired: string[]; day: string; weeks?: number }) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth })
  }, [])
  const start = addDays(day, -(weeks - 1) * 7 - new Date(day + 'T00:00').getDay())
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  return (
    <div className="heatmap" ref={scroller}>
      <div className="heat-grid">
        {cells.map(d => {
          const n = activity[d] ?? 0
          const level = d > day ? -1 : repaired.includes(d) ? 1 : heat(n)
          const label = repaired.includes(d) ? 'streak reignited' : `${n} item${n === 1 ? '' : 's'}`
          return <span key={d} className={`heat l${level}`} title={`${fmt(d)}: ${label}`} />
        })}
      </div>
    </div>
  )
}

export function HeatLegend() {
  return (
    <div className="heat-legend">
      Less {[0, 1, 2, 3, 4].map(l => <span key={l} className={`heat l${l}`} />)} More
    </div>
  )
}

// The current week as seven dots, like a fitness ring row.
export function WeekStrip({ activity, repaired, day }: { activity: Activity; repaired: string[]; day: string }) {
  const sunday = addDays(day, -new Date(day + 'T00:00').getDay())
  return (
    <div className="week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(sunday, i)
        const done = (activity[d] ?? 0) > 0 || repaired.includes(d)
        return (
          <div key={d} className={`week-day ${done ? 'done' : ''} ${d === day ? 'today' : ''}`}>
            <span>{new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
            <i>{done && <Icon name="check" size={14} />}</i>
          </div>
        )
      })}
    </div>
  )
}
