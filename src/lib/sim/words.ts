// The battle simulator's events, rolls and conditions in words.

import { sideName } from '@/composables/useSideNames'
import { ABILITIES } from '@/data/abilities'
import { CONDITIONS, showdownId, type ConditionId } from '@/data/conditions'
import { ability, condition, item, move, pokemon, type PokemonId, type Ref } from '@/data/dex'
import { ITEMS } from '@/data/items'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import type { TypeId } from '@/data/types'
import { t, typeName, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { BattleView, Expected, Lasting, LogEvent, MonRef, MonView, Roll } from './types'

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
  if (/^perish\d$/.test(id)) return `${effectName('perishsong')} ${id.slice(6)}`
  if (id === 'nopp') return t('sim.why.pp')
  // Simple Beam's, which no Pokémon has of its own.
  if (id === 'simple') return t('sim.simple')
  if (id === 'stall') return t('sim.protectAgain')
  if (id === 'recharge') return t('sim.recharging')
  if (id === 'stealeat') return t('sim.eaten')
  // A forme change's cost: Mimikyu's Disguise broken.
  if (id.startsWith('pokemon') && id.slice(7) in POKEMON) return refName(pokemon(id.slice(7) as keyof typeof POKEMON))
  return id
}

/** A move's name: Showdown's ID for some is a condition's too (Rain Dance and its rain). */
export const moveName = (id: string) => (id in MOVES ? refName(move(id as keyof typeof MOVES)) : effectName(id))

/** A Pokémon of the battle by its name alone, a Mega by the one it Mega Evolved from: said to be one beside it. */
export function plainName(view: BattleView, ref: MonRef): string {
  const id = view.mons.find((m) => m.ref === ref)?.species as PokemonId | undefined
  if (!id || !(id in POKEMON)) return id ?? ''
  return refName(pokemon((POKEMON[id].mega && POKEMON[id].battleOnly) || id))
}
export const isMega = (species: string) => !!POKEMON[species as PokemonId]?.mega
/** The same, the opponent's said to be: where there's no color to tell it. */
export const monName = (view: BattleView, ref: MonRef) =>
  ref.startsWith('p2') ? t('sim.opposing', { name: plainName(view, ref) }) : plainName(view, ref)

/** A Pokémon's place in a line, for the page to draw it there (`partsOf`). */
export const mark = (ref: string) => `[[${ref}]]`
/** A line in parts: its text, and the Pokémon marked in it. */
export const partsOf = (text: string): (string | { mon: MonRef })[] =>
  text
    .split(/(\[\[p[12]:\d+\]\])/)
    .filter(Boolean)
    .map((x) => (x.startsWith('[[') ? { mon: x.slice(2, -2) as MonRef } : x))

/** HP in whole percents, never 0 for one still standing. */
export const hpPct = (hp: number, max: number) => Math.ceil((hp / max) * 100)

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
  faint: 'sim.log.faint',
  '-crit': 'sim.log.crit',
  '-supereffective': 'sim.log.super',
  '-resisted': 'sim.log.resisted',
  '-immune': 'sim.log.immune',
  '-notarget': 'sim.log.noTarget',
  '-mustrecharge': 'sim.log.recharge',
  '-status': 'sim.log.status',
  '-curestatus': 'sim.log.cured',
  '-transform': 'sim.log.transforms',
  '-item': 'sim.log.item',
  '-end': 'sim.log.ends',
  '-prepare': 'sim.log.prepares',
  '-hitcount': 'sim.log.hits',
}

/** A stat change without whose: "−1 Atk (Intimidate)". */
export const boostTail = (e: LogEvent) =>
  `${signed(e.n ?? 0)}\u00a0${statName(e.stat!)}${e.from ? ` (${effectName(e.from)})` : ''}`
const FIVE = ['atk', 'def', 'spa', 'spd', 'spe']
/** Stat changes, those as big said together: "+2 Atk, Spe", "+2 all stats". */
export function boostTexts(boosts: readonly { stat: string; n: number }[]): string[] {
  const by = new Map<number, string[]>()
  for (const { stat, n } of boosts) by.set(n, [...(by.get(n) ?? []), stat])
  return [...by].map(([n, stats]) => {
    const all = FIVE.every((x) => stats.includes(x))
    const rest = all ? stats.filter((x) => !FIVE.includes(x)) : stats
    return `${signed(n)}\u00a0${[...(all ? [t('sim.allStats')] : []), ...rest.map(statName)].join(', ')}`
  })
}
/** Each stat change on its own, in the game's order; all five as big, together. */
export function boostList(boosts: Readonly<Record<string, number>>): string[] {
  const all = boosts.atk && FIVE.every((x) => boosts[x] === boosts.atk)
  const one = (stat: string, n: number) => `${signed(n)}\u00a0${statName(stat)}`
  return [
    ...(all ? [`${signed(boosts.atk!)}\u00a0${t('sim.allStats')}`] : []),
    ...[...FIVE, 'accuracy', 'evasion']
      .filter((x) => boosts[x] && !(all && FIVE.includes(x)))
      .map((x) => one(x, boosts[x]!)),
  ]
}
/** Its stats a move changed: "Atk 152 → 121". */
export const statChanges = ({ stats = {} }: MonView): { text: string; up: boolean }[] =>
  Object.entries(stats).map(([id, { own, now }]) => ({
    text: t('sim.statChanged', { stat: statName(id), from: own, to: now }).replaceAll(' ', '\u00a0'),
    up: now > own,
  }))
/** What lasts, its turns as a number alone ("Tailwind 4"). */
export function lastingShort(x: Lasting): string {
  const name = effectName(x.id)
  if (x.hp) return t('sim.effect.hp', { name, n: x.hp })
  if (x.layers && x.layers > 1) return t('sim.layers', { name, n: x.layers })
  return x.turns ? t('sim.lasting.short', { name, n: x.turns }) : name
}
/** The same in full: "Encore (Fake Out), 2 turns left". */
export function lastingText(x: Lasting): string {
  const name = x.move ? `${effectName(x.id)} (${moveName(x.move)})` : effectName(x.id)
  if (!x.turns) return lastingShort(x)
  return x.turns === 1 ? t('sim.turnLeft', { name }) : t('sim.turnsLeft', { name, n: x.turns })
}
/** Its status, with how far it's gone: "Bad poison 3/16", "1 turn asleep". */
export function statusText({ status, statusCount: n }: MonView): string {
  if (!n) return effectName(status)
  if (status === 'tox') return t('sim.status.tox', { name: effectName(status), n })
  if (status === 'frz') return n === 1 ? t('sim.status.frozen.one') : t('sim.status.frozen', { n })
  return n === 1 ? t('sim.status.asleep.one') : t('sim.status.asleep', { n })
}
/** Why a move does nothing to one: "No effect (Levitate)", "Magic Bounce sends it back". */
export function noneText({
  by,
  back,
  taken,
  missed,
  already,
}: Pick<Expected, 'by' | 'back' | 'taken' | 'missed' | 'already'>): string {
  if (missed) return t('sim.roll.misses')
  if (already === true) return t('sim.already')
  if (already === 'sameAbility') return t('sim.already.sameAbility')
  if (already)
    return 'type' in already
      ? t('sim.already.type', { type: typeName(already.type) })
      : t('sim.already.ability', { ability: effectName(already.ability) })
  if (!by) return t('sim.noEffect')
  return t(back ? 'sim.sentBack' : taken ? 'sim.taken' : 'sim.noEffect.by', { what: effectName(by) })
}
/** How a hit landed, after its damage: "super effective". */
export const hitNote = (e: LogEvent) =>
  t(e.type === '-crit' ? 'sim.note.crit' : e.type === '-resisted' ? 'sim.note.resisted' : 'sim.note.super')

/** What an event says, its Pokémon marked, or nothing when another beside it says it. */
export function eventText(e: LogEvent, view: BattleView): string {
  const who = e.who ? mark(e.who) : ''
  const what = !e.id ? '' : e.type === 'move' ? moveName(e.id) : effectName(e.id)
  const from = e.from ? ` (${effectName(e.from)})` : ''
  const pp = e.move && e.n ? ` −${e.n} PP` : ''
  switch (e.type) {
    case 'switch':
    case 'drag':
      return t((e.n ?? 1) > 1 ? 'sim.log.switchAll' : 'sim.log.switch', { who })
    case 'move':
      return e.target && e.target !== e.who
        ? t('sim.log.moveAt', { who, what, target: mark(e.target) })
        : t('sim.log.move', { who, what })
    case '-mega':
      return t('sim.log.mega', { who: who })
    case 'cant':
      return t('sim.log.cant', { who, what })
    case '-miss':
      return e.target ? t('sim.log.miss', { who: mark(e.target) }) : t('sim.log.missed', { who })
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
      return `${who} ${boostTail(e)}`
    case '-swapboost':
      return t('sim.log.swapsStats', { who, target: mark(e.target!) }) + from
    case '-copyboost':
      return t('sim.log.copiesStats', { who, target: mark(e.target!) }) + from
    case '-invertboost':
      return t('sim.log.invertsStats', { who }) + from
    case '-clearboost':
      return t('sim.log.clearsStats', { who }) + from
    case '-clearnegativeboost':
      return t('sim.log.clearsDrops', { who }) + from
    case '-weather':
      return e.id === 'none' ? t('sim.log.weatherEnds') : what + from
    case '-fieldstart':
      return what + from
    case '-fieldend':
      return t('sim.log.over', { what })
    case '-sidestart':
    case '-sideend': {
      const side = sideName(e.side === 'p1' ? 'p1' : 'p2')
      return `${side}: ${e.type === '-sidestart' ? what : t('sim.log.over', { what })}`
    }
    case '-fail':
      if (e.own) return t('sim.log.fails') + from
      return t(e.id === 'unboost' ? 'sim.log.notLowered' : 'sim.log.fail', { who }) + from
    case '-ability':
      return e.now ? t('sim.log.abilityNow', { who, what }) + from : `${who} ${what}`
    case '-enditem':
      if (e.how) return t(e.how === 'eat' ? 'sim.log.eats' : 'sim.log.weakens', { who, what })
      return e.from && e.from !== 'gem'
        ? t('sim.log.loses', { who, what }) + from
        : t('sim.log.itemUsed', { who, what })
    case '-activate':
      if (e.id === 'substitute') return `${who} ${t('sim.taken', { what })}`
      if (e.id === 'struggle') return t('sim.log.noMoves', { who })
      break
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
    if (e.types && !types) return t('sim.log.typeless', { who }) + from
    if (!types) return t('sim.log.typeChanges', { who }) + from
    return t(e.id === 'typeadd' ? 'sim.log.typeAdded' : 'sim.log.typeIs', { who, types }) + from
  }
  const key = SAID[e.type]
  if (key)
    return t(key, { who, what, n: e.n ?? 0, target: e.target ? mark(e.target) : '' }) + (e.type === '-end' ? '' : from)
  if (!who || !what) return ''
  if (pp) return `${who} ${moveName(e.move!)}${pp} (${what})`
  const about = [e.move && moveName(e.move), e.from && e.from !== e.id && effectName(e.from)].filter(Boolean)
  return `${who} ${what}${about.length ? ` (${about.join(', ')})` : ''}`
}

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`

/** What a roll decides: "Rock Slide on Opposing Garchomp"; a tie's Pokémon marked if so asked (`mark`), for a line. */
export function rollName(r: Roll, view: BattleView, marked = false): string {
  if (r.kind === 'tie' || r.kind === 'comesIn') {
    const names = r.options
      .map((o) => (marked ? mark(o.value) : monName(view, o.value as MonRef)))
      .join(marked ? ' ' : ', ')
    return t(r.kind === 'tie' ? 'sim.roll.tie' : 'sim.roll.comesIn', { names })
  }
  if (r.kind === 'gender') return t('sim.roll.gender', { who: monName(view, r.source!) })
  const what = r.effect ? effectName(r.effect) : r.move ? moveName(r.move) : ''
  const source = r.source ? monName(view, r.source) : ''
  if (!r.target || r.target === r.source) return `${source}: ${what}`
  return t('sim.roll.on', { source, what, target: monName(view, r.target) })
}

/** Which of a move's hits a roll is of: a key made again in the turn ends in how many came before it. */
export const hitOf = (r: Roll) => 1 + Number(/#(\d+)$/.exec(r.key)?.[1] ?? 0)

/** Effect Spore's: which status it gives, if any. */
const sporesOf = (r: Roll) => r.kind === 'pick' && r.effect === 'effectspore'

/** Whether a roll changed nothing to be seen: an effect that didn't trigger, how long one lasts. */
export const isQuiet = (r: Roll) =>
  r.own &&
  r.kind !== 'comesIn' &&
  r.kind !== 'gender' &&
  !(r.kind === 'effect' && r.value === 'yes') &&
  !(sporesOf(r) && r.value !== 'none')
/** The rolls of a step nothing came of, as one line: "Other rolls: Paralysis, Quick Claw". */
export const quietText = (rolls: readonly Roll[]) =>
  t('sim.otherRolls', {
    names: [...new Set(rolls.map((r) => (r.effect ? effectName(r.effect) : moveName(r.move ?? ''))))].join(', '),
  })

const KINDS: Partial<Record<Roll['kind'], [yes: MessageKey, no: MessageKey]>> = {
  hit: ['sim.roll.hits', 'sim.roll.misses'],
  crit: ['sim.roll.crit', 'sim.roll.noCrit'],
  secondary: ['sim.roll.effect', 'sim.roll.noEffect'],
  effect: ['sim.roll.happens', 'sim.roll.doesNot'],
}
/** An outcome of a roll in words, its chance with it. */
export function outcomeName(r: Roll, o: Roll['options'][number], view: BattleView): string {
  const said = outcomeText(r, o, view)
  return CHANCED.has(r.kind) || sporesOf(r) || turnsOf(r, o.value, view) !== null ? `${said} ${pct(o.p)}` : said
}
/** Those whose outcomes say their chance. */
const CHANCED = new Set<Roll['kind']>(['hit', 'crit', 'secondary', 'effect', 'hits'])
/** How many turns an outcome has an effect last, where that's what the roll decides: those it's felt on. Showdown's own count
 * takes in the one it ends on. */
function turnsOf(r: Roll, value: string, view: BattleView): number | null {
  if (r.kind !== 'pick' || r.options.length === 16 || !/^\d+$/.test(value)) return null
  const n = Number(value)
  if (r.effect === 'lockedmove') return n
  // Early Bird sleeps two turns in one.
  const early = r.effect === 'slp' && view.mons.find((m) => m.ref === r.source)?.ability === 'earlybird'
  return early ? Math.ceil(n / 2) - 1 : n - 1
}
/** An outcome in words alone. */
export function outcomeText(r: Roll, o: Roll['options'][number], view: BattleView): string {
  if (r.kind === 'secondary' && r.adds && (r.adds.id || r.adds.boosts)) {
    const boosts = Object.entries(r.adds.boosts ?? {}).map(([stat, n]) => `${signed(n)} ${statName(stat)}`)
    const what = r.adds.id ? effectName(r.adds.id) : boosts.join(', ')
    return o.value === 'yes' ? what : t('sim.roll.not', { what })
  }
  const kind = KINDS[r.kind]
  if (kind) return t(kind[o.value === 'yes' ? 0 : 1])
  // The most damage is all of it, each roll under it 1% less. A confused Pokémon's on itself has 16 too.
  if (r.kind === 'damage' || (r.kind === 'pick' && r.options.length === 16))
    return t('sim.roll.damage', { pct: 100 - Number(o.value) })
  if (o.value === 'none') return t('sim.roll.doesNot')
  if (r.kind === 'gender') return t(o.value === 'M' ? 'sim.roll.male' : 'sim.roll.female')
  if (r.kind === 'hits') return t('sim.roll.times', { n: o.value })
  if (r.kind === 'tie' || r.kind === 'comesIn') return t('sim.roll.first', { name: monName(view, o.value as MonRef) })
  const turns = turnsOf(r, o.value, view)
  if (turns !== null)
    return turns ? t(turns === 1 ? 'sim.roll.turn' : 'sim.roll.turns', { n: turns }) : t('sim.roll.wakes')
  if (/^p[12]:\d$/.test(o.value)) return monName(view, o.value as MonRef)
  if (o.value in STAT_KEYS) return statName(o.value)
  return effectName(o.value)
}
