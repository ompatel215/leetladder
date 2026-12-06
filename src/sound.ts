// UI sounds synthesized with Web Audio: no audio files to download.
let ctx: AudioContext | null = null
let muted = false
export const setMuted = (m: boolean) => {
  muted = m
}

type Note = [freq: number, at: number, dur: number]

function play(notes: Note[], type: OscillatorType, vol: number) {
  if (muted) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume() // iOS starts suspended until a user gesture
    const t0 = ctx.currentTime
    for (const [f, at, dur] of notes) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = type
      o.frequency.value = f
      g.gain.setValueAtTime(0, t0 + at)
      g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur)
      o.connect(g).connect(ctx.destination)
      o.start(t0 + at)
      o.stop(t0 + at + dur + 0.02)
    }
  } catch {
    // no audio available; sounds are decoration
  }
}

export const sfx = {
  tap: () => play([[520, 0, 0.05]], 'triangle', 0.05),
  right: () => play([[659.25, 0, 0.12], [987.77, 0.09, 0.24]], 'triangle', 0.14), // E5 -> B5 "da-dun"
  wrong: () => play([[196, 0, 0.12], [164.81, 0.1, 0.2]], 'sawtooth', 0.04),
  solve: () => play([[523.25, 0, 0.14], [659.25, 0.1, 0.14], [783.99, 0.2, 0.14], [1046.5, 0.3, 0.45]], 'triangle', 0.14),
  level: () =>
    play([[523.25, 0, 0.12], [659.25, 0.1, 0.12], [783.99, 0.2, 0.12], [1046.5, 0.3, 0.12], [1318.5, 0.42, 0.6]], 'triangle', 0.14),
}
