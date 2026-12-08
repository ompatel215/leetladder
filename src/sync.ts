// Optional accounts: progress stays local (ADR-0003); signing in also keeps a copy in Supabase so it follows
// the learner across devices (ADR-0014). Off unless VITE_SUPABASE_URL and VITE_SUPABASE_KEY are set.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { addDays, type Card } from './srs'
import { SETTINGS, type State } from './storage'

const env = import.meta.env
export const syncAvailable = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY)

// Loaded lazily so it doesn't grow the first download (ADR-0007).
let client: Promise<SupabaseClient> | undefined
const sb = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY, {
      auth: { flowType: 'pkce' },
    }),
  ))

export type Provider = 'google' // GitHub is off for now (ADR-0014); add it back here and in Supabase
export const signIn = async (provider: Provider) =>
  (await sb()).auth.signInWithOAuth({
    provider,
    options: { redirectTo: location.origin },
  })

// Launch extras (supabase/migrations/20261207000000_waitlist_feedback.sql). The waitlist takes the email from
// the sign-in token server-side; feedback works signed in or not.
const DUPLICATE = '23505'
export const onWaitlist = async () => Boolean((await (await sb()).from('waitlist').select('user_id').maybeSingle()).data)
export const joinWaitlist = async () => {
  const { error } = await (await sb()).from('waitlist').insert({})
  return !error || error.code === DUPLICATE
}
export const sendFeedback = async (message: string, page: string) =>
  !(await (await sb()).from('feedback').insert({ message, page })).error

// --- Merge -------------------------------------------------------------------------------------------------
// Two devices can both make progress, so syncing merges instead of overwriting. Every rule only ever moves
// "forward" (newer review, max, union), so merging is safe to repeat and the order doesn't matter.

// A card's last review day is due - interval, so no timestamp field is needed.
const lastReview = (c: Card) => addDays(c.due, -c.interval)
const newer = (a: Card, b: Card) => {
  const la = lastReview(a)
  const lb = lastReview(b)
  return la !== lb ? (la > lb ? a : b) : a.reps >= b.reps ? a : b
}
const union = (a: string[], b: string[]) => [...new Set([...a, ...b])].sort()
const maxPerKey = (a: Record<string, number>, b: Record<string, number>) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v)
  return out
}

export function mergeStates(local: State, remote: State): State {
  // Settings: a device that hasn't finished setup takes the account's; otherwise the most recently changed
  // side wins (local wins a tie: it's the device in hand).
  const remoteFirst = !local.onboarded ? remote.onboarded : remote.onboarded && (remote.settingsAt ?? 0) > (local.settingsAt ?? 0)
  const from = remoteFirst ? remote : local
  const settings = Object.fromEntries(SETTINGS.map(k => [k, from[k] ?? local[k]]))
  const cards = { ...remote.cards }
  for (const [id, c] of Object.entries(local.cards)) cards[id] = cards[id] ? newer(c, cards[id]) : c
  // Today's plan: the later day wins; the same day combines both devices' progress.
  const [a, b] = [local.today, remote.today]
  let today = a.day > b.day ? a : b
  if (a.day === b.day) today = { day: a.day, newCount: Math.max(a.newCount, b.newCount), solved: union(a.solved, b.solved) }
  return {
    ...local,
    ...settings,
    settingsAt: Math.max(local.settingsAt ?? 0, remote.settingsAt ?? 0),
    cards,
    today,
    // ponytail: max undercounts when two devices both earn XP or activity on the same day offline;
    // exact totals need per-device counters.
    xp: Math.max(local.xp, remote.xp),
    activity: maxPerKey(local.activity, remote.activity),
    levelSeen: Math.max(local.levelSeen, remote.levelSeen),
    badges: union(local.badges, remote.badges),
    seenPatterns: union(local.seenPatterns, remote.seenPatterns),
    repaired: union(local.repaired, remote.repaired),
    repairs: union(local.repairs, remote.repairs),
    prior: { ...remote.prior, ...local.prior },
    // ponytail: this device's code wins per problem; the newer pass on another device is kept only if this one has none.
    mySolutions: { ...remote.mySolutions, ...local.mySolutions },
    drafts: { ...remote.drafts, ...local.drafts },
    resume: local.resume,
  }
}

// --- Hook ------------------------------------------------------------------------------------------------
export type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'

// Signed in: pull and merge on sign-in and whenever the tab comes back into view; push 2s after changes.
export function useSync(s: State, setS: (f: (s: State) => State) => void) {
  const [user, setUser] = useState<User | null>(null)
  // No pushes until the first pull has been merged in, or this device's copy could overwrite the cloud's.
  const [merged, setMerged] = useState(false)
  const [status, setStatus] = useState<SyncStatus>(syncAvailable ? 'signed-out' : 'off')
  const latest = useRef(s)
  useEffect(() => {
    latest.current = s
  })
  // The cloud copy's updated_at exactly as stored, after our last pull or push. Coming back to the tab asks only
  // for this value and downloads the whole state only if it differs, i.e. another device wrote since. Comparing
  // for equality, not order, keeps it correct even when devices' clocks disagree.
  const seen = useRef('')

  const push = useCallback(async (uid: string, state: State) => {
    const { data, error } = await (await sb())
      .from('progress')
      .upsert({ user_id: uid, state, updated_at: new Date().toISOString() })
      .select('updated_at')
      .single()
    if (data) seen.current = data.updated_at
    setStatus(error ? 'error' : 'synced')
  }, [])

  const pullAndMerge = useCallback(
    async (uid: string) => {
      const db = (await sb()).from('progress')
      if (seen.current) {
        const { data, error } = await db.select('updated_at').eq('user_id', uid).maybeSingle()
        if (error) return setStatus('error')
        if (data?.updated_at === seen.current) return // nothing new from other devices
      }
      setStatus('syncing')
      const { data, error } = await (await sb()).from('progress').select('state, updated_at').eq('user_id', uid).maybeSingle()
      if (error) return setStatus('error')
      if (data) seen.current = data.updated_at
      const next = data ? mergeStates(latest.current, data.state as State) : latest.current
      setS(() => next)
      await push(uid, next)
      setMerged(true)
    },
    [push, setS],
  )

  useEffect(() => {
    if (!syncAvailable) return
    let unsub = () => {}
    sb().then(c => {
      const { data } = c.auth.onAuthStateChange((event, session) => {
        setUser(session?.user ?? null)
        if (!session) {
          seen.current = ''
          setMerged(false)
          return setStatus('signed-out')
        }
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          // Back from Google: drop the one-time ?code= from the address bar.
          if (location.search.includes('code=')) history.replaceState(null, '', location.pathname)
          setTimeout(() => pullAndMerge(session.user.id)) // outside the auth callback, as Supabase advises
        }
      })
      unsub = () => data.subscription.unsubscribe()
    })
    return () => unsub()
  }, [pullAndMerge])

  // Push local changes, debounced.
  useEffect(() => {
    if (!user || !merged) return
    const id = setTimeout(() => push(user.id, s), 2000)
    return () => clearTimeout(id)
  }, [s, user, merged, push])

  // Another device may have made progress: merge when this tab becomes visible again.
  useEffect(() => {
    if (!user) return
    const onShow = () => document.visibilityState === 'visible' && pullAndMerge(user.id)
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [user, pullAndMerge])

  return {
    status,
    email: user?.email,
    signOut: async () => void (await (await sb()).auth.signOut()),
    // Removes the cloud copy only; progress on this device stays.
    deleteCloud: async () => {
      if (!user) return
      await (await sb()).from('progress').delete().eq('user_id', user.id)
      await (await sb()).auth.signOut()
    },
  }
}
