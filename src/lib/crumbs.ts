import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'
import { eventOf } from '@/data/tournaments'
import { t, type MessageKey } from '@/i18n'
import { generatedName } from '@/i18n/refName'
import { INCLUDED_KEYS } from '@/lib/teamWindow'

/** A page above the one shown: its name and the way to it. */
export interface Crumb {
  to: RouteLocationRaw
  label: string
}

/** Entry pages lead back to their category's list (a Pokémon's, ability's, item's or move's meta page, to its rankings); the speed tiers, to Meta; the damage calculator and the speed comparison, to Tools. */
const LISTS: Partial<Record<string, { to: RouteLocationRaw; label: MessageKey }>> = {
  speedTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  bulkTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  powerTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  calc: { to: { name: 'tools' }, label: 'nav.tools' },
  calcInverse: { to: { name: 'tools' }, label: 'nav.tools' },
  calcMeta: { to: { name: 'tools' }, label: 'nav.tools' },
  speedCompare: { to: { name: 'tools' }, label: 'nav.tools' },
  simulator: { to: { name: 'tools' }, label: 'nav.tools' },
  metaPokemon: { to: { name: 'rankings' }, label: 'title.pokemonRankings' },
  metaAbility: { to: { name: 'abilityRankings' }, label: 'title.abilityRankings' },
  metaItem: { to: { name: 'itemRankings' }, label: 'title.itemRankings' },
  metaMove: { to: { name: 'moveRankings' }, label: 'title.moveRankings' },
  tournament: { to: { name: 'tournaments' }, label: 'title.tournaments' },
  upcomingTournaments: { to: { name: 'tournaments' }, label: 'title.tournaments' },
  ability: { to: { name: 'abilities' }, label: 'title.abilities' },
  pokemon: { to: { name: 'pokedex' }, label: 'title.pokemon' },
  move: { to: { name: 'moves' }, label: 'title.moves' },
  item: { to: { name: 'items' }, label: 'title.items' },
  condition: { to: { name: 'conditions' }, label: 'title.conditions' },
  nature: { to: { name: 'natures' }, label: 'title.natures' },
}

/** The pages above a route's, the topmost first, itself left out (its title is right under them): one place each,
 * wherever it was come to from. Most have just their list; the tournaments' go deeper. */
export function crumbsOf(r: RouteLocationNormalizedLoaded): Crumb[] {
  const tournaments: Crumb = { to: { name: 'tournaments' }, label: t('title.tournaments') }
  const id = String(r.params.id)
  switch (r.name) {
    // One side of the matchups page leads back to the whole page, keeping the picks (and, with tabs, that side's tab).
    case 'matchupsSide': {
      const query = { ...r.query, mode: r.params.side === 'atk' ? 'atk' : undefined }
      return [{ to: { name: 'matchups', query }, label: t('nav.matchups') }]
    }
    case 'tournamentPlayer':
      return [
        tournaments,
        { to: { name: 'tournament', params: { id } }, label: eventOf(id)?.name ?? t('tournaments.standings') },
      ]
    case 'playerRecord':
    case 'onlinePlayerRecord': {
      const query = r.name === 'onlinePlayerRecord' ? { cat: 'online' } : {}
      return [tournaments, { to: { name: 'tournamentPlayers', query }, label: t('tournaments.playersTab') }]
    }
    // A Pokémon at the tournaments and its builds: the pages above over the same events.
    case 'tournamentMon':
    case 'metaBuild': {
      const query = Object.fromEntries(INCLUDED_KEYS.map((k) => [k, r.query[k]]))
      const all: Crumb[] = [
        tournaments,
        { to: { name: 'tournamentsPokemon', query }, label: t('tournaments.pokemonStats') },
      ]
      return r.name === 'tournamentMon'
        ? all
        : [...all, { to: { name: 'tournamentMon', params: { id }, query }, label: generatedName('pokemon', id) ?? id }]
    }
  }
  const list = typeof r.name === 'string' ? LISTS[r.name] : undefined
  return list ? [{ to: list.to, label: t(list.label) }] : []
}
