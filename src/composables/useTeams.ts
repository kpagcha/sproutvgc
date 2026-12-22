import { computed, ref, watch } from 'vue'
import { emptyMember, MOVE_SLOTS, newTeam, NOTES_MAX, TEAM_SIZE, type Member, type Team } from '@/lib/team'
import { changed } from '@/lib/syncBus'

// The team builder's teams, saved in this browser as they're edited, and the one open. The starred ones first, then
// the latest changed. A team saved by an older shape is read as far as it goes, the rest of each slot left empty.
// Signed in, the account's sync layer copies them to the server and back (`src/lib/account/sync.ts`), told of changes
// through the bus and handing merged teams back through `applySynced`; the open team stays this device's.

export const TEAMS_KEY = 'sproutvgc.teams.v1'

interface Stored {
  teams: Team[]
  open: string | null
}

function member(x: unknown): Member {
  const m = emptyMember()
  if (!x || typeof x !== 'object') return m
  const o = x as Partial<Member>
  m.pokemon = o.pokemon ?? null
  m.item = o.item ?? null
  m.ability = o.ability ?? null
  m.nature = o.nature ?? null
  if (Array.isArray(o.moves)) m.moves = Array.from({ length: MOVE_SLOTS }, (_, i) => o.moves![i] ?? null)
  if (Array.isArray(o.points) && o.points.length === 6)
    m.points = o.points.map((p) => Number(p) || 0) as Member['points']
  return m
}

/** A team as stored (here, or on the server), read as far as it goes; null if it isn't one. */
export function teamOf(x: unknown): Team | null {
  if (!x || typeof x !== 'object' || typeof (x as Team).id !== 'string') return null
  const t = x as Partial<Team> & { id: string }
  return {
    id: t.id,
    name: typeof t.name === 'string' ? t.name : '',
    members: Array.from({ length: TEAM_SIZE }, (_, i) => member(t.members?.[i])),
    starred: !!t.starred,
    // Which slot Mega Evolves in its insights: a slot, none (null), or unset (the first with its stone).
    ...((t.mega === null || Number.isInteger(t.mega)) && { mega: t.mega }),
    ...(typeof t.notes === 'string' && t.notes && { notes: t.notes.slice(0, NOTES_MAX) }),
    updated: Number(t.updated) || 0,
  }
}

function read(): Stored {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(TEAMS_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as Stored).teams)) return { teams: [], open: null }
    const teams = (raw as Stored).teams.flatMap((t) => teamOf(t) ?? [])
    const open = (raw as Stored).open
    return { teams, open: teams.some((t) => t.id === open) ? open : null }
  } catch {
    return { teams: [], open: null } // Storage unavailable, or what's there unreadable.
  }
}

const state = ref<Stored>(read())
/** The last save failed: storage lacks what's here. */
let unsaved = false

function save() {
  try {
    if (state.value.teams.length) localStorage.setItem(TEAMS_KEY, JSON.stringify(state.value))
    else localStorage.removeItem(TEAMS_KEY)
    unsaved = false
  } catch {
    unsaved = true // Storage unavailable: the teams last for this page load.
  }
  changed('teams')
}
watch(state, save, { deep: true })

// Edited in another tab, here too.
window.addEventListener('storage', (e) => {
  if (e.key === TEAMS_KEY) state.value = read()
})

/** Whether a team has nothing in it: not worth keeping, nor syncing. */
const blank = (t: Team) => t.members.every((m) => !m.pokemon)

/** The teams as saved, read afresh. Another tab's sync may have just saved them, and the base it merges against, with
 *  its `storage` event yet to come: from `state`, a team it brought would look deleted here. */
const saved = (): Team[] => (unsaved ? (JSON.parse(JSON.stringify(state.value.teams)) as Team[]) : read().teams)

/** For the sync layer: a copy of the teams it syncs, all but the blank ones. */
export function syncedTeams(): Team[] {
  return saved().filter((t) => !blank(t))
}

/** For the sync layer: the merged teams back, `put` added or replacing theirs, `drop` gone. The open team stays open
 *  while it's there; the open page and other tabs follow. Saved at once, not by the watcher a moment later: the base is
 *  written next, and another tab mustn't find it ahead of the teams. */
export function applySynced(put: Team[], drop: string[]) {
  if (!put.length && !drop.length) return
  const byId = new Map(put.map((t) => [t.id, t]))
  const gone = new Set(drop)
  const teams = saved().flatMap((t) => (gone.has(t.id) ? [] : [byId.get(t.id) ?? t]))
  const have = new Set(teams.map((t) => t.id))
  for (const t of put) if (!have.has(t.id)) teams.push(t)
  state.value = { teams, open: teams.some((t) => t.id === state.value.open) ? state.value.open : null }
  save()
}

export function useTeams() {
  const teams = computed(() =>
    [...state.value.teams].sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || b.updated - a.updated),
  )
  const current = computed(() => state.value.teams.find((t) => t.id === state.value.open) ?? null)

  /** Opens a team, leaving the one open before if there was nothing in it. */
  function open(id: string) {
    const before = current.value
    state.value.open = id
    if (before && before.id !== id && blank(before)) remove(before.id)
  }
  /** Starts a team, with these Pokémon if given, and opens it. */
  function create(name: string, members?: Member[]): Team {
    const team = newTeam(name)
    if (members) members.forEach((m, i) => (team.members[i] = m))
    state.value.teams.push(team)
    open(team.id)
    return team
  }
  /** Marks the open team as changed now (after editing it in place). */
  function touch() {
    if (current.value) current.value.updated = Date.now()
  }
  function remove(id: string) {
    state.value.teams = state.value.teams.filter((t) => t.id !== id)
    if (state.value.open === id) state.value.open = null
  }
  /** Every saved team gone, starred or not; none open. */
  function removeAll() {
    state.value.teams = []
    state.value.open = null
  }
  function duplicate(id: string, name: string) {
    const t = state.value.teams.find((x) => x.id === id)
    if (!t) return
    const copy = create(name, JSON.parse(JSON.stringify(t.members)) as Member[])
    if (t.mega !== undefined) copy.mega = t.mega
    if (t.notes) copy.notes = t.notes
  }
  function star(id: string) {
    const t = state.value.teams.find((x) => x.id === id)
    if (t) t.starred = !t.starred
  }

  return { teams, current, open, create, touch, remove, removeAll, duplicate, star }
}
