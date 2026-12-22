import { computed, ref } from 'vue'
import type { Kind, Ref } from '@/data/dex'
import { isVisit as isSetup, setupKey, type PageVisit } from '@/composables/useRecent'
import { changed } from '@/lib/syncBus'

// The entries the reader has starred, saved in this browser, the meta entries they've starred (a Pokémon's, a move's,
// an ability's or an item's meta page), and the
// setups of pages whose view is in their URL (the speed tiers, a comparison): what the page's `meta.setup` keeps of it,
// reopening as it was saved; and the tournaments and players starred. Entries are kept as `refKey`s (`move:protect`), meta
// entries as `meta:<Pokémon>` (a Pokémon's) or `meta:<kind>:<ID>` (the others'), setups as a `PageVisit`, its `page` the route's name, tournaments and players as a
// `StarredPage`, named as they were when starred (their data loads on asking); in the order they were starred. A
// setup is one favorite per page and query, so a page can have several. Entries the regulation no longer has stay
// saved, and show again if it brings them back. Imports nothing from the dex's data, so the router can check for
// favorites without loading it.
// Signed in, the account's sync layer copies them to the server and back (`src/lib/account/sync.ts`), told of changes
// through the bus and handing the merged list back through `applyFavorites`.

export const FAVORITES_KEY = 'sproutvgc.favorites.v1'

/** The categories that can be starred: those with an entry page of their own. */
const KINDS: readonly Kind[] = ['pokemon', 'move', 'ability', 'item', 'condition']
/** A meta entry's key's prefix, before its Pokémon's ID, or its kind and ID. Up here as the favorites are read, just
 *  below, as this module loads. */
const META = 'meta:'

/** A tournament or a player starred: an event's ID, an official player's slug or an online player's handle, with their
 * name (and country) as they were when starred, and whether it's an online event's. */
export interface StarredPage {
  fav: 'tournament' | 'player'
  id: string
  name: string
  country?: string
  online?: boolean
}

const isStarred = (v: unknown): v is StarredPage =>
  !!v &&
  typeof v === 'object' &&
  ((v as StarredPage).fav === 'tournament' || (v as StarredPage).fav === 'player') &&
  typeof (v as StarredPage).id === 'string' &&
  typeof (v as StarredPage).name === 'string'

/** A favorite as saved, here and on the server. */
export type Stored = string | PageVisit | StarredPage

const starredKey = (s: Pick<StarredPage, 'fav' | 'id' | 'online'>) => `${s.online ? 'online:' : ''}${s.fav}:${s.id}`
/** What makes two of them the same favorite. */
export const identity = (s: Stored) => (typeof s === 'string' ? s : isStarred(s) ? starredKey(s) : setupKey(s))

/** Whether something read back is a favorite this version knows. */
export const isStored = (k: unknown): k is Stored =>
  (typeof k === 'string' && (toRef(k) !== null || k.startsWith(META))) || isSetup(k) || isStarred(k)

function parse(raw: string | null): Stored[] {
  try {
    const keys: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(keys) ? keys.filter(isStored) : []
  } catch {
    return []
  }
}

function read(): Stored[] {
  try {
    return parse(localStorage.getItem(FAVORITES_KEY))
  } catch {
    return [] // Storage unavailable.
  }
}

const keys = ref<Stored[]>(read())
/** The last save failed: storage lacks what's here. */
let unsaved = false

// Starring in another tab shows here too.
window.addEventListener('storage', (e) => {
  if (e.key === FAVORITES_KEY) keys.value = parse(e.newValue)
})

function save() {
  try {
    if (keys.value.length) localStorage.setItem(FAVORITES_KEY, JSON.stringify(keys.value))
    else localStorage.removeItem(FAVORITES_KEY)
    unsaved = false
  } catch {
    unsaved = true // Storage unavailable: the favorites last for this page load.
  }
  changed('favorites')
}

/** For the sync layer: the favorites as saved, read afresh. Another tab's sync may have just saved them, and the base it
 *  merges against, with its `storage` event yet to come: read from `keys`, what it brought would look unstarred here. */
export const syncedFavorites = (): Stored[] => (unsaved ? keys.value : read())

/** For the sync layer: the merged favorites back, in their order. Those starred or unstarred since `before`, what the
 *  merge was made from, stay so. */
export function applyFavorites(merged: Stored[], before: Stored[]) {
  const now = syncedFavorites()
  const ids = (list: Stored[]) => new Set(list.map(identity))
  const [had, have, got] = [ids(before), ids(now), ids(merged)]
  const next = [
    ...merged.filter((k) => have.has(identity(k)) || !had.has(identity(k))),
    ...now.filter((k) => !had.has(identity(k)) && !got.has(identity(k))),
  ]
  if (JSON.stringify(next) === JSON.stringify(now)) return
  keys.value = next
  save()
}

const keyOf = (ref: Ref) => `${ref.kind}:${ref.id}`
/** A meta entry's key: a Pokémon's as it always was, the others' with their kind. */
const metaKeyOf = (ref: Ref) => (ref.kind === 'pokemon' ? META + ref.id : `${META}${ref.kind}:${ref.id}`)
/** The meta entry a key is of. */
function metaRefOf(key: string): Ref {
  const rest = key.slice(META.length)
  const i = rest.indexOf(':')
  return (i < 0 ? { kind: 'pokemon', id: rest } : { kind: rest.slice(0, i), id: rest.slice(i + 1) }) as Ref
}
/** What a favorite is cleared and counted with: its category, the meta entries, the setups, the tournaments or the
 * players. */
export type Group = Kind | 'meta' | 'setups' | 'tournaments' | 'players'
const groupOf = (s: Stored): Group =>
  typeof s !== 'string'
    ? isStarred(s)
      ? s.fav === 'tournament'
        ? 'tournaments'
        : 'players'
      : 'setups'
    : s.startsWith(META)
      ? 'meta'
      : toRef(s)!.kind

function toRef(key: string): Ref | null {
  const i = key.indexOf(':')
  const kind = key.slice(0, i) as Kind
  return i > 0 && KINDS.includes(kind) ? ({ kind, id: key.slice(i + 1) } as Ref) : null
}

/** Whether the reader has starred anything. */
export const hasFavorites = () => keys.value.length > 0

export function useFavorites() {
  const set = computed(() => new Set(keys.value.map(identity)))
  /** The starred entries, in the order they were starred. */
  const favorites = computed(() => keys.value.flatMap((k) => (typeof k === 'string' ? (toRef(k) ?? []) : [])))
  /** The meta entries starred, of every kind, in the order they were starred. */
  const metaEntries = computed(() =>
    keys.value.flatMap((k) => (typeof k === 'string' && k.startsWith(META) ? [metaRefOf(k)] : [])),
  )
  /** The starred setups, in the order they were starred. */
  const setups = computed(() => keys.value.filter((k): k is PageVisit => typeof k !== 'string' && !isStarred(k)))
  /** The tournaments starred, in the order they were starred. */
  const tournaments = computed(() => keys.value.filter((k): k is StarredPage => isStarred(k) && k.fav === 'tournament'))
  /** The players starred, official and online, in the order they were starred. */
  const players = computed(() => keys.value.filter((k): k is StarredPage => isStarred(k) && k.fav === 'player'))
  /** Stars or unstars something, by its identity. */
  const flip = (item: Stored) => {
    const id = identity(item)
    keys.value = set.value.has(id) ? keys.value.filter((k) => identity(k) !== id) : [...keys.value, item]
    save()
  }
  const isFavorite = (ref: Ref) => set.value.has(keyOf(ref))
  const toggle = (ref: Ref) => flip(keyOf(ref))
  const isMetaFavorite = (ref: Ref) => set.value.has(metaKeyOf(ref))
  const toggleMeta = (ref: Ref) => flip(metaKeyOf(ref))
  /** Whether a Pokémon is starred, its dex entry or its meta entry: the ones the pickers list first. */
  const isFavoritePokemon = (id: string) => set.value.has(`pokemon:${id}`) || set.value.has(META + id)
  const isSetupFavorite = (v: PageVisit) => set.value.has(setupKey(v))
  const toggleSetup = (v: PageVisit) => flip(v)
  const isPageFavorite = (s: Pick<StarredPage, 'fav' | 'id' | 'online'>) => set.value.has(starredKey(s))
  const togglePage = (s: StarredPage) => flip(s)
  /** Unstars everything, the entries the regulation doesn't have included. */
  const clear = () => {
    keys.value = []
    save()
  }
  /** Unstars a category's entries (those the regulation doesn't have included), the meta entries, the setups, the
   * tournaments or the players. */
  const clearKind = (group: Group) => {
    keys.value = keys.value.filter((k) => groupOf(k) !== group)
    save()
  }
  /** How many a category has starred (those the regulation doesn't have included), or a row of the others. */
  const countKind = (group: Group) => keys.value.filter((k) => groupOf(k) === group).length
  return {
    favorites,
    metaEntries,
    setups,
    tournaments,
    players,
    isFavorite,
    toggle,
    isMetaFavorite,
    toggleMeta,
    isFavoritePokemon,
    isSetupFavorite,
    toggleSetup,
    isPageFavorite,
    togglePage,
    clear,
    clearKind,
    countKind,
    count: () => keys.value.length,
  }
}
