import { computed } from 'vue'
import { t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'

export type TournamentTab = 'events' | 'teams' | 'pokemon' | 'players'

/** The tournaments' tabs, a page each (`BandTabs`): the events, the teams brought to them (`TeamsView`), their Pokémon
 * and their players (`TournamentsView`), in the order the navigation lists them (`areas.ts`). */
export const useTournamentTabs = () =>
  computed((): { value: TournamentTab; label: string; to: NamedLocation }[] => [
    { value: 'events', label: t('tournaments.events'), to: { name: 'tournaments' } },
    { value: 'teams', label: t('nav.teams'), to: { name: 'teams' } },
    { value: 'pokemon', label: t('tournaments.pokemonStats'), to: { name: 'tournamentsPokemon' } },
    { value: 'players', label: t('tournaments.playersTab'), to: { name: 'tournamentPlayers' } },
  ])
