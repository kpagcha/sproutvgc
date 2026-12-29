import { nextTick } from 'vue'
import { createRouter, createWebHistory, type LocationQuery, type RouteLocationNormalized } from 'vue-router'
import { afterPageExit } from '@/lib/pageExit'
import { navEnded, navStarted } from '@/lib/navProgress'
import { TYPES } from '@/data/types'
import { available, type Ref } from '@/data/dex'
import type { MessageKey } from '@/i18n'
import type { AreaId } from '@/lib/areas'
import { loadDexNames } from '@/i18n/refName'
import { hasFavorites } from '@/composables/useFavorites'
import { hasRecent, visitPage } from '@/composables/useRecent'
import { endVisit, recordSetup } from '@/composables/usePageHistory'
import { loadDescriptions, type DescribedKind } from '@/i18n/descriptions'
import { compareMode, compareParams } from '@/lib/tiersState'
import { loadSimulator, simWorker } from '@/lib/sim/start'
import SimulatorPage from '@/views/SimulatorPage.vue'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey?: MessageKey
    /** The page's meta description, for search results and link previews. */
    descKey?: MessageKey
    /** The document's title, when it's to say more than the page's own (`titleKey`), with what it's searched for. */
    headKey?: MessageKey
    /** The page's meta keywords, comma-separated. */
    keywordsKey?: MessageKey
    /** The page shows dex entries (`DexRef`), or will when this says so: navigation waits for the current locale's names. */
    dexNames?: boolean | (() => boolean)
    /** The categories whose descriptions the page shows: navigation waits for the current locale's. */
    descriptions?: DescribedKind[]
    /** Moving between the route's own URLs keeps the scroll: the page brings what changed into view itself. */
    keepScroll?: boolean
    /** The area the page belongs to (`src/lib/areas.ts`), and its section there: the header highlights them. */
    area?: AreaId
    section?: string | ((params: Record<string, unknown>) => string)
    /** Recorded among the home page's recently viewed, as it's left, a page whose view is in its URL: what counts as
     * the same visit (one per page, or a comparison per pair), or nothing while there's nothing to record. */
    recent?: (to: RouteLocationNormalized) => string | null
    /** A page whose setup can be starred: what of its query is the setup (the rest only a moment of it, as what's
     * found), or nothing while there's none to star. Given its params too, for a page whose view is in its path. */
    setup?: (query: LocationQuery, params: RouteLocationNormalized['params']) => Record<string, string> | null
    /** A page whose setup can be starred, in its own recently viewed (`usePageHistory`): what counts as one visit (the
     * Pokémon it's of) and what of its query is kept, or nothing while there's none worth keeping. */
    history?: (
      query: LocationQuery,
      params: RouteLocationNormalized['params'],
    ) => { visit: string; query: Record<string, string> } | null
    /** The page shows the meta's data (`useMeta`): the snapshot it'll show, loaded as navigation starts rather than once
     * the page is set up; `trends`, the dataset before it too (`usePreviousMeta`). */
    metaData?: 'shown' | 'trends'
    /** The data the page loads first, started as navigation does (beside its code and the names it waits for) rather
     * than once the page is set up. */
    prefetch?: (to: RouteLocationNormalized) => void
  }
}

/** A query's plain values, but those named in `omit`. */
export const stringQuery = (query: LocationQuery, omit: readonly string[] = []) =>
  Object.fromEntries(
    Object.entries(query).filter((e): e is [string, string] => typeof e[1] === 'string' && !omit.includes(e[0])),
  )

/** An event's page waits for the online events to be in when its ID isn't an official one's (they load on demand). */
async function loadEventFirst(to: RouteLocationNormalized) {
  const t = await import('@/data/tournaments')
  await t.ensureEvent(String(to.params.id)).catch(() => undefined)
}

/** A tournament's data, for its pages to find on its way: its standings and rounds, and on its Pokémon tab its Pokémon's
 * usage at the events before and the ladder's ranks its standouts go by. A failed load is the page's to show. */
function prefetchEvent(to: RouteLocationNormalized) {
  const id = String(to.params.id)
  const pokemonTab = to.params.tab === 'pokemon'
  void import('@/data/tournaments').then(async (t) => {
    const event = t.eventOf(id)
    if (!event) return
    const quiet = (p: Promise<unknown>) => void p.catch(() => {})
    quiet(t.loadStandings(id))
    quiet(t.loadRounds(id))
    if (!pokemonTab) return
    quiet(t.loadEventUsage(event.category))
    const m = await import('@/data/meta')
    const ladder = m.regulationSnapshot(event.regulation)
    if (ladder) quiet(m.loadRanks(ladder))
  })
}

/** Every tournament player, for a player's page to find on its way. */
function prefetchPlayers() {
  void import('@/data/tournamentPlayers').then((p) => void p.loadPlayers().catch(() => {}))
}
/** The Players tab's, on its default window alone: the latest regulation's, its online events' while it has no others.
 * Any other it loads itself. */
async function prefetchLatestPlayers(to: RouteLocationNormalized) {
  if (to.query.w || to.query.reg || to.query.cat) return
  const [p, t] = await Promise.all([import('@/data/tournamentPlayers'), import('@/data/teams')])
  const latest = t.LATEST_REGULATION
  if (latest) await p.loadPlayersIn(t.DEFAULT_CATEGORIES.at(-1)!, [latest]).catch(() => undefined)
}

/** The meta's data a page shows (`meta.metaData`), on its way as navigation starts: the snapshot its URL names, else the
 * one picked, and for its trends the dataset before. A failed load is the page's to show. */
function prefetchMeta(to: RouteLocationNormalized, kind: 'shown' | 'trends') {
  void import('@/data/meta').then((m) => {
    const id = to.query.meta
    const s = (typeof id === 'string' && m.findSnapshot(id)) || m.selectedSnapshot.value
    const quiet = (load: () => Promise<unknown>) => {
      try {
        void load().catch(() => {})
      } catch {
        // No data for it: the page says so.
      }
    }
    if (!s) return
    quiet(() => m.loadMeta(s))
    const before = kind === 'trends' && m.GENERATED_SNAPSHOTS.find((p) => p.id === s.previous)
    if (before) quiet(() => m.loadMeta(before))
  })
}

// The page's one visit among the recently viewed, whatever its view.
const once = (page: string) => () => page

// The comparison's visit, by its view (its path's last part, the route's `view`): yours against the opponents, one per
// matchup (the two teams, up to six each), once each team has one; the speed order, one whatever its list, once there's
// one in it; read backwards (who moves first), one per pair.
const TEAM_KEYS = ['a', 'b'].flatMap((s) => [s, ...[2, 3, 4, 5, 6].map((n) => `${s}${n}`)])
function compareVisit(query: LocationQuery, view: unknown) {
  const { a, b, list } = query
  const mode = compareMode(view)
  if (mode === 'order') return typeof list === 'string' && list ? 'speedCompare:order' : null
  if (mode === 'reverse')
    return typeof a === 'string' && typeof b === 'string' ? `speedCompare:reverse:${a}:${b}` : null
  return typeof a === 'string' && typeof b === 'string'
    ? `speedCompare:${TEAM_KEYS.map((k) => query[k])
        .filter((x) => typeof x === 'string')
        .join(':')}`
    : null
}

/** The comparison's setup, to star and to keep among its recently viewed: the Pokémon and their builds, but for the two
 * tapped among the matchups and the data shown, and its view as `mode` (none for yours against opponents), as its URL
 * had it while the view was in its query: so one starred then is still the one shown now, and the same Pokémon in two
 * views are two setups. */
function compareSetup(query: LocationQuery, view: unknown) {
  const mode = compareMode(view)
  return { ...stringQuery(query, ['pair', 'meta', 'mode']), ...(mode !== 'vs' && { mode }) }
}

// The meta of a page in an area's section.
const inArea = (area: AreaId, section?: string | ((params: Record<string, unknown>) => string)) => ({ area, section })

// The abilities' or items' rankings: one view, the list its prop.
const usageRankings = (
  list: 'abilities' | 'items',
  name: 'abilityRankings' | 'itemRankings',
  kind: 'ability' | 'item',
) => ({
  path: `/meta/${list}`,
  name,
  component: () => import('@/views/UsageRankingsView.vue'),
  props: { list },
  meta: {
    titleKey: `title.${name}` as const,
    descKey: `desc.${name}` as const,
    headKey: `head.${name}` as const,
    keywordsKey: `keywords.${name}` as const,
    dexNames: true,
    descriptions: [kind],
    metaData: 'trends' as const,
    recent: once(name),
    ...inArea('meta', 'rankings'),
  },
})

// An ability's, item's or move's meta page: one view, the kind its prop.
const metaEntry = (
  list: 'abilities' | 'items' | 'moves',
  name: 'metaAbility' | 'metaItem' | 'metaMove',
  kind: 'ability' | 'item' | 'move',
) => ({
  path: `/meta/${list}/:id`,
  name,
  component: () => import('@/views/MetaEntryView.vue'),
  props: { kind },
  meta: {
    metaData: 'trends' as const,
    titleKey: `title.${name}` as const,
    descKey: `desc.${name}` as const,
    headKey: `head.${name}` as const,
    keywordsKey: `keywords.${name}` as const,
    dexNames: true,
    descriptions: [kind],
    recent: ({ params }: RouteLocationNormalized) => `${name}:${String(params.id)}`,
    ...inArea('meta', 'rankings'),
  },
})

// An area's own page, listing its sections.
const area = (id: AreaId, titleKey: MessageKey, descKey: MessageKey) => ({
  path: `/${id}`,
  name: id,
  component: () => import('@/views/AreaView.vue'),
  meta: { titleKey, descKey, ...inArea(id) },
})

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      // Its favorites and recently viewed show dex entries.
      meta: {
        metaData: 'shown',
        descKey: 'desc.home',
        keywordsKey: 'keywords.home',
        dexNames: () => hasFavorites() || hasRecent(),
      },
    },

    // The dex: what exists in the regulation.
    area('dex', 'title.dex', 'desc.dex'),
    {
      // `/dex/types` lists every type; `/dex/types/fire` also shows that type's matchups.
      path: `/dex/types/:type(${TYPES.join('|')})?`,
      name: 'types',
      component: () => import('@/views/TypesView.vue'),
      meta: {
        titleKey: 'title.types',
        descKey: 'desc.types',
        dexNames: true,
        keepScroll: true,
        ...inArea('dex', 'types'),
      },
    },
    {
      // Each list's tabs per generation, a path each (`useGenTab`): `/dex/gen4/abilities`; Champions' bare.
      path: '/dex/:gen(gen[1-9])?/abilities',
      name: 'abilities',
      component: () => import('@/views/AbilitiesView.vue'),
      meta: {
        titleKey: 'title.abilities',
        descKey: 'desc.abilities',
        dexNames: true,
        descriptions: ['ability'],
        ...inArea('dex', 'abilities'),
      },
    },
    {
      // Each entry as a generation's games had it, a path each (`/dex/gen4/abilities/levitate`); as Champions has it,
      // bare. So the other entries' pages below.
      path: '/dex/:gen(gen[1-9])?/abilities/:id',
      name: 'ability',
      component: () => import('@/views/AbilityView.vue'),
      // The layout describes an ability's own page; the list's description is for an ID the regulation lacks.
      meta: {
        titleKey: 'title.abilities',
        descKey: 'desc.abilities',
        dexNames: true,
        descriptions: ['ability'],
        ...inArea('dex', 'abilities'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/pokemon',
      name: 'pokedex',
      component: () => import('@/views/PokedexView.vue'),
      meta: {
        titleKey: 'title.pokemon',
        descKey: 'desc.pokedex',
        headKey: 'head.pokedex',
        keywordsKey: 'keywords.pokedex',
        dexNames: true,
        ...inArea('dex', 'pokemon'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/pokemon/:id',
      name: 'pokemon',
      component: () => import('@/views/PokemonView.vue'),
      meta: {
        titleKey: 'title.pokemon',
        descKey: 'desc.pokedex',
        dexNames: true,
        descriptions: ['ability', 'move'],
        ...inArea('dex', 'pokemon'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/moves',
      name: 'moves',
      component: () => import('@/views/MovesView.vue'),
      meta: {
        titleKey: 'title.moves',
        descKey: 'desc.moves',
        dexNames: true,
        descriptions: ['move'],
        ...inArea('dex', 'moves'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/moves/:id',
      name: 'move',
      component: () => import('@/views/MoveView.vue'),
      meta: {
        titleKey: 'title.moves',
        descKey: 'desc.moves',
        dexNames: true,
        descriptions: ['move'],
        ...inArea('dex', 'moves'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/items',
      name: 'items',
      component: () => import('@/views/ItemsView.vue'),
      meta: {
        titleKey: 'title.items',
        descKey: 'desc.items',
        dexNames: true,
        descriptions: ['item'],
        ...inArea('dex', 'items'),
      },
    },
    {
      path: '/dex/:gen(gen[1-9])?/items/:id',
      name: 'item',
      component: () => import('@/views/ItemView.vue'),
      meta: {
        titleKey: 'title.items',
        descKey: 'desc.items',
        dexNames: true,
        descriptions: ['item'],
        ...inArea('dex', 'items'),
      },
    },
    {
      path: '/dex/conditions',
      name: 'conditions',
      component: () => import('@/views/ConditionsView.vue'),
      meta: {
        titleKey: 'title.conditions',
        descKey: 'desc.conditions',
        dexNames: true,
        descriptions: ['condition'],
        ...inArea('dex', 'conditions'),
      },
    },
    {
      path: '/dex/conditions/:id',
      name: 'condition',
      component: () => import('@/views/ConditionView.vue'),
      meta: {
        titleKey: 'title.conditions',
        descKey: 'desc.conditions',
        dexNames: true,
        descriptions: ['condition'],
        ...inArea('dex', 'conditions'),
      },
    },
    {
      path: '/dex/natures',
      name: 'natures',
      component: () => import('@/views/NaturesView.vue'),
      meta: { titleKey: 'title.natures', descKey: 'desc.natures', ...inArea('dex', 'natures') },
    },
    {
      path: '/dex/natures/:id',
      name: 'nature',
      component: () => import('@/views/NatureView.vue'),
      meta: { titleKey: 'title.natures', descKey: 'desc.natures', ...inArea('dex', 'natures') },
    },

    // Meta: what players use, and how it does.
    // Its rankings are what most come for, so the area opens on them: the sections are in the bar under the header.
    { path: '/meta', name: 'meta', redirect: { name: 'rankings' } },
    {
      path: '/meta/pokemon',
      name: 'rankings',
      component: () => import('@/views/RankingsView.vue'),
      meta: {
        metaData: 'trends',
        titleKey: 'title.pokemonRankings',
        descKey: 'desc.pokemonRankings',
        headKey: 'head.pokemonRankings',
        keywordsKey: 'keywords.pokemonRankings',
        dexNames: true,
        recent: once('rankings'),
        ...inArea('meta', 'rankings'),
      },
    },
    // A build's page, its address while it was the meta page's.
    {
      path: '/meta/pokemon/:id/build',
      redirect: (to) => ({ name: 'metaBuild', params: to.params, query: to.query, hash: to.hash }),
    },
    {
      path: '/meta/pokemon/:id',
      name: 'metaPokemon',
      component: () => import('@/views/MetaPokemonView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.metaPokemon',
        descKey: 'desc.metaPokemon',
        headKey: 'head.metaPokemon',
        keywordsKey: 'keywords.metaPokemon',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        recent: ({ params }) => `metaPokemon:${String(params.id)}`,
        ...inArea('meta', 'rankings'),
      },
    },
    {
      path: '/meta/moves',
      name: 'moveRankings',
      component: () => import('@/views/MoveRankingsView.vue'),
      meta: {
        metaData: 'trends',
        titleKey: 'title.moveRankings',
        descKey: 'desc.moveRankings',
        headKey: 'head.moveRankings',
        keywordsKey: 'keywords.moveRankings',
        dexNames: true,
        descriptions: ['move'],
        recent: once('moveRankings'),
        ...inArea('meta', 'rankings'),
      },
    },
    metaEntry('moves', 'metaMove', 'move'),
    usageRankings('items', 'itemRankings', 'item'),
    usageRankings('abilities', 'abilityRankings', 'ability'),
    metaEntry('abilities', 'metaAbility', 'ability'),
    metaEntry('items', 'metaItem', 'item'),
    // The official tournaments, and each one's standings and Pokémon, a page each (`/pokemon` the second), and each of
    // its players'.
    {
      path: '/meta/tournaments',
      name: 'tournaments',
      component: () => import('@/views/TournamentsView.vue'),
      meta: {
        titleKey: 'title.tournaments',
        descKey: 'desc.tournaments',
        headKey: 'head.tournaments',
        keywordsKey: 'keywords.tournaments',
        dexNames: true,
        recent: once('tournaments'),
        ...inArea('meta', 'tournaments'),
      },
    },
    // The teams brought to the tournaments, the tab after the Events: their compositions and cores, what pairs with a core, and who ran them.
    {
      path: '/meta/tournaments/teams',
      name: 'teams',
      component: () => import('@/views/TeamsView.vue'),
      meta: {
        titleKey: 'title.teams',
        descKey: 'desc.teams',
        headKey: 'head.teams',
        keywordsKey: 'keywords.teams',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        recent: once('teams'),
        ...inArea('meta', 'tournaments'),
      },
    },
    // Every player across the events, the Events' tab beside it; and each player's page, all their events.
    {
      path: '/meta/tournaments/players',
      name: 'tournamentPlayers',
      component: () => import('@/views/TournamentsView.vue'),
      props: { players: true },
      meta: {
        titleKey: 'title.tournamentPlayers',
        descKey: 'desc.tournamentPlayers',
        headKey: 'head.tournamentPlayers',
        keywordsKey: 'keywords.tournamentPlayers',
        recent: once('tournamentPlayers'),
        prefetch: prefetchLatestPlayers,
        ...inArea('meta', 'tournaments'),
      },
    },
    {
      path: '/meta/tournaments/players/:player',
      name: 'playerRecord',
      component: () => import('@/views/PlayerRecordView.vue'),
      meta: {
        titleKey: 'title.playerRecord',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        prefetch: prefetchPlayers,
        ...inArea('meta', 'tournaments'),
      },
    },
    // An online events' player, by their Limitless handle: kept apart from the official players, whose slugs it can match.
    {
      path: '/meta/tournaments/online/players/:player',
      name: 'onlinePlayerRecord',
      component: () => import('@/views/PlayerRecordView.vue'),
      props: { online: true },
      meta: {
        titleKey: 'title.playerRecord',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        ...inArea('meta', 'tournaments'),
      },
    },
    // The Pokémon over a window of events, the tab beside the Events and Players.
    {
      path: '/meta/tournaments/pokemon',
      name: 'tournamentsPokemon',
      component: () => import('@/views/TournamentsView.vue'),
      props: { pokemon: true },
      meta: {
        titleKey: 'title.tournamentsPokemon',
        descKey: 'desc.tournamentsPokemon',
        headKey: 'head.tournamentsPokemon',
        keywordsKey: 'keywords.tournamentsPokemon',
        dexNames: true,
        recent: once('tournamentsPokemon'),
        ...inArea('meta', 'tournaments'),
      },
    },
    // A Pokémon at the tournaments, over the same events as the Pokémon tab.
    {
      path: '/meta/tournaments/pokemon/:id',
      name: 'tournamentMon',
      component: () => import('@/views/TournamentMonView.vue'),
      meta: {
        titleKey: 'title.tournamentMon',
        descKey: 'desc.tournamentMon',
        headKey: 'head.tournamentMon',
        keywordsKey: 'keywords.tournamentMon',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        recent: ({ params }) => `tournamentMon:${String(params.id)}`,
        ...inArea('meta', 'tournaments'),
      },
    },
    {
      // One of a Pokémon's builds (`?b=`, `buildParam`): the tournament teams that ran it.
      path: '/meta/tournaments/pokemon/:id/build',
      name: 'metaBuild',
      component: () => import('@/views/MetaBuildView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.metaBuild',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        ...inArea('meta', 'tournaments'),
      },
    },
    // The events still to come.
    {
      path: '/meta/tournaments/upcoming',
      name: 'upcomingTournaments',
      component: () => import('@/views/TournamentsView.vue'),
      props: { upcoming: true },
      meta: {
        titleKey: 'title.upcomingTournaments',
        descKey: 'desc.upcomingTournaments',
        headKey: 'head.upcomingTournaments',
        keywordsKey: 'keywords.upcomingTournaments',
        recent: once('upcomingTournaments'),
        ...inArea('meta', 'tournaments'),
      },
    },
    {
      path: '/meta/tournaments/:id/:tab(pokemon|rounds)?',
      name: 'tournament',
      component: () => import('@/views/TournamentView.vue'),
      beforeEnter: loadEventFirst,
      meta: {
        titleKey: 'title.tournament',
        descKey: 'desc.tournament',
        keywordsKey: 'keywords.tournament',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        prefetch: prefetchEvent,
        recent: ({ params }) => `tournament:${String(params.id)}`,
        ...inArea('meta', 'tournaments'),
      },
    },
    // A player of a tournament, by placing: their team and their matches round by round.
    {
      path: '/meta/tournaments/:id/players/:placing(\\d+)',
      name: 'tournamentPlayer',
      component: () => import('@/views/TournamentPlayerView.vue'),
      beforeEnter: loadEventFirst,
      meta: {
        titleKey: 'title.tournamentPlayer',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        prefetch: prefetchEvent,
        ...inArea('meta', 'tournaments'),
      },
    },
    // The teams' address while they were a section of their own.
    { path: '/meta/teams', redirect: (to) => ({ name: 'teams', query: to.query, hash: to.hash }) },
    // Its address while it was coming soon.
    { path: '/meta/reports', redirect: { name: 'tournaments' } },
    // The tiers: one section, a page each under it; the section's own address the speed tiers'.
    { path: '/meta/tiers', redirect: { name: 'speedTiers' } },
    {
      path: '/meta/tiers/speed',
      name: 'speedTiers',
      component: () => import('@/views/SpeedTiersView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.speedTiers',
        descKey: 'desc.speedTiers',
        headKey: 'head.speedTiers',
        keywordsKey: 'keywords.speedTiers',
        dexNames: true,
        keepScroll: true,
        recent: once('speedTiers'),
        // Everything but what's found, the chips tapped, the Pokémon kept (from before) and the Speed picked, and the data shown (the
        // reader's choice on every page, not the setup's).
        setup: (query) => stringQuery(query, ['find', 'findmode', 'keep', 'vs', 'at', 'meta']),
        // Its own recently viewed: a visit per Pokémon of yours (or, without one, per first Pokémon found), what's
        // found kept too.
        history: (query) => {
          const find = typeof query.find === 'string' ? query.find.split(',')[0] : undefined
          const of = typeof query.mine === 'string' && query.mine ? `mine:${query.mine}` : find && `find:${find}`
          return typeof of === 'string' ? { visit: of, query: stringQuery(query, ['vs', 'at', 'meta']) } : null
        },
        ...inArea('meta', 'tiers'),
      },
    },

    {
      path: '/meta/tiers/bulk',
      name: 'bulkTiers',
      component: () => import('@/views/BalanceTiersView.vue'),
      props: { measure: 'bulk' },
      meta: {
        metaData: 'shown',
        titleKey: 'title.bulkTiers',
        descKey: 'desc.bulkTiers',
        headKey: 'head.bulkTiers',
        keywordsKey: 'keywords.bulkTiers',
        dexNames: true,
        keepScroll: true,
        recent: once('bulkTiers'),
        // As the speed tiers': everything but what's found, the Pokémon tapped and the data shown.
        setup: (query) => stringQuery(query, ['find', 'findmode', 'vs', 'meta']),
        ...inArea('meta', 'tiers'),
      },
    },
    {
      path: '/meta/tiers/power',
      name: 'powerTiers',
      component: () => import('@/views/BalanceTiersView.vue'),
      props: { measure: 'power' },
      meta: {
        metaData: 'shown',
        titleKey: 'title.powerTiers',
        descKey: 'desc.powerTiers',
        headKey: 'head.powerTiers',
        keywordsKey: 'keywords.powerTiers',
        dexNames: true,
        keepScroll: true,
        recent: once('powerTiers'),
        // As the speed tiers': everything but what's found, the Pokémon tapped and the data shown.
        setup: (query) => stringQuery(query, ['find', 'findmode', 'vs', 'meta']),
        ...inArea('meta', 'tiers'),
      },
    },
    // Their addresses before they were one section, their setups kept.
    { path: '/meta/speed-tiers', redirect: (to) => ({ name: 'speedTiers', query: to.query, hash: to.hash }) },
    { path: '/meta/bulk-tiers', redirect: (to) => ({ name: 'bulkTiers', query: to.query, hash: to.hash }) },
    { path: '/meta/power-tiers', redirect: (to) => ({ name: 'powerTiers', query: to.query, hash: to.hash }) },

    // Tools: what you interact with.
    area('tools', 'title.tools', 'desc.tools'),
    {
      path: '/tools/calc',
      name: 'calc',
      component: () => import('@/views/CalcView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.calc',
        descKey: 'desc.calc',
        headKey: 'head.calc',
        keywordsKey: 'keywords.calc',
        dexNames: true,
        descriptions: ['ability', 'move', 'item', 'condition'],
        // Its two sides and the field, once a side has a Pokémon, but for the data shown.
        setup: (query) => (query.a || query.b ? stringQuery(query, ['meta']) : null),
        ...inArea('tools', 'calc'),
      },
    },
    {
      // The damage calculator read backwards, the damage solver, its other tab and a section of its own: the same
      // Pokémon and field (the URL's), and what of either set gets what the hits say. Its address before,
      // `/tools/calc/inverse`, leads there.
      path: '/tools/calc/solver',
      name: 'calcInverse',
      component: () => import('@/views/CalcView.vue'),
      props: { inverse: true },
      meta: {
        metaData: 'shown',
        titleKey: 'title.calcInverse',
        descKey: 'desc.calcInverse',
        headKey: 'head.calcInverse',
        keywordsKey: 'keywords.calcInverse',
        dexNames: true,
        descriptions: ['ability', 'move', 'item', 'condition'],
        setup: (query) => (query.a || query.b ? stringQuery(query, ['meta']) : null),
        ...inArea('tools', 'damageSolver'),
      },
    },
    {
      // Your Pokémon against the meta, its third tab: the same Pokémon and field (the URL's), yours alone on the page
      // beside its matchups with the most used, a row tapped making it the opponent on the damage tab.
      path: '/tools/calc/meta',
      name: 'calcMeta',
      component: () => import('@/views/CalcView.vue'),
      props: { against: true },
      meta: {
        metaData: 'shown',
        titleKey: 'title.calcMeta',
        descKey: 'desc.calcMeta',
        headKey: 'head.calcMeta',
        keywordsKey: 'keywords.calcMeta',
        dexNames: true,
        descriptions: ['ability', 'move', 'item', 'condition'],
        setup: (query) => (query.a || query.b ? stringQuery(query, ['meta']) : null),
        ...inArea('tools', 'calc'),
      },
    },
    { path: '/tools/calc/inverse', redirect: (to) => ({ name: 'calcInverse', query: to.query, hash: to.hash }) },
    {
      // Pokémon's Speeds compared, linked to and from the speed tiers: yours against opponents, in speed order
      // (`/tools/compare-speeds/order`) or read backwards, the speed solver (`/tools/compare-speeds/solver`, a section of
      // its own too), a page each, one route: the view is its path's last part (`view`), so going from one to another is
      // the same page. Its addresses before, `…/moves-first` and `…/moved-first`, lead there.
      path: '/tools/compare-speeds/:view(order|solver|moves-first|moved-first)?',
      beforeEnter: (to) =>
        to.params.view === 'moves-first' || to.params.view === 'moved-first'
          ? { name: 'speedCompare', params: { view: 'solver' }, query: to.query, hash: to.hash }
          : undefined,
      name: 'speedCompare',
      component: () => import('@/views/SpeedCompareView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.speedCompare',
        descKey: 'desc.speedCompare',
        headKey: 'head.speedCompare',
        keywordsKey: 'keywords.speedCompare',
        dexNames: true,
        // Yours against the opponents: one per matchup (the two, or the four), once each team has one. The speed order:
        // one, whatever its list, once there's one in it.
        recent: ({ query, params }) => compareVisit(query, params.view),
        // The Pokémon and their builds, once each team has one (in speed order, once there's one).
        setup: (query, params) => (compareVisit(query, params.view) ? compareSetup(query, params.view) : null),
        // Its own recently viewed: a visit per matchup, as the home page's.
        history: (query, params) => {
          const visit = compareVisit(query, params.view)
          return visit ? { visit, query: compareSetup(query, params.view) } : null
        },
        // Its views' tabs head the page: going from one to another leaves it where it is.
        keepScroll: true,
        ...inArea('tools', (params) => (compareMode(params.view) === 'reverse' ? 'speedSolver' : 'speedCompare')),
      },
    },
    {
      path: '/tools/team-builder',
      name: 'teamBuilder',
      component: () => import('@/views/TeamBuilderView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.teamBuilder',
        descKey: 'desc.teamBuilder',
        headKey: 'head.teamBuilder',
        keywordsKey: 'keywords.teamBuilder',
        dexNames: true,
        descriptions: ['ability', 'move', 'item'],
        ...inArea('tools', 'teamBuilder'),
      },
    },
    {
      path: '/tools/simulator',
      name: 'simulator',
      // Shown at once, its frame while its code and names load (`SimulatorPage`): the router waits for none of it.
      component: SimulatorPage,
      meta: {
        // A battle's link needs the simulator, not the meta's data, which only its sets' pickers show.
        prefetch: (to) => {
          // A failed load is the page's to show.
          loadSimulator().catch(() => {})
          if (to.query.p) simWorker()
          else prefetchMeta(to, 'shown')
        },
        titleKey: 'title.sim',
        descKey: 'desc.sim',
        headKey: 'head.sim',
        keywordsKey: 'keywords.sim',
        // A battle, not the two sides a damage calc opens it with.
        setup: (query) => (query.p ? stringQuery(query, ['meta']) : null),
        ...inArea('tools', 'simulator'),
      },
    },
    {
      // The type matchups and the type chart, one page with a tab each (`TypeToolsView`, the tab its child route), each
      // its own URL, title and description, for search; one page, so going from one tab to the other doesn't slide it.
      path: '/tools/types',
      component: () => import('@/views/TypeToolsView.vue'),
      children: [
        { path: '', redirect: { name: 'matchups' } },
        {
          path: 'matchups',
          name: 'matchups',
          component: () => import('@/views/TypeMatchupsView.vue'),
          meta: {
            titleKey: 'title.matchups',
            descKey: 'desc.matchups',
            headKey: 'head.matchups',
            keywordsKey: 'keywords.matchups',
            dexNames: true,
            metaData: 'shown',
            recent: once('matchups'),
            keepScroll: true,
            ...inArea('tools', 'matchups'),
          },
        },
        {
          path: 'chart',
          name: 'chart',
          component: () => import('@/views/TypeChartView.vue'),
          meta: {
            titleKey: 'title.chart',
            descKey: 'desc.chart',
            headKey: 'head.chart',
            keywordsKey: 'keywords.chart',
            keepScroll: true,
            ...inArea('tools', 'matchups'),
          },
        },
      ],
    },
    {
      // One side of the matchups on its own, linked from the side-by-side headings: no tabs.
      path: '/tools/types/matchups/:side(def|atk)',
      name: 'matchupsSide',
      component: () => import('@/views/TypeMatchupsView.vue'),
      meta: {
        titleKey: 'title.matchups',
        descKey: 'desc.matchups',
        headKey: 'head.matchups',
        keywordsKey: 'keywords.matchups',
        dexNames: true,
        metaData: 'shown',
        recent: once('matchups'),
        ...inArea('tools', 'matchups'),
      },
    },
    // Their addresses before.
    { path: '/tools/matchups', redirect: (to) => ({ name: 'matchups', query: to.query }) },
    {
      path: '/tools/matchups/:side(def|atk)',
      redirect: (to) => ({ name: 'matchupsSide', params: to.params, query: to.query }),
    },
    { path: '/tools/type-chart', redirect: (to) => ({ name: 'chart', query: to.query }) },
    area('quizzes', 'title.quizzes', 'desc.quizzes'),
    {
      path: '/quizzes/speed',
      name: 'speedQuiz',
      component: () => import('@/views/SpeedQuizView.vue'),
      meta: {
        metaData: 'shown',
        titleKey: 'title.speedQuiz',
        descKey: 'desc.speedQuiz',
        headKey: 'head.speedQuiz',
        keywordsKey: 'keywords.speedQuiz',
        dexNames: true,
        ...inArea('quizzes', 'speedQuiz'),
      },
    },
    {
      path: '/quizzes/types',
      name: 'quiz',
      component: () => import('@/views/TypeQuizView.vue'),
      meta: {
        titleKey: 'title.quiz',
        descKey: 'desc.quiz',
        headKey: 'head.quiz',
        keywordsKey: 'keywords.quiz',
        ...inArea('quizzes', 'typeQuiz'),
      },
    },

    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { titleKey: 'title.settings' },
    },
    {
      // Signing in (`VITE_ACCOUNTS` only; without it the page goes on to `from` at once). Not meant to be found.
      path: '/sign-in',
      name: 'signIn',
      component: () => import('@/views/SignInView.vue'),
      meta: { titleKey: 'title.signIn' },
    },
    {
      // A team shared by link, for anyone (`SharedTeamView`). Not meant to be found: not among the build's pages.
      path: '/t/:slug',
      name: 'sharedTeam',
      component: () => import('@/views/SharedTeamView.vue'),
      meta: { titleKey: 'title.sharedTeam', dexNames: true, descriptions: ['ability', 'move', 'item'] },
    },
    {
      path: '/changelog',
      name: 'changelog',
      component: () => import('@/views/ChangelogView.vue'),
      meta: { titleKey: 'title.changelog', descKey: 'desc.changelog', dexNames: true },
    },
    {
      path: '/credits',
      name: 'credits',
      component: () => import('@/views/CreditsView.vue'),
      meta: { titleKey: 'title.credits', descKey: 'desc.credits' },
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('@/views/PrivacyView.vue'),
      meta: { titleKey: 'title.privacy', descKey: 'desc.privacy' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  // A new page opens at the top, and going back or forward returns to where it was left. Query changes (matchup
  // picks, filters, the search) stay put.
  async scrollBehavior(to, from, savedPosition) {
    // Between entries of one kind (one Pokémon to another) the page stays, with no transition to wait for.
    const samePage = (to.matched[0]?.path ?? to.path) === (from.matched[0]?.path ?? from.path)
    if (!savedPosition && (to.path === from.path || (samePage && to.meta.keepScroll))) return false
    // A match led to (`?match=`, the Rounds tab's) is scrolled to by its page, once drawn.
    const toMatch = !savedPosition && to.query.match !== undefined
    // On first load (a reload restoring its position) there's no page leaving.
    if (!samePage && from.matched.length) {
      await afterPageExit()
      await nextTick()
    }
    // A part of the page led to (`#usage-data`, the data dialog's way to its settings): there, a little room over it.
    if (!savedPosition && to.hash) return { el: to.hash, top: 12 }
    if (savedPosition && !(await settledFor(savedPosition.top))) return false
    return toMatch ? false : (savedPosition ?? { top: 0 })
  },
})

// Where the page is as it's reloaded or left for another site, for a reload to come back to. vue-router keeps it on
// `pagehide`, too late for a reload to have it, and as the tab is hidden: alone, a reload would go back to where the
// page was when the reader last switched tabs.
window.addEventListener('beforeunload', () => {
  window.history.replaceState({ ...window.history.state, scroll: { left: window.scrollX, top: window.scrollY } }, '')
})

/** Until the page is tall enough to be scrolled back to `top` and has stopped growing for a few frames, or a while has
 * gone by: a page come back to is drawn again, its panels filling in as their data comes (most of it loaded already), and
 * scrolled before then it'd stop short of where it was left. A page still loading (`aria-busy`: its placeholders are as
 * still as the page itself, but not as tall) is waited for longer. False if the reader scrolled meanwhile: they're left
 * where they are. */
async function settledFor(top: number): Promise<boolean> {
  const start = performance.now()
  let last = -1
  let still = 0
  let moved = false
  const onMove = () => (moved = true)
  const moves = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const
  for (const e of moves) window.addEventListener(e, onMove, { passive: true })
  try {
    while (!moved) {
      await new Promise((done) => requestAnimationFrame(done))
      const busy = !!document.querySelector('[aria-busy="true"]')
      if (performance.now() - start > (busy ? 8000 : 1500)) break
      const height = document.documentElement.scrollHeight
      still = !busy && height === last && height >= top + document.documentElement.clientHeight ? still + 1 : 0
      if (still >= 3) break
      last = height
    }
    return !moved
  } finally {
    for (const e of moves) window.removeEventListener(e, onMove)
  }
}

// The build's pages for search engines are folders (`scripts/seoPages.ts`), which GitHub Pages opens with a trailing
// slash: the app's own URLs have none.
router.beforeEach((to) =>
  to.path.length > 1 && to.path.endsWith('/')
    ? { path: to.path.replace(/\/+$/, ''), query: to.query, hash: to.hash, replace: true }
    : undefined,
)

// The comparison's views are pages of their own, the view in the path: its address while it was in the query
// (`?mode=order`, `?mode=reverse`), as older links and the setups starred have it, leads there, the query left without it.
router.beforeEach((to) => {
  if (to.name !== 'speedCompare' || to.query.mode === undefined) return
  const { mode, ...query } = to.query
  const params = to.params.view ? to.params : compareParams(compareMode(mode))
  return { name: 'speedCompare', params, query, hash: to.hash, replace: true }
})

// A page change slow to show, said by a bar at the top (`NavProgress`): from its start until it's shown, or fails.
router.beforeEach((to) => {
  navStarted(to)
})
router.afterEach((to) => navEnded(to))
router.onError(() => navEnded())

// What a page loads first, started as navigation does, beside its code rather than after it: its own data, the meta's
// it shows, and the names and descriptions navigation waits for (`beforeResolve`, below, once the code is in).
router.beforeEach((to) => {
  to.meta.prefetch?.(to)
  if (to.meta.metaData) prefetchMeta(to, to.meta.metaData)
  void startNames(to)
})

// Pages whose view is in their URL go among the recently viewed as they're opened, each change to the view (a
// `router.replace`) keeping the visit where it's left.
router.afterEach((to, _from, failure) => {
  const page = !failure && to.meta.recent?.(to)
  if (!page) return
  visitPage({ page, path: to.path, query: stringQuery(to.query) })
})

// Pages whose setup can be starred keep the setups they're at lately (`usePageHistory`), a visit at a time: arriving at
// the page starts one, leaving it ends it.
router.afterEach((to, from, failure) => {
  if (failure) return
  if (from.name !== to.name && from.meta.history) endVisit(String(from.name))
  const kept = to.meta.history?.(to.query, to.params)
  if (!to.meta.history) return
  const page = String(to.name)
  if (from.name !== to.name) endVisit(page)
  recordSetup({ page, path: to.path, query: kept?.query ?? {} }, kept?.visit ?? null)
})

// Pages showing dex entries render with their names (and descriptions) in place, rather than filling them in once
// they load.
function startNames(to: RouteLocationNormalized) {
  return Promise.all([
    (typeof to.meta.dexNames === 'function' ? to.meta.dexNames() : to.meta.dexNames) && loadDexNames(),
    to.meta.descriptions && loadDescriptions(to.meta.descriptions),
  ])
}
router.beforeResolve(async (to) => {
  await startNames(to)
})

// A dex entry's page waits for the generations each entry is in (`src/data/outside.ts`), for its line of them, a
// Pokémon's for every evolutionary family, for its own across both sets, and for
// the dex's Not legal entries when its ID isn't one the regulation has, so a link to a Not legal one opens on it rather
// than on "not found"; an entry's page in a generation (`/dex/gen4/pokemon/garchomp`) for that generation's data. A guard on every navigation, not the routes' own `beforeEnter`, which moving from one entry to
// another doesn't run.
const DEX_ENTRIES: Record<string, 'pokemon' | 'move' | 'ability' | 'item'> = {
  pokemon: 'pokemon',
  move: 'move',
  ability: 'ability',
  item: 'item',
}
router.beforeResolve(async (to) => {
  const kind = DEX_ENTRIES[String(to.name)]
  if (!kind) return
  // eslint-disable-next-line no-restricted-syntax -- loads them for the dex's pages alone
  const { loadFamilies, loadGeneration, loadGenerations, loadOutside, parseGeneration } = await import('@/data/outside')
  const legal = available({ kind, id: String(to.params.id) } as Ref)
  const gen = parseGeneration(to.params.gen)
  await Promise.all([
    loadGenerations(),
    kind === 'pokemon' && loadFamilies(),
    legal || loadOutside(),
    gen && loadGeneration(gen),
  ]).catch(() => undefined)
})
