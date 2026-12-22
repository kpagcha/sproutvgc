import { computed, ref, shallowRef, watchEffect } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { locale, t, typeName, type MessageKey } from '@/i18n'
import { available, availableIds, type ItemId, type PokemonId, type Ref } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { TYPES, type TypeId } from '@/data/types'
import { NATURE_IDS, natureName } from '@/data/natures'
import { loadDescriptions } from '@/i18n/descriptions'
import { loadDexNames, refName } from '@/i18n/refName'
import { fold, mayMatch, split, type Marks } from '@/lib/search'
import { useFavorites } from '@/composables/useFavorites'
import { AREAS } from '@/lib/areas'
import type { MetaData } from '@/data/meta'
import {
  EVENTS,
  LIVE_EVENTS,
  loadEventUsage,
  loadOnlineEvents,
  ONLINE_EVENTS,
  type TournamentEvent,
} from '@/data/tournaments'
import { loadPlayerNames, PLAYER_NAMES, type PlayerName } from '@/data/tournamentPlayers'
import { ranksOf, usersOf, type UsageField } from '@/lib/entryUsage'
import type { RecentIcon, RecentResult } from '@/composables/useRecentSearches'

export type SectionKind = 'pokemon' | 'move' | 'ability' | 'item' | 'condition'

/** The dex's sections, in the order the home page shows them: their list page, and their entries' pages' route. */
export const SECTIONS: { kind: SectionKind; title: MessageKey; desc: MessageKey; list: string; route: string }[] = [
  { kind: 'pokemon', title: 'title.pokemon', desc: 'home.pokemonDesc', list: '/dex/pokemon', route: 'pokemon' },
  { kind: 'move', title: 'title.moves', desc: 'home.movesDesc', list: '/dex/moves', route: 'move' },
  { kind: 'ability', title: 'title.abilities', desc: 'home.abilitiesDesc', list: '/dex/abilities', route: 'ability' },
  { kind: 'item', title: 'title.items', desc: 'home.itemsDesc', list: '/dex/items', route: 'item' },
  {
    kind: 'condition',
    title: 'title.conditions',
    desc: 'home.conditionsDesc',
    list: '/dex/conditions',
    route: 'condition',
  },
]

/** A section shows this many results at most, and links to its list, searched the same way, for the rest. */
const LIMIT = 8

export interface Hit {
  id: string
  name: string
  parts: Marks
  to: RouteLocationRaw
  /** Whether the reader has starred it. */
  fav: boolean
  /** One of the dex's Not legal entries (`outside`), with what's shown of it as given: its icon's style and its short
   * text. */
  outside?: { icon?: Record<string, string>; short: string }
}

/** The dex's Not legal entries found by name, from `src/components/outside/outsideSearch.ts`, loaded on demand by a
 * search that asks for them (`outside`): the home and area pages' alone. */
interface OutsideSearch {
  outsideHits(
    kind: 'pokemon' | 'move' | 'ability' | 'item',
    q: string,
  ): { id: string; name: string; parts: Marks; icon?: Record<string, string>; short: string }[]
}
const outsideSearch = shallowRef<OutsideSearch | null>(null)
let outsideLoading: Promise<void> | undefined
function loadOutsideSearch() {
  // eslint-disable-next-line no-restricted-syntax -- the site's search finds the dex's Not legal entries, leading to their dex pages alone
  outsideLoading ??= import('@/components/outside/outsideSearch')
    .then(async (m) => {
      await m.loadOutsideSearch()
      outsideSearch.value = m
    })
    .catch(() => {})
  return outsideLoading
}

/** A page of the site found by its name: an area's, or a section's (`src/lib/areas.ts`). */
export interface PageHit {
  key: string
  name: string
  parts: Marks
  to: RouteLocationRaw
  /** The area it's in, for a section's page. */
  area?: MessageKey
  soon?: boolean
}

/** A meta page found by its name: a Pokémon in the meta snapshot shown, or a move, ability or item its sets run, with
 * its usage rank; or a Pokémon with no usage data there but some from the tournaments, with none. */
export interface MetaHit extends Hit {
  rank?: number
}

/** The Pokémon some tournament (official or online) has data of, whatever its regulation: their meta pages have it
 * (builds, tournaments) even with no usage data in the meta shown. Empty until loaded (`preloadSearch`). */
const tournamentPokemon = shallowRef<ReadonlySet<string>>(new Set())
let tournamentsLoading: Promise<void> | undefined
function loadTournamentPokemon() {
  tournamentsLoading ??= Promise.all([loadEventUsage('official'), loadEventUsage('online')])
    .then((all) => {
      const ids = new Set<string>()
      for (const events of all) for (const e of Object.values(events)) for (const id in e.pokemon) ids.add(id)
      tournamentPokemon.value = ids
    })
    .catch(() => {})
  return tournamentsLoading
}

/** A tournament found by its name, or an online one by its organizer's (its name then unmarked). */
export interface EventHit {
  event: TournamentEvent
  parts: Marks
  to: RouteLocationRaw
  fav: boolean
}
/** A tournaments' player found by their name. */
export interface PlayerHit {
  player: PlayerName
  parts: Marks
  to: RouteLocationRaw
  fav: boolean
}
/** Some of what's found, and how many more there are, on the list `list` leads to. */
export interface Few<H> {
  hits: H[]
  more: number
  list: RouteLocationRaw
}
/** The tournaments and their players are searched for from this many letters: there are tens of thousands. */
const FAR_FROM = 2
/** Whether what finding them needs is in: the online events and every player's name (`loadFar`). */
const farReady = ref(false)
let farLoading: Promise<void> | undefined
const loadFar = () =>
  (farLoading ??= Promise.allSettled([loadOnlineEvents(), loadPlayerNames()]).then(() => void (farReady.value = true)))
/** The tournaments' names folded, kept from one search to the next. */
const foldedEvents = new WeakMap<TournamentEvent, string>()
function foldedEvent(e: TournamentEvent) {
  let s = foldedEvents.get(e)
  if (s === undefined) foldedEvents.set(e, (s = fold(e.name)))
  return s
}

export type MetaKind = 'pokemon' | 'move' | 'ability' | 'item'

/** The meta's categories, in the dex's order: their rankings, their entries' meta pages' route, and, but for the
 * Pokémon (ranked as they are), what of a Pokémon's sets their usage is counted from. */
const META_SECTIONS: { kind: MetaKind; title: MessageKey; list: string; route: string; field?: UsageField }[] = [
  { kind: 'pokemon', title: 'title.pokemon', list: 'rankings', route: 'metaPokemon' },
  { kind: 'move', title: 'title.moves', list: 'moveRankings', route: 'metaMove', field: 'moves' },
  { kind: 'ability', title: 'title.abilities', list: 'abilityRankings', route: 'metaAbility', field: 'abilities' },
  { kind: 'item', title: 'title.items', list: 'itemRankings', route: 'metaItem', field: 'items' },
]

/** Each category's entries in a snapshot's data, by ID, with their usage rank; worked out once per snapshot. */
const metaRanks = new WeakMap<MetaData, Map<MetaKind, Map<string, number>>>()
function ranksIn(d: MetaData) {
  let by = metaRanks.get(d)
  if (!by) {
    by = new Map(
      META_SECTIONS.map(({ kind, field }) => [
        kind,
        field ? ranksOf(usersOf(d, field)) : new Map(Object.entries(d).map(([id, m]) => [id, m!.rank])),
      ]),
    )
    metaRanks.set(d, by)
  }
  return by
}

export interface SearchResults {
  pages: PageHit[]
  /** The meta pages, by category (those without any left out), with their total: each shows `LIMIT` and links to its
   * rankings for the rest. */
  meta: ((typeof META_SECTIONS)[number] & { hits: MetaHit[]; more: number })[]
  types: { id: TypeId; parts: Marks }[]
  natures: { id: string; parts: Marks }[]
  /** The tournaments and their players (`tournaments`). */
  events: Few<EventHit>
  players: Few<PlayerHit>
  /** The dex's entries, by category: the regulation's, and apart, its Not legal ones (`outside`), all of them: no list
   * has them alone, to show the rest. */
  sections: ((typeof SECTIONS)[number] & { hits: Hit[]; more: number; outside: Hit[] })[]
}

/** A result as the recent searches keep it once opened (`useRecentSearches`), where it leads not yet a path; a page of
 * the site (`page`) isn't kept, nor a Not legal entry (`outside`), only the regulation's entries. */
export type Found = Omit<RecentResult, 'to'> & { to: RouteLocationRaw; page?: boolean; outside?: boolean }
const iconOf = (kind: string, id: string): RecentIcon | undefined =>
  kind === 'pokemon'
    ? { kind: 'pokemon', id: id as PokemonId }
    : kind === 'item'
      ? { kind: 'item', id: id as ItemId }
      : undefined
export const foundPage = (p: PageHit): Found => ({ to: p.to, name: p.name, page: true })
/** A meta entry, the search's first sense of an entry: shown with no tag. */
export const foundMeta = (s: { kind: MetaKind }, h: Hit): Found => ({
  to: h.to,
  name: h.name,
  icon: iconOf(s.kind, h.id),
})
/** A dex entry, tagged as such to tell it from the meta's. A Not legal one isn't kept among the recent searches. */
export const foundDex = (s: { kind: SectionKind }, h: Hit): Found => ({
  to: h.to,
  name: h.name,
  icon: h.outside ? undefined : iconOf(s.kind, h.id),
  dex: true,
  outside: !!h.outside,
})
export const foundNature = (id: string): Found => ({ to: `/dex/natures/${id}`, name: natureName(id) })
export const foundType = (id: TypeId): Found => ({
  to: `/dex/types/${id}`,
  name: typeName(id),
  icon: { kind: 'type', id },
})

export const foundEvent = (h: EventHit): Found => ({ to: h.to, name: h.event.name })
export const foundPlayer = (h: PlayerHit): Found => ({ to: h.to, name: h.player.name })

/** Loads what searching needs, in the background: every category's names and descriptions, and which Pokémon the
 * tournaments have. */
export function preloadSearch() {
  void loadDexNames()
  void loadTournamentPokemon()
  void loadDescriptions(['ability', 'move', 'item', 'condition'])
}

/** The site's pages whose name (or, for a section, its page's longer title) matches the folded query `q`. */
function searchPages(q: string): PageHit[] {
  return AREAS.flatMap((a) => {
    const own = split(t(a.label), q)
    const area: PageHit[] = own ? [{ key: a.id, name: t(a.label), parts: own, to: { name: a.route } }] : []
    const sections = a.sections.flatMap((s): PageHit[] => {
      const names = [t(s.label), ...(s.title ? [t(s.title)] : [])]
      for (const name of names) {
        const parts = split(name, q)
        if (parts)
          return [
            {
              key: `${a.id}.${s.key}`,
              name,
              parts,
              to: { name: s.route, params: s.params },
              area: a.label,
              soon: s.soon,
            },
          ]
      }
      return []
    })
    // Its pages' other tabs, a page each; and its pages with a name of their own (the tiers').
    const titled = a.sections.flatMap((s) =>
      (s.subs ?? []).flatMap(({ route, title }): PageHit[] => {
        const parts = title && split(t(title), q)
        return parts ? [{ key: `${a.id}.${route}`, name: t(title), parts, to: { name: route }, area: a.label }] : []
      }),
    )
    const tabs = a.sections.flatMap((s) =>
      (s.tabs ?? []).flatMap((tab): PageHit[] => {
        const parts = split(t(tab.label), q)
        return parts
          ? [{ key: `${a.id}.${s.key}.${tab.key}`, name: t(tab.label), parts, to: { name: tab.route }, area: a.label }]
          : []
      }),
    )
    return [...area, ...sections, ...titled, ...tabs]
  })
}

/** The order hits show in: the reader's favorites first, then names starting with the search, then `rest`. */
const byRelevance =
  <H extends Hit>(rest: (a: H, b: H) => number) =>
  (a: H, b: H) =>
    +b.fav - +a.fav || +!!a.parts[0] - +!!b.parts[0] || rest(a, b)

/**
 * The dex searched by name in the reader's language, as the home and search pages do it: types, and `kinds`; with
 * `pages`, the site's pages too; given the `meta` shown, the meta pages of its Pokémon and of the moves, abilities and
 * items their sets run; with `outside`, the dex's Not legal entries too, in each category apart from the regulation's
 * (loaded once something's searched for); with `tournaments`, the tournaments, official and online, and their players
 * (loaded then too, `loading` meanwhile).
 */
export function useSearch(
  query: () => string,
  kinds: readonly SectionKind[] = SECTIONS.map((s) => s.kind),
  {
    pages = false,
    meta,
    outside = false,
    tournaments = false,
  }: { pages?: boolean; meta?: () => MetaData | null; outside?: boolean; tournaments?: boolean } = {},
) {
  const { isFavorite, isMetaFavorite, isPageFavorite } = useFavorites()
  watchEffect(() => {
    if (outside && query().trim()) void loadOutsideSearch()
  })
  const farAsked = computed(() => tournaments && query().trim().length >= FAR_FROM)
  watchEffect(() => {
    if (farAsked.value) void loadFar()
  })
  /** Whether the tournaments and players are still on their way. */
  const loading = computed(() => farAsked.value && !farReady.value)
  /** The first few, the starred ones before the rest. */
  function few<H extends { fav: boolean }>(all: H[], list: RouteLocationRaw): Few<H> {
    const hits = [...all.filter((h) => h.fav), ...all.filter((h) => !h.fav)]
    return { hits: hits.slice(0, LIMIT), more: Math.max(0, hits.length - LIMIT), list }
  }
  /** The tournaments matching the folded query `q`: the official ones first, the latest first. */
  function searchEvents(q: string) {
    const all: readonly TournamentEvent[] = farAsked.value ? [...LIVE_EVENTS, ...EVENTS, ...ONLINE_EVENTS.value] : []
    const hits = all.flatMap((event): EventHit[] => {
      const parts =
        (mayMatch(foldedEvent(event), q) && split(event.name, q)) ||
        (event.category === 'online' && split(event.organizer.name, q) ? [event.name] : null)
      if (!parts) return []
      const fav = isPageFavorite({ fav: 'tournament', id: event.id, online: event.category === 'online' })
      return [{ event, parts, to: { name: 'tournament', params: { id: event.id } }, fav }]
    })
    return few(hits, { name: 'tournaments', query: { q: query() } })
  }
  /** The players matching it: the official events' first, those with more events first. */
  function searchPlayers(q: string) {
    const all = farAsked.value ? PLAYER_NAMES.value : []
    const hits = all.flatMap((player): PlayerHit[] => {
      const parts = mayMatch(player.folded, q) && split(player.name, q)
      if (!parts) return []
      const { id, online } = player
      const to = { name: online ? 'onlinePlayerRecord' : 'playerRecord', params: { player: id } }
      return [{ player, parts, to, fav: isPageFavorite({ fav: 'player', id, online }) }]
    })
    // Their list over every event, official and online, of any size: it takes the latest regulation's official ones
    // unless told.
    const dates = [...EVENTS, ...ONLINE_EVENTS.value].map((e) => e.date).sort()
    const w = dates.length ? `dates-${dates[0]}~${dates.at(-1)}` : undefined
    return few(hits, { name: 'tournamentPlayers', query: { q: query(), w, cat: 'both', min: '0' } })
  }
  /** The meta snapshot's entries matching the folded query `q`, by category: the starred meta entries first,
   * then by usage; the Pokémon with no usage data there but some from the tournaments after those with. */
  function searchMeta(q: string): SearchResults['meta'] {
    const d = meta?.()
    if (!d) return []
    const ranks = ranksIn(d)
    return META_SECTIONS.map((section) => {
      const ranked = ranks.get(section.kind)!
      const entries: [string, number | undefined][] = [...ranked]
      if (section.kind === 'pokemon')
        for (const id of tournamentPokemon.value) if (!ranked.has(id)) entries.push([id, undefined])
      const hits = entries
        .flatMap(([id, rank]): MetaHit[] => {
          const ref = { kind: section.kind, id } as Ref
          if (!available(ref)) return []
          const name = refName(ref)
          const parts = split(name, q)
          const to = { name: section.route, params: { id } }
          const fav = isMetaFavorite({ kind: section.kind, id } as Ref)
          return parts ? [{ id, name, parts, to, fav, rank }] : []
        })
        .sort(byRelevance((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.name.localeCompare(b.name)))
      return { ...section, hits: hits.slice(0, LIMIT), more: Math.max(0, hits.length - LIMIT) }
    }).filter((s) => s.hits.length)
  }
  /** Each category's entries matching the search; categories without any left out. */
  const results = computed((): SearchResults | null => {
    const q = fold(query().trim())
    if (!q) return null
    const types = TYPES.flatMap((id) => {
      const parts = split(typeName(id), q)
      return parts ? [{ id, parts }] : []
    })
    const natures = NATURE_IDS.flatMap((id) => {
      const parts = split(natureName(id), q)
      return parts ? [{ id, parts }] : []
    }).sort((a, b) => natureName(a.id).localeCompare(natureName(b.id), locale.value))
    // The reader's favorites first, then names starting with the search, then the rest, each alphabetically. Pokémon
    // formes that only look different are left to their species. The Not legal ones (`outside`) after them, apart.
    const found = outside ? outsideSearch.value : null
    const sections = SECTIONS.filter((s) => kinds.includes(s.kind))
      .map((section) => {
        const ids: string[] = availableIds(section.kind)
        const hits = ids
          .filter((id) => section.kind !== 'pokemon' || !POKEMON[id as PokemonId].cosmetic)
          .flatMap((id): Hit[] => {
            const ref = { kind: section.kind, id } as Ref
            const name = refName(ref)
            const parts = split(name, q)
            return parts ? [{ id, name, parts, to: { name: section.route, params: { id } }, fav: isFavorite(ref) }] : []
          })
        const kind = section.kind
        const others =
          found && kind !== 'condition'
            ? found.outsideHits(kind, q).map(({ id, name, parts, ...shown }): Hit => ({
                id,
                name,
                parts,
                to: { name: section.route, params: { id } },
                fav: false,
                outside: shown,
              }))
            : []
        const order = byRelevance<Hit>((a, b) => a.name.localeCompare(b.name, locale.value))
        hits.sort(order)
        others.sort(order)
        return {
          ...section,
          hits: hits.slice(0, LIMIT),
          more: Math.max(0, hits.length - LIMIT),
          outside: others,
        }
      })
      .filter((s) => s.hits.length || s.outside.length)
    return {
      pages: pages ? searchPages(q) : [],
      meta: searchMeta(q),
      types,
      natures,
      sections,
      events: searchEvents(q),
      players: searchPlayers(q),
    }
  })

  /** The only result, if the search has exactly one: Enter opens it. An entry found as both its meta page and its
   * dex entry is one result, its meta page. The tournaments and players found count only with nothing else: a player's
   * name shouldn't keep a Pokémon's from opening. */
  const only = computed((): Found | null => {
    const r = results.value
    if (!r) return null
    const hits = r.sections.flatMap((s) => [...s.hits, ...s.outside])
    const [found, ...others] = r.meta
    const small = r.types.length + r.natures.length
    if (found && (others.length || found.hits.length > 1 || found.more || r.pages.length || small)) return null
    if (found) {
      const m = found.hits[0]!
      const own = r.sections.find((s) => s.kind === found.kind)
      const same = hits.length === 1 && own?.hits[0]?.id === m.id && !own.more
      return hits.length && !same ? null : foundMeta(found, m)
    }
    if (r.pages.length === 1 && !small && !hits.length) return foundPage(r.pages[0]!)
    if (r.pages.length) return null
    if (small === 1 && !hits.length) return r.types.length ? foundType(r.types[0]!.id) : foundNature(r.natures[0]!.id)
    if (hits.length === 1 && !small && !r.sections.some((s) => s.more)) return foundDex(r.sections[0]!, hits[0]!)
    if (hits.length || small || loading.value) return null
    const [event, player] = [r.events.hits, r.players.hits]
    if (event.length + player.length !== 1) return null
    return event[0] ? foundEvent(event[0]) : foundPlayer(player[0]!)
  })

  return { results, only, loading }
}
