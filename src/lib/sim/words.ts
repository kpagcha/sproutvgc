// The battle simulator's events, rolls and conditions in words.

import { ABILITIES } from '@/data/abilities'
import { CONDITIONS, showdownId, type ConditionId } from '@/data/conditions'
import { ability, condition, item, move, pokemon, type Ref } from '@/data/dex'
import { ITEMS } from '@/data/items'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import type { TypeId } from '@/data/types'
import { t, typeName, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { BattleView, LogEvent, MonRef, Roll } from './types'

const BY_SHOWDOWN = new Map((Object.keys(CONDITIONS) as ConditionId[]).map((id) => [showdownId(id), id]))

/** An effect's name, by Showdown's ID: a condition, a move, an ability or an item. */
export function effectName(id: string): string {
  const c = BY_SHOWDOWN.get(id)
  const ref: Ref | null = c
    ? condition(c)
    : id in MOVES
      ? move(id as keyof typeof MOVES)
      : id in ABILITIES
        ? ability(id as keyof typeof ABILITIES)
        : id in ITEMS
          ? item(id as keyof typeof ITEMS)
          : null
  if (ref) return refName(ref)
  if (id === 'recoil' || id === 'drain') return t(`calc.log.${id}`)
  if (/^stockpile\d$/.test(id)) return effectName('stockpile')
  if (id === 'stall') return t('sim.protectAgain')
  if (id === 'recharge') return t('sim.recharging')
  if (id === 'stealeat') return t('sim.eaten')
  // A forme change's cost: Mimikyu's Disguise broken.
  if (id.startsWith('pokemon') && id.slice(7) in POKEMON) return refName(pokemon(id.slice(7) as keyof typeof POKEMON))
  return id
}

/** A Pokémon of the battle by its name alone, as it stands in `view`. */
export function plainName(view: BattleView, ref: MonRef): string {
  const species = view.mons.find((m) => m.ref === ref)?.species
  return species && species in POKEMON ? refName(pokemon(species as keyof typeof POKEMON)) : (species ?? '')
}
const sided = (ref: MonRef, name: string) => (ref.startsWith('p2') ? t('sim.opposing', { name }) : name)
/** The same, the opponent's said to be. */
export const monName = (view: BattleView, ref: MonRef) => sided(ref, plainName(view, ref))
/** Named as what it Mega Evolved from. */
function beforeMega(view: BattleView, ref: MonRef): string {
  const species = view.mons.find((m) => m.ref === ref)?.species as keyof typeof POKEMON
  const base = POKEMON[species]?.battleOnly
  return base ? sided(ref, refName(pokemon(base))) : monName(view, ref)
}

const STAT_KEYS: Record<string, MessageKey> = {
  atk: 'stat.atk',
  def: 'stat.def',
  spa: 'stat.spa',
  spd: 'stat.spd',
  spe: 'stat.spe',
  accuracy: 'sim.accuracy',
  evasion: 'sim.evasion',
}
export const statName = (id: string) => (STAT_KEYS[id] ? t(STAT_KEYS[id]) : id)
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`

/** Lines said by a message of their own, given who it's about and what. The rest are "who: what". */
const SAID: Record<string, MessageKey> = {
  switch: 'sim.log.switch',
  drag: 'sim.log.switch',
  faint: 'sim.log.faint',
  '-crit': 'sim.log.crit',
  '-supereffective': 'sim.log.super',
  '-resisted': 'sim.log.resisted',
  '-immune': 'sim.log.immune',
  '-fail': 'sim.log.fail',
  '-notarget': 'sim.log.noTarget',
  '-mustrecharge': 'sim.log.recharge',
  '-status': 'sim.log.status',
  '-curestatus': 'sim.log.cured',
  '-enditem': 'sim.log.itemGone',
  '-item': 'sim.log.item',
  '-end': 'sim.log.ends',
  '-prepare': 'sim.log.prepares',
  '-hitcount': 'sim.log.hits',
}

/** What an event says, or nothing when another beside it says it. */
export function eventText(e: LogEvent, view: BattleView): string {
  const who = e.who ? monName(view, e.who) : ''
  const what = e.id ? effectName(e.id) : ''
  const from = e.from ? ` (${effectName(e.from)})` : ''
  switch (e.type) {
    case 'move':
      return e.target && e.target !== e.who
        ? t('sim.log.moveAt', { who, what, target: monName(view, e.target) })
        : t('sim.log.move', { who, what })
    case '-mega':
      return t('sim.log.mega', { who: beforeMega(view, e.who!) })
    case 'cant':
      return t('sim.log.cant', { who, what })
    case '-miss':
      return e.target ? t('sim.log.miss', { who: monName(view, e.target) }) : t('sim.log.missed', { who })
    case '-damage':
    case '-heal':
    case '-sethp': {
      const max = e.maxhp ?? view.mons.find((m) => m.ref === e.who)!.maxhp
      const change = Math.round((((e.hp ?? 0) - (e.before ?? 0)) / max) * 100)
      return t('sim.log.hp', { who, change: signed(change), hp: e.hp ?? 0, max }) + from
    }
    case '-boost':
    case '-unboost':
    case '-setboost':
      if (!e.n && e.type !== '-setboost') return t('sim.log.noChange', { who, stat: statName(e.stat!) }) + from
      return `${who}: ${signed(e.n ?? 0)} ${statName(e.stat!)}${from}`
    case '-swapboost':
      return t('sim.log.swapsStats', { who, target: monName(view, e.target!) }) + from
    case '-copyboost':
      return t('sim.log.copiesStats', { who, target: monName(view, e.target!) }) + from
    case '-invertboost':
      return t('sim.log.invertsStats', { who }) + from
    case '-clearboost':
      return t('sim.log.clearsStats', { who }) + from
    case '-clearnegativeboost':
      return t('sim.log.clearsDrops', { who }) + from
    case '-weather':
      return e.id === 'none' ? t('sim.log.weatherEnds') : what
    case '-fieldstart':
      return what
    case '-fieldend':
      return t('sim.log.over', { what })
    case '-sidestart':
    case '-sideend': {
      const side = t(e.side === 'p1' ? 'sim.yourSide' : 'sim.theirSide')
      return `${side}: ${e.type === '-sidestart' ? what : t('sim.log.over', { what })}`
    }
    case '-clearallboost':
      return t('sim.log.clearAll')
    case '-formechange':
      return t('sim.log.forme', { who })
    // Said by the Mega Evolution's own line; the turn's end; the winner, shown over the battle.
    case 'detailschange':
    case 'upkeep':
    case 'win':
    case 'tie':
      return ''
  }
  if (e.id === 'typechange' || e.id === 'typeadd') {
    const types = (e.types ?? []).map((x) => typeName(x as TypeId)).join(', ')
    if (!types) return t('sim.log.typeChanges', { who }) + from
    return t(e.id === 'typeadd' ? 'sim.log.typeAdded' : 'sim.log.typeIs', { who, types }) + from
  }
  const key = SAID[e.type]
  if (key) return t(key, { who, what, n: e.n ?? 0 }) + (e.type === '-enditem' || e.type === '-end' ? '' : from)
  return who && what ? `${who}: ${what}` : ''
}

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`

/** What a roll decides: "Rock Slide on Opposing Garchomp". */
export function rollName(r: Roll, view: BattleView): string {
  if (r.kind === 'tie') return t('sim.roll.tie')
  if (r.kind === 'comesIn') return t('sim.roll.comesIn')
  if (r.kind === 'gender') return t('sim.roll.gender', { who: monName(view, r.source!) })
  const what = r.effect ? effectName(r.effect) : r.move ? effectName(r.move) : ''
  const source = r.source ? monName(view, r.source) : ''
  if (!r.target || r.target === r.source) return `${source}: ${what}`
  return t('sim.roll.on', { source, what, target: monName(view, r.target) })
}

/** Whether a roll changed nothing to be seen: an effect that didn't trigger, how long one lasts. */
export const isQuiet = (r: Roll) =>
  r.own && r.kind !== 'comesIn' && r.kind !== 'gender' && !(r.kind === 'effect' && r.value === 'yes')
/** The rolls of a step nothing came of, as one line: "Other rolls: Paralysis, Quick Claw". */
export const quietText = (rolls: readonly Roll[]) =>
  t('sim.otherRolls', { names: [...new Set(rolls.map((r) => effectName(r.effect ?? r.move ?? '')))].join(', ') })

const KINDS: Partial<Record<Roll['kind'], [yes: MessageKey, no: MessageKey]>> = {
  hit: ['sim.roll.hits', 'sim.roll.misses'],
  crit: ['sim.roll.crit', 'sim.roll.noCrit'],
  secondary: ['sim.roll.effect', 'sim.roll.noEffect'],
  effect: ['sim.roll.happens', 'sim.roll.doesNot'],
}
/** An outcome of a roll in words, its chance with it. */
export function outcomeName(r: Roll, o: Roll['options'][number], view: BattleView): string {
  if (r.kind === 'secondary' && r.adds && (r.adds.id || r.adds.boosts)) {
    const boosts = Object.entries(r.adds.boosts ?? {}).map(([stat, n]) => `${signed(n)} ${statName(stat)}`)
    const what = r.adds.id ? effectName(r.adds.id) : boosts.join(', ')
    return `${o.value === 'yes' ? what : t('sim.roll.not', { what })} ${pct(o.p)}`
  }
  const kind = KINDS[r.kind]
  if (kind) return `${t(kind[o.value === 'yes' ? 0 : 1])} ${pct(o.p)}`
  // The most damage is all of it, each roll under it 1% less.
  if (r.kind === 'damage') return t('sim.roll.damage', { pct: 100 - Number(o.value) })
  if (r.kind === 'gender') return t(o.value === 'M' ? 'sim.roll.male' : 'sim.roll.female')
  if (r.kind === 'hits') return `${t('sim.roll.times', { n: o.value })} ${pct(o.p)}`
  if (/^p[12]:\d$/.test(o.value)) return monName(view, o.value as MonRef)
  if (o.value in STAT_KEYS) return statName(o.value)
  return /^\d+$/.test(o.value) ? o.value : effectName(o.value)
}
