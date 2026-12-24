// Every team brought to the tournaments, for the Teams page (`TeamsView`): each regulation's teams in one file, the
// official events' (`generated/tournaments/teams/<reg>.json`) and the online ones' (`…/online/teams/<reg>.json`),
// written by `scripts/teamIndex.ts` (its shape there), loaded on demand, a regulation and category at a time.

import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import { latestFirst, STARTS } from '@/data/regulationDates'
import {
  EVENTS,
  eventOf,
  loadOnlineEvents,
  ONLINE_EVENTS,
  type Slot,
  type TournamentCategory,
  type TournamentEvent,
} from '@/data/tournaments'

/** How far a team made it: 0 the Swiss rounds (Day 1), 1 Day 2, 2 the top cut. */
export type Stage = 0 | 1 | 2

/** A team as brought: its event, the player's placing, name, country and record, how far they made it, the six. */
export interface TeamEntry {
  event: TournamentEvent
  placing: number
  player: string
  country: string
  wins: number
  losses: number
  /** Its matches won and lost, what win rates count: its record less byes, a win there though no match was played. */
  won: number
  lost: number
  stage: Stage
  team: Slot[]
  /** Its Pokémon, sorted: the same six whatever their order (a Mega its own). */
  key: string
}

const INDEXES = import.meta.glob<Record<string, string[]>>(
  ['./generated/tournaments/teams/*.json', './generated/tournaments/online/teams/*.json'],
  { import: 'default' },
)
const fileKey = (category: TournamentCategory, regulation: string) =>
  `./generated/tournaments/${category === 'online' ? 'online/' : ''}teams/${regulation.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`

/** Whether a regulation's teams of a category were generated. */
export const hasTeams = (category: TournamentCategory, regulation: string) => !!INDEXES[fileKey(category, regulation)]

/** The regulation started last of those with any tournaments, official or online, told without loading the online ones. */
export const LATEST_REGULATION = latestFirst([
  ...EVENTS.map((e) => e.regulation),
  ...Object.keys(STARTS).filter((r) => hasTeams('online', r)),
])[0]
/** The categories counted by default: official alone, and the online ones too while the latest regulation has had no
 * official event, so its tournaments are never missed. */
export const DEFAULT_CATEGORIES: readonly TournamentCategory[] = EVENTS.some((e) => e.regulation === LATEST_REGULATION)
  ? ['official']
  : ['official', 'online']

/** A row of the index read: `placing wins losses stage\tplayer\tcountry\tslots`, its matches won and lost after the stage
 * where they aren't its record. */
function readRow(row: string, dict: readonly string[], event: TournamentEvent): TeamEntry {
  const [head = '', player = '', country = '', slots = ''] = row.split('\t')
  const [placing = 0, wins = 0, losses = 0, stage = 0, won = wins, lost = losses] = head.split(' ').map(Number)
  const name = (n: string | undefined) => (n ? (dict[parseInt(n, 36) - 1] ?? null) : null)
  const team = slots
    .split(' ')
    .filter(Boolean)
    .map((s): Slot => {
      const [p, item, ability, nature, ...moves] = s.split('.')
      return [
        name(p) as PokemonId,
        name(item) as ItemId | null,
        name(ability) as AbilityId | null,
        name(nature),
        moves.map(name).filter((m): m is MoveId => !!m),
      ]
    })
  return {
    event,
    placing,
    player,
    country,
    wins,
    losses,
    won,
    lost,
    stage: stage as Stage,
    team,
    key: team
      .map(([p]) => p)
      .sort()
      .join(','),
  }
}

const loaded = new Map<string, Promise<TeamEntry[]>>()
/** A regulation's teams of a category, loaded once; none where there are none. */
export function loadTeams(category: TournamentCategory, regulation: string): Promise<TeamEntry[]> {
  const key = fileKey(category, regulation)
  let p = loaded.get(key)
  if (!p) {
    const file = INDEXES[key]
    p = !file
      ? Promise.resolve([])
      : Promise.all([file(), category === 'online' ? loadOnlineEvents() : undefined]).then(([index]) => {
          const { dict = [], ...events } = index
          return Object.entries(events).flatMap(([id, rows]) => {
            const event = eventOf(id)
            return event ? rows.map((r) => readRow(r, dict, event)) : []
          })
        })
    loaded.set(key, p)
  }
  return p
}

/** The events of the categories given, the latest first: the official ones always known, the online ones once loaded. */
export function eventsIn(categories: readonly TournamentCategory[]): TournamentEvent[] {
  const all = [
    ...(categories.includes('official') ? EVENTS.filter((e) => e.category === 'official') : []),
    ...(categories.includes('online') ? ONLINE_EVENTS.value : []),
  ]
  return all.sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n)
}
