import { useLocalStorage } from '@vueuse/core'
import { pokemon, type PokemonId } from '@/data/dex'
import { refName } from '@/i18n/refName'
import type { Lane, OffenseVerdict, Side } from '@/lib/teamBalance'

/** Dev only: the team builder's Bulk and Power charts to compare, picked in Settings or by `?balance=` in its address: the
 *  site's curves (`BalanceLanes`), or a row a Pokémon (`BalanceRows`), a bar a side or both sides on one line, the verdict
 *  naming who stands out. */
export const BALANCE_LOOKS = { curves: 'Curves', bars: 'Bars', line: 'One line' } as const
export type BalanceLook = keyof typeof BALANCE_LOOKS

export const balanceLook = useLocalStorage<BalanceLook>('sproutvgc.dev.balance', 'curves')
const asked = new URLSearchParams(location.search).get('balance')
if (asked && asked in BALANCE_LOOKS) balanceLook.value = asked as BalanceLook

/** Behind three quarters of the meta, or ahead of them: its outer quarters. */
export const LOW = 0.25
export const HIGH = 0.75

const list = (ids: PokemonId[]) => {
  const names = ids.map((id) => refName(pokemon(id)))
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** The verdict naming who's frail, and on which side. */
export function bulkVerdict(lanes: Record<Side, Lane>): string {
  const low = (s: Side) => lanes[s].points.filter((p) => p.rank !== null && p.rank <= LOW).map((p) => p.pokemon)
  const [phys, spec] = [low('physical'), low('special')]
  const both = phys.filter((p) => spec.includes(p))
  const only = (ids: PokemonId[]) => ids.filter((p) => !both.includes(p))
  const say = (ids: PokemonId[], where: string) =>
    ids.length ? `${list(ids)} ${ids.length > 1 ? 'are' : 'is'} frail ${where}.` : ''
  const parts = [
    say(both, 'on both sides'),
    say(only(phys), 'against physical attacks'),
    say(only(spec), 'against special attacks'),
  ].filter(Boolean)
  return parts.join(' ') || 'No frail Pokémon on this team.'
}

/** The verdict naming who hits hard, after the side the team leans to. */
export function powerVerdict(lanes: Record<Side, Lane>, v: OffenseVerdict | null): string {
  if (!v) return 'No attacking moves yet.'
  const lean = {
    physical: 'Mostly physical.',
    special: 'Mostly special.',
    balanced: 'Physical and special in balance.',
  }
  const hard = [
    ...new Set(
      (['physical', 'special'] as const).flatMap((s) =>
        lanes[s].points.filter((p) => p.rank !== null && p.rank >= HIGH).map((p) => p.pokemon),
      ),
    ),
  ]
  return `${lean[v.lean]} ${hard.length ? `${list(hard)} ${hard.length > 1 ? 'hit' : 'hits'} hard.` : 'No hard hitters.'}`
}
