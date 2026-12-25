import { ability, item, move, pokemon, type MoveId, type Ref } from '@/data/dex'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { BOOSTED, hpShown, type Battlefield, type Fighter, type HitOptions } from '@/lib/damage'
import { conditionName, fieldOf, sideOf, SPIKES, terrainOf, weatherOf } from '@/components/calcConditions'

// What changed between two setups of the damage calculator, in short, each named with whose it is ("Kangaskhan's Mega",
// "Rain off"): what a move's marks (`useBefore`) compare it across.

export interface Setup {
  fighter: Fighter
  other: Fighter
  field: Battlefield
}

/** The most changes named; past them, how many more. */
const NAMED = 3

const off = (what: string) => t('calc.change.off', { what })
/** One thing in place of another, or taken off. */
const swapped = (was: Ref | null, is: Ref | null) => (is ? refName(is) : was ? off(refName(was)) : '')
/** What's in a list now and wasn't, then what was and isn't. */
const toggled = <T>(was: readonly T[], is: readonly T[], name: (x: T) => string) => [
  ...is.filter((x) => !was.includes(x)).map(name),
  ...was.filter((x) => !is.includes(x)).map((x) => off(name(x))),
]

function fighterChanges(was: Fighter, is: Fighter): string[] {
  const a = was.member
  const b = is.member
  const list: string[] = []
  if (a.item !== b.item) list.push(swapped(a.item && item(a.item), b.item && item(b.item)))
  // A Mega Stone given or taken says it already.
  else if (was.mega !== is.mega) list.push(is.mega ? t('builder.mega') : off(t('builder.mega')))
  if (a.ability !== b.ability) list.push(swapped(a.ability && ability(a.ability), b.ability && ability(b.ability)))
  if (was.sets !== is.sets || was.own !== is.own)
    list.push(is.sets ? t('calc.change.average') : off(t('calc.change.average')))
  if (a.nature !== b.nature && b.nature) list.push(natureName(b.nature))
  if (a.points.join() !== b.points.join()) list.push(t('calc.change.points'))
  if (was.hp !== is.hp) list.push(t('calc.band.hp', { pct: hpShown(is.hp) }))
  if (was.status !== is.status)
    list.push(is.status ? t(`status.${is.status}`) : was.status ? off(t(`status.${was.status}`)) : '')
  BOOSTED.forEach((s, i) => {
    const n = is.boosts[i]!
    if (n !== was.boosts[i]) list.push(`${t(`stat.${s}`)} ${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`)
  })
  if (was.abilityOn !== is.abilityOn && b.ability) {
    const name = refName(ability(b.ability))
    list.push(is.abilityOn ? name : off(name))
  }
  if (was.fainted !== is.fainted) list.push(t('calc.change.fainted'))
  if (was.attacked !== is.attacked) list.push(t('calc.change.attacked'))
  list.push(...toggled(was.side, is.side, (e) => conditionName(sideOf(e)!)))
  if (was.spikes !== is.spikes)
    list.push(is.spikes ? `${conditionName(SPIKES)} ×${is.spikes}` : off(conditionName(SPIKES)))
  return list.filter(Boolean)
}

/** Its moves' own options (a critical hit, one target alone…), each the move's, and whose where that's said (`whose`). */
function moveChanges(was: Fighter, is: Fighter, whose: string): string[] {
  const KEYS = ['crit', 'single', 'doubled', 'hits', 'stockpile', 'answers'] as const satisfies (keyof HitOptions)[]
  return is.member.moves.flatMap((mv: MoveId | null) => {
    if (!mv) return []
    const a = was.hitOpts?.[mv]
    const b = is.hitOpts?.[mv]
    return KEYS.filter((k) => (a?.[k] || undefined) !== (b?.[k] || undefined)).map((k) => {
      const what = t(`calc.change.${k}`)
      const mine = refName(move(mv))
      const name = whose ? t('calc.change.of', { name: whose, what: mine }) : mine
      return t('calc.change.of', { name, what: b?.[k] ? what : off(what) })
    })
  })
}

function fieldChanges(was: Battlefield, is: Battlefield): string[] {
  const list: string[] = []
  if (was.weather !== is.weather)
    list.push(is.weather ? conditionName(weatherOf(is.weather)!) : off(conditionName(weatherOf(was.weather)!)))
  if (was.terrain !== is.terrain)
    list.push(is.terrain ? conditionName(terrainOf(is.terrain)!) : off(conditionName(terrainOf(was.terrain)!)))
  return [...list, ...toggled(was.effects, is.effects, (e) => conditionName(fieldOf(e)!))]
}

/** What changed from one setup to the other, on a line; empty when nothing did. `theirs`: the fighter's the opponent's.
 * The same Pokémon on both sides, each change is named by whose it is instead. */
export function changesText(was: Setup, is: Setup, theirs: boolean): string {
  const same = is.fighter.member.pokemon === is.other.member.pokemon
  const of = (a: Fighter, b: Fighter, opponent: boolean) => {
    const whose = same ? t(opponent ? 'calc.theirs' : 'calc.yours') : ''
    const name = whose || (b.member.pokemon ? refName(pokemon(b.member.pokemon)) : '')
    return [...fighterChanges(a, b).map((what) => t('calc.change.of', { name, what })), ...moveChanges(a, b, whose)]
  }
  const all = [
    ...of(was.fighter, is.fighter, theirs),
    ...of(was.other, is.other, !theirs),
    ...fieldChanges(was.field, is.field),
  ]
  const more = all.length - NAMED
  return [...all.slice(0, NAMED), ...(more > 0 ? [t('calc.change.more', { n: more })] : [])].join(', ')
}
