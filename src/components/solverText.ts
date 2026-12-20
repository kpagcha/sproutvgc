import { item, type ItemId } from '@/data/dex'
import { natureEffectOn, natureName } from '@/data/natures'
import { confirmDialog } from '@/composables/useConfirm'
import { refName } from '@/i18n/refName'
import type { Points } from '@/lib/team'
import { statValue, type NatureEffect } from '@/lib/stats'
import { STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { averaged, type Fighter } from '@/lib/damage'
import type { OpponentUnknowns } from '@/lib/damageReverse'

// The damage solver's sides in words, for its bands.

/** A part of a set that can be worked out, by name. */
export const partLabel = (p: keyof OpponentUnknowns) =>
  t(p === 'nature' ? 'builder.nature' : p === 'item' ? 'builder.item' : 'builder.points')

/** A stat's points in a spread, with what its nature does to it: drawn by `SpreadText`, the nature's effect a double
 * chevron after the points ("32⏶⏶ Atk"), up or down. */
export interface SpreadPart {
  n: number
  stat: number
  effect: NatureEffect
  /** The stat it gives, given the base stats. */
  total?: number
}
/** A spread's parts in the stats given, in their order (HP never marked); with the base stats (`base`), the stat each
 * gives too. */
export const spreadParts = (
  nature: string | null,
  points: readonly number[],
  stats: readonly number[],
  base?: readonly number[],
): SpreadPart[] =>
  stats.map((s) => {
    const n = points[s] ?? 0
    const effect: NatureEffect = s && nature ? natureEffectOn(nature, STATS[s]!) : 'neutral'
    return { n, stat: s, effect, ...(base && { total: statValue(base[s]!, n, effect, !s) }) }
  })
/** Its stat points as the bands show them, the stats with some alone; none, null. */
export function pointsParts(f: Fighter): SpreadPart[] | null {
  const m = f.member
  const parts = spreadParts(
    averaged(f).nature ? null : m.nature,
    m.points,
    m.points.flatMap((n, i) => (n ? [i] : [])),
  )
  return parts.length ? parts : null
}
/** The same in words, for a label read out: "2 HP / 32 Atk, nature raising it / 32 Spe"; averaged, said so. */
export function pointsLabel(f: Fighter): string {
  if (averaged(f).points) return t('calc.sets.averagedShort')
  const parts = pointsParts(f)
  return parts ? parts.map(partWords).join(' / ') : t('calc.bands.noPoints')
}
export const partWords = (p: SpreadPart) =>
  `${p.n} ${t(`stat.${STATS[p.stat]!}`)}${p.effect !== 'neutral' ? `, ${t(`calc.reverse.nature.${p.effect}`)}` : ''}`

/** A build to use, confirmed first: what it sets of whose Pokémon, its nature, points and item (where it sets one). */
export function confirmBuild(
  side: 'yours' | 'theirs',
  name: string,
  b: { nature: string | null; points: Points; item?: ItemId | null },
): Promise<boolean> {
  const stats = b.points.flatMap((n, i) => (n ? [i] : []))
  const points = stats.length
    ? stats.map((s) => `${b.points[s]} ${t(`stat.${STATS[s]!}`)}`).join(' / ')
    : t('calc.bands.noPoints')
  return confirmDialog({
    message: t(side === 'yours' ? 'calc.goal.useConfirm' : 'calc.reverse.useConfirm', { name }),
    details: [
      ...(b.nature ? [`${t('builder.nature')}: ${natureName(b.nature)}`] : []),
      `${t('builder.points')}: ${points}`,
      ...(b.item !== undefined
        ? [`${t('builder.item')}: ${b.item ? refName(item(b.item)) : t('builder.noItem')}`]
        : []),
    ],
    confirm: t('calc.reverse.useConfirmButton'),
  })
}
