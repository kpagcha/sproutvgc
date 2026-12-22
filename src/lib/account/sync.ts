import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/account/client'
import { onChanged } from '@/lib/syncBus'
import { applySynced, syncedTeams, teamOf } from '@/composables/useTeams'
import type { Team } from '@/lib/team'

// Signed in, the teams copied to the server and back. Local-first: this browser's teams stay what the builder reads and
// writes; this layer, loaded only once signed in (`useAccount`), pulls the server's, merges, pushes what differs and
// hands the merge back to the store. It runs on signing in (or starting signed in), 2 s after a change (the stores tell
// the bus), when the tab comes back into view or its window gets the focus (two windows side by side are both in view),
// back online, and at once when the tab is hidden with a change waiting.
//
// A three-way merge, per team: against the copy last synced (the base, kept per user, so another account signing in on
// this device never merges against it: with no base, it's the union of both sides). Changed on one side only, that
// side's; on both, the later `updated`, with a star toggled on the other side; deleted on one side and changed on the other, the change (it comes back rather
// than losing work). Blank teams (no Pokémon) stay on the device. Past the server's cap, the teams changed last are
// pushed and the rest kept on this device (`localOnly`). The plan: notes/open/2026/12/accounts.md.

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'error'
export interface SyncState {
  status: SyncStatus
  /** The teams past the server's cap, kept on this device alone, by id. */
  localOnly: string[]
  /** That cap. */
  cap: number
}

const BASE = 'sproutvgc.sync.v1'
/** Changes are pushed this long after the last one. */
const DEBOUNCE_MS = 2000
/** The server's cap on a user's teams (`supabase/migrations/0002_caps.sql`). Dev only, lowered with
 *  `VITE_TEAMS_CAP` to see the teams past it kept on the device. */
const TEAMS_CAP = (import.meta.env.DEV && Number(import.meta.env.VITE_TEAMS_CAP)) || 200

type Base = Record<string, { teams?: Team[] }>

function readBase(): Base {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(BASE) ?? 'null')
    return raw && typeof raw === 'object' ? (raw as Base) : {}
  } catch {
    return {}
  }
}
function baseTeams(user: string): Map<string, Team> {
  return byId((readBase()[user]?.teams ?? []).flatMap((t) => teamOf(t) ?? []))
}
function writeBaseTeams(user: string, teams: Team[]) {
  try {
    const base = readBase()
    base[user] = { ...base[user], teams }
    localStorage.setItem(BASE, JSON.stringify(base))
  } catch {
    // Storage unavailable: the next sync merges as a first one, the union, losing nothing.
  }
}

const byId = (teams: Team[]) => new Map(teams.map((t) => [t.id, t]))

/** JSON with its keys sorted: the server's `jsonb` keeps them in an order of its own. */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`
  if (x && typeof x === 'object')
    return `{${Object.keys(x)
      .filter((k) => (x as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((x as Record<string, unknown>)[k])}`)
      .join(',')}}`
  return JSON.stringify(x)
}
const same = (a: Team | undefined, b: Team | undefined) => a === b || (!!a && !!b && stable(a) === stable(b))

/** The three-way merge, per team. */
function merge(base: Map<string, Team>, local: Map<string, Team>, server: Map<string, Team>): Map<string, Team> {
  const out = new Map<string, Team>()
  for (const id of new Set([...base.keys(), ...local.keys(), ...server.keys()])) {
    const b = base.get(id)
    const l = local.get(id)
    const s = server.get(id)
    const localChanged = !same(l, b)
    const serverChanged = !same(s, b)
    const pick = !localChanged ? s : !serverChanged ? l : !l ? s : !s ? l : later(b, s, l)
    if (pick) out.set(id, pick)
  }
  return out
}

/** A team changed on both sides: the one changed last, keeping a star the other side toggled (starring leaves
 *  `updated` as it was, so the teams keep their order). */
function later(b: Team | undefined, s: Team, l: Team): Team {
  const [win, lose] = s.updated > l.updated ? [s, l] : [l, s]
  return b && win.starred === b.starred && lose.starred !== b.starred ? { ...win, starred: lose.starred } : win
}

/** This device's teams as synced: the blank ones left out, each as the store would read it back. */
const localTeams = () => byId(syncedTeams().flatMap((t) => teamOf(t) ?? []))

/** One round: pull, merge, push, hand back. Returns the teams the cap kept on this device. */
async function syncTeams(sb: SupabaseClient, user: string): Promise<string[]> {
  const base = baseTeams(user)
  const local = localTeams()
  const { data, error } = await sb.from('teams').select('id, data, deleted')
  if (error) throw error
  const rows = data as { id: string; data: unknown; deleted: boolean }[]
  const server = new Map<string, Team>()
  for (const r of rows) {
    const t = r.deleted ? null : teamOf(r.data)
    if (t && t.id === r.id) server.set(r.id, t)
  }
  const merged = merge(base, local, server)

  const upserts = [...merged.values()].filter((t) => !same(t, server.get(t.id)))
  const deletes = rows.filter((r) => !merged.has(r.id)).map((r) => r.id)
  // Past the cap, the new teams changed last go up; the rest wait on this device.
  const room = TEAMS_CAP - (rows.length - deletes.length)
  const inserts = upserts.filter((t) => !rows.some((r) => r.id === t.id)).sort((a, b) => b.updated - a.updated)
  const held = new Set(inserts.slice(Math.max(room, 0)).map((t) => t.id))
  const push = upserts.filter((t) => !held.has(t.id))

  if (deletes.length) {
    const { error } = await sb.from('teams').delete().in('id', deletes)
    if (error) throw error
  }
  if (push.length) {
    const { error } = await sb
      .from('teams')
      .upsert(push.map((t) => ({ user_id: user, id: t.id, data: t, updated: t.updated, deleted: false })))
    if (error) throw error
  }
  if (user !== current) return [...held] // Signed out, or someone else signed in, meanwhile: nothing handed back.

  // Handed back at once, with no await from here: a team edited while this round ran keeps the edit (pushed next).
  const now = localTeams()
  const put: Team[] = []
  const drop: string[] = []
  for (const id of new Set([...merged.keys(), ...local.keys()])) {
    const m = merged.get(id)
    if (same(m, local.get(id)) || !same(now.get(id), local.get(id))) continue
    if (m) put.push(m)
    else drop.push(id)
  }
  applySynced(put, drop)
  writeBaseTeams(
    user,
    [...merged.values()].filter((t) => !held.has(t.id)),
  )
  return [...held]
}

/** Whether this device's teams differ from the copy last synced. */
function dirty(user: string) {
  const base = baseTeams(user)
  const local = localTeams()
  return base.size !== local.size || [...local].some(([id, t]) => !same(t, base.get(id)))
}

let current: string | null = null
let report: (s: SyncState) => void = () => {}
let localOnly: string[] = []
let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
/** A round was asked for while one ran: another follows it. */
let again = false
/** When the last round started (ms). */
let lastRound = 0
/** Coming back to the tab sets off both the tab's and the window's events: one round for them. */
const PULL_GAP_MS = 3000

/** A round now (`force`), or only if something changed here (a change's timer, the tab hidden). */
function run(force: boolean) {
  clearTimeout(timer)
  timer = undefined
  const user = current
  if (!user) return
  if (running) {
    again = true
    return
  }
  if (!force && !dirty(user)) return
  lastRound = Date.now()
  running = (async () => {
    report({ status: 'syncing', localOnly, cap: TEAMS_CAP })
    try {
      localOnly = await syncTeams(await supabase(), user)
      if (user === current) report({ status: 'synced', localOnly, cap: TEAMS_CAP })
    } catch {
      // Tried again on the next change, on coming back into view, to the window or online.
      if (user === current) report({ status: navigator.onLine ? 'error' : 'offline', localOnly, cap: TEAMS_CAP })
    }
  })().finally(() => {
    running = null
    // A change, or another user signing in, while it ran.
    if (again) {
      again = false
      run(true)
    }
  })
}

/** The server's changes pulled, on coming back to the tab or window: unless a round runs or has just started. */
function pull() {
  if (!running && Date.now() - lastRound >= PULL_GAP_MS) run(true)
}
function onVisibility() {
  if (document.visibilityState === 'visible') pull()
  else if (timer !== undefined) run(false)
}
const onOnline = () => run(true)

/** Syncs `user`'s teams from now on: a round at once, then on changes, focus and coming back online. */
export function startSync(user: string, onState: (s: SyncState) => void) {
  stopSync()
  current = user
  again = false
  report = onState
  localOnly = []
  lastRound = 0
  onChanged(() => {
    clearTimeout(timer)
    timer = setTimeout(() => run(false), DEBOUNCE_MS)
  })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('focus', pull)
  window.addEventListener('online', onOnline)
  run(true)
}

/** A round now (the reader asking to try again). */
export const syncNow = () => run(true)

/** Stops syncing (signed out). This device's teams and the user's base stay, for signing back in. */
export function stopSync() {
  current = null
  report = () => {}
  clearTimeout(timer)
  timer = undefined
  onChanged(null)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('focus', pull)
  window.removeEventListener('online', onOnline)
}
