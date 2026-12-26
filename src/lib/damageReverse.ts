// The damage calculator read backwards: what was seen each move do, and what the opponent's set could then be. Yours is
// known; of the opponent, what's worked out (`work`: its stat points, nature and item, each given or not). Your hits
// on it narrow its bulk (its HP and the defense each move hits), its hits on yours its power (the stat each move uses).
// Every build it could have is checked against every hit seen: a hit fits a build on the share of its damage rolls that
// give what was seen (the opponent's HP as the game shows it, a whole percent, or yours' exactly in HP, or a knockout or
// not). Each stat's points where some build fits, within the 66 points a set has; and, weighed by how often players run
// them (the meta's spreads and items, taken as independent, as the threats take them), how likely what was seen was,
// and how each common build goes with it. The damage is always the calc's (`hit`), never worked out by hand.
//
// What the hits hang on of the opponent are a few stats, so each is worked out once per value they can have (at every
// nature and point, their values repeat), not per build; and the items that can't change a move's damage (`inert`,
// `takenInert`) count as one.
//
// In doubles there are two more on the field, each known as yours is (`partners`): your partner and the opponent's. A
// hit or order seen with one (`with`) is against it rather than yours: its hits on the opponent narrow its bulk too, the
// opponent's on it its power, and which of the two moved first its Speed. The opponent alone is worked out.

import type { ItemId, MoveId } from '@/data/dex'
import type { PokemonMeta, Spread } from '@/data/meta'
import { ITEMS } from '@/data/items'
import { MOVES } from '@/data/moves'
import { NATURE_IDS, natureEffectOn } from '@/data/natures'
import { itemBound, POKEMON, STATS } from '@/data/pokemon'
import { barsOf, statAxis, type StatAxis } from '@/lib/statAxis'
import { MAX_POINTS, statValue, TOTAL_POINTS, type NatureEffect } from '@/lib/stats'
import { stoneMega, type Points } from '@/lib/team'
import {
  abilityOf,
  battlerOf,
  hit,
  holdsOn as heldBy,
  hpShown,
  statsOf,
  leadOf,
  speedOf,
  type Battlefield,
  type Fighter,
  type Hit,
  type HitOptions,
} from '@/lib/damage'
import { attackCost } from '@/lib/duel'
import { inert, ORDER_MOVES, statsUsed } from '@/lib/threats'

/** What a move was seen to do: the opponent's HP lost, in whole percent as the game shows it (`pct`), yours' in HP
 * (`hp`), or that it knocked out (`ko`), didn't (`lived`), or did on the second hit (`two`). A number `bound` is a goal
 * rather than what was seen: that or better for yours, the opponent losing at least it, yours at most it. */
export type Saw = { kind: 'pct' | 'hp'; n: number; bound?: boolean } | { kind: 'ko' | 'lived' | 'two' }
export type SawKind = Saw['kind']

/** An attacker's HP after the hits it took: from its card's, or from one set on a hit (`from`), what they took off it
 * (`lost`), in the terms it's hit in (`HitSeen`'s `before`): so each of its builds has its own HP left. */
export interface OwnHp {
  from?: number
  lost: number
  /** The attacks of its own a Life Orb would have cost it a tenth of its HP each, for a build holding one. */
  orbs?: number
}

/** One hit seen: whose move (`a` yours, hitting the opponent; `b` the opponent's, hitting yours), what it did, and the
 * move's options as its row has them (a critical hit, its hits…). */
export interface HitSeen {
  by: 'a' | 'b'
  move: MoveId
  saw: Saw
  opts?: HitOptions
  /** The defender's HP before it: the opponent's in percent (as the game shows it), yours' in HP; as its card has it
   * (`Fighter`'s `hp`) unless said. */
  before?: number
  /** The attacker's HP as it hits, where hits above took some of it (`withOwnHp`). */
  own?: OwnHp
  /** What the defender's own attacks took off it (or gave it, less than 0) before this hit: since the hit above, for one
   * after it, else since its card's HP (`withOwnHp`). */
  worn?: OwnHp
  /** From what the hit above on the same Pokémon left (`chainsOf`), in place of `before`. */
  after?: true
  /** Another on the field in yours' place (`Partner`): your partner, or the opponent's own partner (its hits on the
   * opponent, `a`, and the opponent's on it, `b`, its HP in percent as the opponent's is). */
  with?: Partner
}
/** The two more on the field in doubles: your partner (`c`) and the opponent's (`d`), each known, as yours is. */
export type Partner = 'c' | 'd'
/** Whether a hit's defender is shown in percent (the opponent's side: the opponent, or its partner), not in HP. */
export const inPercent = (h: { by: 'a' | 'b'; with?: Partner }) => h.by === 'a' || h.with === 'd'
/** Which of the two was seen moving first, with moves of the same priority: its Speed against yours, as the calc has
 * them (stages, item, ability, Tailwind, paralysis; Trick Room turning it over), a tie fitting half the time. */
export interface SpeedSeen {
  by: 'speed'
  /** `a` the other (yours, or the partner `with`), `b` the opponent. */
  first: 'a' | 'b'
  with?: Partner
}
export type Observation = HitSeen | SpeedSeen

export const POINT_VALUES = [...Array(MAX_POINTS + 1).keys()]
/** A nature changing no stat, for one given as none. */
export const NEUTRAL = 'serious'

/** What the defender has that the calc's rolls don't show: Focus Sash or Sturdy holding it at 1 HP from full (`saved`). */
export interface Defended {
  maxHp: number
  hp: number
  saved: boolean
}

/** Whether a hit from full HP leaves a defender at 1: Focus Sash or Sturdy, a move hitting once. */
function holdsOn(h: Hit, def: Fighter, att: Fighter, field: Battlefield) {
  return !!heldBy(def, att, field) && h.hits <= 1
}
const healsBy = (def: Fighter, field: Battlefield) =>
  def.member.item === 'sitrusberry' && !field.effects.includes('magicRoom')
/** What's left once a Sitrus Berry heals it a quarter. */
const healed = (left: number, maxHp: number) => Math.min(maxHp, left + Math.floor(maxHp / 4))

/** What a defender keeps of a hit: Focus Sash or Sturdy at full HP (`koChances`' rule, the threats'). */
export function defendedOf(h: Hit, def: Fighter, att: Fighter, field: Battlefield): Defended {
  return {
    maxHp: h.maxHp,
    hp: h.hp,
    saved: h.hp === h.maxHp && holdsOn(h, def, att, field),
  }
}

/** Whether what's left after a hit, in percent, is what was shown (`target`, what the screen had before less what was
 * lost): the HP bar a whole percent, before and after, however the game rounds it, so within a point; none left, a
 * knockout. Bound, the opponent losing at least it: under a point over it, a knockout always. */
function atShown(left: number, maxHp: number, target: number, bound?: boolean) {
  const pct = (left / maxHp) * 100
  if (bound) return left <= 0 || pct < target + 1
  return left <= 0 ? target <= 0 : target > 0 && Math.abs(pct - target) < 1
}

/** The share of the rolls of a hit on its own that give what was seen, from the defender's HP as it was. */
export function fitOf(rolls: readonly number[], saw: Saw, d: Defended): number {
  if (!rolls.length) return 0
  const knocks = (r: number) => r >= d.hp && !d.saved
  const dealt = (r: number) => (r >= d.hp ? (d.saved ? d.hp - 1 : d.hp) : r)
  let n = 0
  switch (saw.kind) {
    case 'ko':
      for (const r of rolls) if (knocks(r)) n++
      return n / rolls.length
    case 'lived':
      for (const r of rolls) if (!knocks(r)) n++
      return n / rolls.length
    case 'hp':
      // Bound, yours losing at most it.
      for (const r of rolls) if (saw.bound ? dealt(r) <= saw.n : dealt(r) === saw.n) n++
      return n / rolls.length
    case 'pct': {
      const target = hpShown((d.hp / d.maxHp) * 100) - saw.n
      for (const r of rolls) if (atShown(d.hp - dealt(r), d.maxHp, target, saw.bound)) n++
      return n / rolls.length
    }
    // Two of it in a row, a chain's to work out (`chainFit`).
    case 'two':
      return 0
  }
}

// What of the opponent a hit hangs on, by their place in `STATS`.
/** Special moves hitting Defense. */
const ON_DEFENSE = new Set(['psyshock', 'psystrike', 'secretsword'])
/** Moves weighing both of the target's defenses. */
const ON_BOTH = new Set(['shellsidearm', 'photongeyser'])
/** Moves whose power is the target's Speed's. */
const ON_TARGET_SPEED = new Set(['gyroball', 'electroball'])
/** Moves whose damage hangs on the target's HP. */
const ON_TARGET_HP = new Set([
  'superfang',
  'ruination',
  'naturesmadness',
  'crushgrip',
  'wringout',
  'hardpress',
  'endeavor',
])
/** Moves whose power hangs on the user's HP. */
const ON_USER_HP = new Set(['eruption', 'waterspout', 'dragonenergy', 'flail', 'reversal'])

// Hits in a row on the same Pokémon, each from what the one before left (`after`).

/** Whether a move can follow another hit: one whose damage hangs on the HP left can't, the calc asked once for all of
 * what the hit before may leave. */
const follows = (move: MoveId | null) => !move || !(ON_TARGET_HP.has(move) || move === 'brine')
/** The abilities stronger at a third of their HP or less, and the type they strengthen. */
const PINCH: Partial<Record<string, string>> = { overgrow: 'grass', blaze: 'fire', torrent: 'water', swarm: 'bug' }
/** Whether a move's damage hangs on its user's HP: its own power, or its ability's. */
export const onOwnHp = (move: MoveId, att: Fighter) =>
  ON_USER_HP.has(move) || PINCH[abilityOf(att) ?? ''] === MOVES[move]?.type
/** What a hit in a chain needs, a draft's too, its move or result maybe not yet in. */
interface Link {
  by: 'a' | 'b'
  move: MoveId | null
  saw: Saw | null
  after?: true
  with?: Partner
}
/** One on the field: yours (`a`), the opponent (`b`), or a partner. */
type Slot = 'a' | 'b' | Partner
/** Who a hit is on: the opponent, whoever hit it, or the one the opponent hit. */
const targetOf = (h: Link): Slot => (h.by === 'a' ? 'b' : (h.with ?? 'a'))
/** The hit before one on the same Pokémon, its place in the list; -1 for none. */
function hitAbove(hits: readonly Link[], i: number) {
  for (let j = i - 1; j >= 0; j--) if (targetOf(hits[j]!) === targetOf(hits[i]!)) return j
  return -1
}
/** Whether a hit can be after the one above on the same Pokémon: there's one, which didn't knock it out. */
export function canFollow(hits: readonly Link[], i: number): boolean {
  const above = hits[hitAbove(hits, i)]
  return !!above && above.saw?.kind !== 'ko' && above.saw?.kind !== 'two' && follows(hits[i]!.move)
}
/** Whether a hit is the first on its Pokémon, which starts from its card's HP: the two are one. */
export const firstOn = (hits: readonly Link[], i: number) => hitAbove(hits, i) < 0
/** The hits, those after one they can't follow any more on their own, and the first on each Pokémon from its card's HP. */
export const relinked = <T extends Link & { before?: number }>(hits: readonly T[]): T[] =>
  hits.map((h, i) =>
    h.before !== undefined && firstOn(hits, i)
      ? { ...h, after: undefined, before: undefined }
      : h.after && !canFollow(hits, i)
        ? { ...h, after: undefined }
        : h,
  )
/** The hits but those left out, what came after one of them on its own. */
export function withoutHits<T extends Link & { before?: number }>(
  hits: readonly T[],
  out: (h: T, i: number) => boolean,
): T[] {
  const cut = hits.map((h, i) => {
    const above = h.after ? hitAbove(hits, i) : -1
    return above >= 0 && out(hits[above]!, above) ? { ...h, after: undefined } : h
  })
  return relinked(cut.filter((_, i) => !out(hits[i]!, i)))
}
/** The hits that are in (`ready`), one after another that isn't waiting for it. */
export function readyHits<T extends Link>(hits: readonly T[], ready: (h: T) => boolean): T[] {
  const ok: boolean[] = []
  hits.forEach((h, i) => ok.push(ready(h) && (!h.after || ok[hitAbove(hits, i)] !== false)))
  return hits.filter((_, i) => ok[i])
}
const attackerOf = (h: Pick<Link, 'by' | 'with'>): Slot => (h.by === 'a' ? (h.with ?? 'a') : 'b')
/** One's HP out of: the opponent's side's in percent, so of 100; yours' side's in HP. */
const maxShown = (k: Slot, f: Fighter) => (k === 'b' || k === 'd' ? 100 : (statsOf(f)?.hp ?? 1))
/** The HP lost, of `max` in all, holding `it`: Life Orb's with it. */
export const lostWith = (own: OwnHp | undefined, max: number, it: ItemId | null) =>
  own ? own.lost + (it === 'lifeorb' ? (own.orbs ?? 0) * Math.max(1, Math.floor(max / 10)) : 0) : 0
/** One's HP in percent, of `max` in all, holding `it`: its card's, less what it's lost; never under 1 HP. */
export const ownPct = (own: OwnHp | undefined, card: number, max: number, it: ItemId | null) =>
  own ? Math.min(100, (Math.max(1, (own.from ?? (max * card) / 100) - lostWith(own, max, it)) / max) * 100) : card
/** Whether a Life Orb held would tell in a hit: it cost one of the two some HP before. */
export const orbTells = (o: HitSeen | SpeedSeen, side: 'a' | 'b') =>
  o.by !== 'speed' && !!(o.by === side ? o.own : o.worn)?.orbs

/**
 * The hits with the HP each has as they land, in the order they're in, as a battle goes: its card's, less what the hits
 * above took from it and what its own attacks cost it (`attackCost`: Life Orb, recoil, draining, Rough Skin). A number is
 * what a hit took (a goal's, the worst for yours it allows); one survived, its middle roll at the two as they're set; one
 * knocked out is out, so a hit of its under that is another battle, from its card's.
 */
export function withOwnHp<T extends Link & { before?: number; opts?: HitOptions }>(
  hits: readonly T[],
  fighterOf: (k: Slot) => Fighter | undefined,
  field: Battlefield,
): (T & { own?: OwnHp; worn?: OwnHp })[] {
  /** One's HP so far: all it's lost, what its own attacks took since it was last hit, its berry eaten, its item gone. */
  interface Now {
    from?: number
    lost: number
    orbs: number
    since: { lost: number; orbs: number }
    ate?: boolean
    bare?: boolean
  }
  const now = new Map<Slot, Now>()
  const fresh = (from?: number): Now => ({ from, lost: 0, orbs: 0, since: { lost: 0, orbs: 0 } })
  const told = (x: OwnHp | undefined): OwnHp | undefined =>
    x && (x.lost || x.orbs || x.from !== undefined)
      ? { ...(x.from !== undefined && { from: x.from }), lost: x.lost, ...(x.orbs && { orbs: x.orbs }) }
      : undefined
  const left = (s: Now, f: Fighter, max: number) => (s.from ?? (max * f.hp) / 100) - lostWith(s, max, f.member.item)
  /** Its Sitrus Berry, once it's at half or less. */
  const eat = (s: Now, f: Fighter, max: number) => {
    if (s.ate || s.bare || !healsBy(f, field) || left(s, f, max) > max / 2) return 0
    s.ate = true
    return Math.floor(max / 4)
  }
  return hits.map((h, i) => {
    const [by, on] = [attackerOf(h), targetOf(h)]
    const [att, def] = [fighterOf(by), fighterOf(on)]
    const mine = now.get(by)
    const own = told(mine)
    const first = firstOn(hits, i)
    const was = first || h.after ? now.get(on) : undefined
    const worn = h.before === undefined || h.after ? told(h.after ? was?.since : was) : undefined
    const out = own || worn ? { ...h, ...(own && { own }), ...(worn && { worn }) } : h
    if (!att || !def || !h.saw || !h.move) return out
    const [maxBy, max] = [maxShown(by, att), maxShown(on, def)]
    const its: Now = was ? { ...was } : fresh(h.before)
    const start = Math.max(1, left(its, def, max))
    const hitter = { ...att, hp: ownPct(own, att.hp, maxBy, att.member.item) }
    const target = { ...def, hp: Math.min(100, (start / max) * 100) }
    const r = hit(hitter, target, h.move, field, h.opts)
    const { saw } = h
    let lost = start
    if ('n' in saw) lost = Math.min(start, saw.n)
    else if (saw.kind === 'lived') {
      const mid = r ? [...r.rolls].sort((x, y) => x - y)[r.rolls.length >> 1]! : 0
      lost = Math.max(0, Math.min(start - 1, r ? (mid / r.maxHp) * max : 0))
    }
    // The other's: what it lost, then its berry.
    if (start - lost <= 0) now.delete(on)
    else {
      its.lost += lost
      its.since = { lost: 0, orbs: 0 }
      if (h.move === 'knockoff' && lost > 0 && abilityOf(def) !== 'stickyhold') its.bare = true
      its.lost -= eat(its, def, max)
      now.set(on, its)
    }
    // Its user's: what it cost it, a knockout on the second hit twice over.
    if (!r) return out
    const times = saw.kind === 'two' ? 2 : 1
    const cost = attackCost(hitter, target, r, ((lost / max) * r.maxHp) / times, field, h.opts)
    if (cost.faints) {
      now.delete(by)
      return out
    }
    const orbs = cost.orb && !mine?.bare ? times : 0
    if (!cost.lost && !orbs) return out
    const s: Now = mine ? { ...mine, since: { ...mine.since } } : fresh()
    const hpBy = statsOf(att)?.hp ?? 1
    // Never healed over full.
    const change = Math.max((cost.lost * times * maxBy) / hpBy, left(s, att, maxBy) - maxBy)
    s.lost += change
    s.since.lost += change
    s.orbs += orbs
    s.since.orbs += orbs
    const back = eat(s, att, maxBy)
    s.lost -= back
    s.since.lost -= back
    if (left(s, att, maxBy) <= 0) now.delete(by)
    else now.set(by, s)
    return out
  })
}

/** Whether hits are worked out as a chain (`chainFit`): some in a row, or one that knocked out on the second. */
export const inChain = (hits: readonly HitSeen[]) => hits.length > 1 || hits[0]?.saw.kind === 'two'
/** What was seen, each on its own but the hits in a row on a Pokémon, together. */
export function chainsOf(obs: readonly Observation[]): (SpeedSeen | HitSeen[])[] {
  const out: (SpeedSeen | HitSeen[])[] = []
  const hits = obs.filter((o) => o.by !== 'speed')
  const last = new Map<string, HitSeen[]>()
  for (const o of obs) {
    if (o.by === 'speed') {
      out.push(o)
      continue
    }
    const on = last.get(targetOf(o))
    if (on && o.after && canFollow(hits, hits.indexOf(o))) on.push(o)
    else {
      const chain = [o]
      out.push(chain)
      last.set(targetOf(o), chain)
    }
  }
  return out
}

/** A hit's rolls on a defender as it is then: whether they leave it at 1 HP (Focus Sash, Sturdy), and whether its
 * berry, softening it, is eaten. */
interface TakenAt {
  rolls: readonly number[]
  saved: boolean
  eaten: boolean
}
/** What a hit does to a defender by how the hits before left it: at full HP or not, with its item or without
 * (`(item ? 0 : 2) + (full ? 0 : 1)`). */
export interface Taken {
  at: readonly TakenAt[]
  /** Its Sitrus Berry heals it. */
  sitrus: boolean
  /** The move takes its item. */
  takes: boolean
}
/** Abilities softening a hit at full HP. */
const ON_FULL_HP = new Set(['multiscale', 'shadowshield', 'terashell'])
/** Moves taking or burning a berry. */
const TAKES_BERRY = new Set(['bugbite', 'pluck', 'incinerate'])
/** A defender as the hits before left it, made once each (so the calc's Pokémon for it is too, `lean`). */
const variants = new WeakMap<Fighter, Map<string, Fighter>>()
function variantOf(def: Fighter, hp: number, item: boolean) {
  if (def.hp === hp && item) return def
  let of = variants.get(def)
  if (!of) variants.set(def, (of = new Map()))
  const key = `${hp}|${item}`
  let f = of.get(key)
  if (!f) of.set(key, (f = { ...def, hp, member: item ? def.member : { ...def.member, item: null } }))
  return f
}
/** A hit of a chain, asked of the calc at every way the hits before can leave its defender; `hurt`, its HP in percent
 * where it's not full. Null where the calc has no answer. */
export function takenOf(
  att: Fighter,
  def: Fighter,
  move: MoveId,
  field: Battlefield,
  opts: HitOptions | undefined,
  hurt = 99,
): Taken | null {
  const it = def.member.item
  const berry = !!it?.endsWith('berry')
  // A Mega Stone or Ogerpon's mask stays.
  const loses = !!it && !stoneMega(def.member) && !(def.member.pokemon && itemBound(def.member.pokemon))
  const onHp = ON_FULL_HP.has(abilityOf(def) ?? '') || !follows(move)
  const less = hurt < 100 ? hurt : 99
  const ask = (hp: number, item: boolean) => {
    const d = variantOf(def, hp, item)
    const h = hit(att, d, move, field, { ...opts, lean: true })
    return h && { rolls: h.rolls, saved: holdsOn(h, d, att, field) }
  }
  const pair = (item: boolean) => {
    const h = ask(less, item)
    return h && ([onHp ? ask(100, item) : h, h] as const)
  }
  const own = pair(true)
  const bare = loses ? pair(false) : own
  if (!own?.[0] || !bare?.[0]) return null
  const most = (r: readonly number[]) => Math.max(...r)
  const all = [own[0], own[1], bare[0], bare[1]]
  return {
    at: all.map((x, i) => ({ ...x, eaten: i < 2 && berry && loses && most(x.rolls) < most(all[i + 2]!.rolls) })),
    sitrus: healsBy(def, field),
    takes: loses && ((move === 'knockoff' && abilityOf(def) !== 'stickyhold') || (berry && TAKES_BERRY.has(move))),
  }
}
/** Numbers what hits do (`takenOf`), those alike the same, so a chain's fit is worked out once for each. */
export function takenIds() {
  const ids = new Map<string, number>()
  return (t: Taken | null) => {
    const key = t
      ? `${t.sitrus}${t.takes}|${t.at.map((x) => `${x.rolls.join('.')}${x.saved}${x.eaten}`).join('|')}`
      : ''
    let id = ids.get(key)
    if (id === undefined) ids.set(key, (id = ids.size))
    return id
  }
}

/**
 * The chance hits in a row give what was seen, all of them: what each may leave of the defender (its HP, whether it has
 * its item) carried to the next, less what its own attacks took off it in between (`worn`, in HP), by how likely it is. One the calc has no answer for is passed over.
 */
export function chainFit(
  links: readonly { saw: Saw; taken: Taken | null; worn?: number }[],
  d: { maxHp: number; hp: number },
) {
  const { maxHp } = d
  // A KO on the second hit is two of it, the first survived.
  const steps = links
    .flatMap(({ saw, taken, worn = 0 }) =>
      saw.kind === 'two'
        ? [
            { saw: { kind: 'lived' } as Saw, taken, worn },
            { saw: { kind: 'ko' } as Saw, taken, worn: 0 },
          ]
        : [{ saw, taken, worn }],
    )
    .filter((s): s is { saw: Saw; taken: Taken; worn: number } => !!s.taken)
  /** `shown`, the percent on the screen where a hit before said it; 0, its own rounded. */
  type State = { hp: number; item: boolean; shown: number; p: number }
  let states: State[] = [{ hp: d.hp, item: true, shown: 0, p: 1 }]
  let met = 0
  steps.forEach(({ saw, taken, worn }, k) => {
    // What its own attacks took off it since the hit before.
    if (worn)
      states = states.map((s) => ({ ...s, hp: Math.min(maxHp, Math.max(1, s.hp - Math.round(worn))), shown: 0 }))
    const last = k === steps.length - 1
    // Knocked out by a hit wanted to do at least so much: the rest is met where it's only more of it.
    const enough =
      saw.kind === 'pct' &&
      !!saw.bound &&
      steps.slice(k + 1).every((s) => s.saw.kind === 'ko' || (s.saw.kind === 'pct' && s.saw.bound))
    const next = new Map<number, State>()
    for (const s of states) {
      const full = s.hp === maxHp
      const t = taken.at[(s.item ? 0 : 2) + (full ? 0 : 1)]!
      const p = s.p / t.rolls.length
      const target = saw.kind === 'pct' ? (s.shown || hpShown((s.hp / maxHp) * 100)) - saw.n : 0
      for (const r of t.rolls) {
        const lost = r < s.hp ? r : full && t.saved ? s.hp - 1 : s.hp
        let left = s.hp - lost
        const gives =
          saw.kind === 'ko'
            ? left <= 0
            : saw.kind === 'hp'
              ? saw.bound
                ? lost <= saw.n
                : lost === saw.n
              : saw.kind === 'pct'
                ? atShown(left, maxHp, target, saw.bound)
                : left > 0
        if (!gives) continue
        if (last || (left <= 0 && enough)) {
          met += p
          continue
        }
        if (left <= 0) continue
        let item = s.item && !t.eaten && !(taken.takes && lost > 0)
        let shown = saw.kind === 'pct' && !saw.bound ? target : 0
        if (item && taken.sitrus && lost > 0 && left <= maxHp / 2) {
          left = healed(left, maxHp)
          item = false
          shown = 0
        }
        const key = (left * 2 + (item ? 1 : 0)) * 101 + shown
        const was = next.get(key)
        if (was) was.p += p
        else next.set(key, { hp: left, item, shown, p })
      }
    }
    states = [...next.values()]
  })
  return steps.length ? met : 1
}

/** The opponent's stats a hit on it hangs on (`calc`), and those that what it was seen to do hangs on (`used`: its HP
 * too, which what's left is of). */
export function takenStats(move: MoveId, att: Fighter, field: Battlefield): { calc: number[]; used: number[] } {
  const m = MOVES[move]
  const calc = new Set<number>()
  if (ON_BOTH.has(move) || field.effects.includes('wonderRoom')) {
    calc.add(2)
    calc.add(4)
  } else calc.add(m?.category === 'physical' || ON_DEFENSE.has(move) ? 2 : 4)
  if (move === 'foulplay') calc.add(1)
  if (ON_TARGET_SPEED.has(move) || ORDER_MOVES.has(move) || abilityOf(att) === 'analytic') calc.add(5)
  if (ON_TARGET_HP.has(move)) calc.add(0)
  const c = [...calc].sort()
  return { calc: c, used: [...new Set([0, ...c])].sort() }
}
/** The opponent's stats its hit on yours hangs on. */
export function dealtStats(move: MoveId, att: Fighter): number[] {
  const own = new Set(statsUsed(move, abilityOf(att) === 'analytic'))
  if (ON_USER_HP.has(move)) own.add(0)
  return [...own].sort()
}
/** Whether a defender's item can't change a hit on it: what it's for is attacking, or Speed where the order doesn't
 * change the move's power. */
export function takenInert(item: ItemId | null, move: MoveId, calc: readonly number[]): boolean {
  const c = item ? ITEMS[item]?.category : 'utility'
  return c === 'offense' || (c === 'speed' && !calc.includes(5))
}

/** A share of what it can be, by weight, adding up to 1. */
export type Weighted<T> = { value: T; w: number }[]
export function weighted<T>(list: readonly { value: T; share: number }[]): Weighted<T> {
  const kept = list.filter((x) => x.share > 0)
  const total = kept.reduce((s, x) => s + x.share, 0)
  return total ? kept.map((x) => ({ value: x.value, w: x.share / total })) : []
}

/**
 * Where the opponent's spreads come from: the meta's of it; with none, its base forme's (a Mega's, the Pokémon holding
 * its stone: Mega Evolving doesn't change how its points are spent); with neither, its extremes (`extremeSpreads`).
 */
export type SpreadSource = 'meta' | 'base' | 'extremes'

/** The opponent's spreads to work its build out against, its nature as given if it is, and where they came from. */
export function opponentSpreads(
  entry: PokemonMeta | undefined,
  baseEntry: PokemonMeta | undefined,
  m: { nature: string | null; points: readonly number[] },
  work: OpponentUnknowns,
  stats: readonly number[],
  baseStats: readonly number[],
): { spreads: Spread[]; source: SpreadSource } {
  const ofNature = (e: PokemonMeta | undefined) =>
    (e?.spreads ?? []).filter((s) => work.nature || !m.nature || s.nature === m.nature)
  const own = ofNature(entry)
  if (own.length) return { spreads: own, source: 'meta' }
  const fromBase = ofNature(baseEntry)
  if (fromBase.length) return { spreads: fromBase, source: 'base' }
  return { spreads: extremeSpreads(m, work, stats, baseStats), source: 'extremes' }
}

/**
 * With no spreads to go by, its benchmarks in the stats in play (as the speed tiers' are): HP at no points and all of
 * them; each other stat at Min− (no points, a nature lowering it), 0 (no points, neutral), Max (all, neutral) and Max+
 * (all, a nature raising it), what's given of it kept (its points as set, or its nature's effect as set). Every one of
 * them together a nature can give, each alike, the frailest first (its stats in play multiplied).
 */
function extremeSpreads(
  m: { nature: string | null; points: readonly number[] },
  work: OpponentUnknowns,
  stats: readonly number[],
  base: readonly number[],
): Spread[] {
  const own = m.nature ?? NEUTRAL
  type Pick = { pts: number; effect: NatureEffect }
  const optionsOf = (s: number): Pick[] => {
    const given = m.points[s]!
    if (s === 0) return (work.points ? [0, MAX_POINTS] : [given]).map((pts) => ({ pts, effect: 'neutral' }))
    if (!work.nature) {
      const effect = natureEffectOn(own, STATS[s]!)
      return (work.points ? [0, MAX_POINTS] : [given]).map((pts) => ({ pts, effect }))
    }
    if (!work.points) return (['down', 'neutral', 'up'] as const).map((effect) => ({ pts: given, effect }))
    return [
      { pts: 0, effect: 'down' },
      { pts: 0, effect: 'neutral' },
      { pts: MAX_POINTS, effect: 'neutral' },
      { pts: MAX_POINTS, effect: 'up' },
    ]
  }
  const rest = stats.filter((s) => s !== 0)
  // A nature with these effects on the stats in play but HP: neutral for none, else the first that has them.
  const natureFor = (effects: NatureEffect[]) =>
    effects.every((e) => e === 'neutral')
      ? NEUTRAL
      : NATURE_IDS.find((n) => rest.every((s, k) => natureEffectOn(n, STATS[s]!) === effects[k]))
  const options = stats.map(optionsOf)
  const out: { spread: Spread; bulk: number }[] = []
  for (const at of assignments(options.map((l) => l.map((_, i) => i)))) {
    const picks = at.map((i, k) => options[k]![i]!)
    const nature = work.nature ? natureFor(rest.map((s) => picks[stats.indexOf(s)]!.effect)) : own
    if (!nature) continue
    const points = [...m.points] as Spread['points']
    stats.forEach((s, k) => (points[s] = picks[k]!.pts))
    const bulk = stats.reduce((n, s, k) => n * statValue(base[s]!, picks[k]!.pts, picks[k]!.effect, s === 0), 1)
    out.push({ spread: { nature, points, share: 1 }, bulk })
  }
  return out.sort((x, y) => x.bulk - y.bulk).map((x) => x.spread)
}

/** How many builds of a chain are worked out before the page is given a frame. */
const CHAIN_SLICE = 256
/** The least share of the opponent's sets an item needs to be tried. */
export const ITEM_MIN = 0.03
/** The least share of the opponent's sets a spread needs to be in the table, and the most it takes of them. */
const TABLE_MIN = 0.03
const TABLE_MAX = 4
/** The least share of what fits a spread needs to join them, and the most that join. */
const LIKELY_MIN = 0.1
const LIKELY_MAX = 2

export interface ReverseInput {
  /** Yours, as the calc has it. */
  yours: Fighter
  /** The opponent, as the calc has it: its HP, stages, side and the rest kept; what's worked out of it (`work`) not. */
  theirs: Fighter
  field: Battlefield
  /** The partners on the field, as the calc has them: a hit or order `with` one is against it rather than yours. */
  partners?: Partial<Record<Partner, Fighter>>
  /** The meta's entry of the opponent's battler (a stone holder's, its Mega's). */
  entry: PokemonMeta | undefined
  /** A stone holder's own entry, its spreads standing in for its Mega's where the meta has none (`opponentSpreads`). */
  baseEntry?: PokemonMeta
  /** What of the opponent's set is worked out; what isn't is as set (no nature, a neutral one; no item, none). */
  work: OpponentUnknowns
  obs: readonly Observation[]
}

/** What of the opponent's set is worked out rather than given. */
export interface OpponentUnknowns {
  nature: boolean
  item: boolean
  points: boolean
}

/** A stat's points where some build fits, and, its nature worked out, the natures' effects on it that can (`effects`). */
export interface StatRange {
  stat: number
  from: number
  to: number
  effects: NatureEffect[]
}

/** A build of the table: a nature (its effect on the stats in play is what counts) and points, the share of the
 * opponent's sets running it (null for one that isn't run: its own set where the meta has none, or the nearest that
 * fits), and, for each of the table's items, the share of the hits' rolls that fit it. */
export interface ReverseRow {
  nature: string | null
  points: Points
  share: number | null
  fits: number[]
  /** It's here as the build nearest the most common that fits, none of the common ones doing. */
  nearest?: boolean
}
/** A bar of the opponent's strips: the share of the hits' rolls that fit at its value (`fit`, the rest averaged), and
 * its likeliest build there. */
export interface TheirBuild {
  nature: string | null
  points: Points
  item: ItemId | null
  fit: number
}
/** An item's strips (or those alike for every hit), a strip per stat in play. */
export interface TheirCurveRow {
  items: (ItemId | null)[]
  curves: (TheirBuild | null)[][]
}
/** A column of the table: the items alike in every row's fit, merged, with their share of the sets. */
export interface ReverseColumn {
  items: (ItemId | null)[]
  share: number | null
}

export interface ReverseResult {
  /** The stats the hits hang on, in `STATS` order. */
  stats: number[]
  /** Each one's points where some build fits (its points worked out); empty when none does, or they're given. */
  ranges: StatRange[]
  /** Whether some build fits. */
  possible: boolean
  /** How likely what was seen was, at the meta's sets; null with none. */
  chance: number | null
  rows: ReverseRow[]
  columns: ReverseColumn[]
  /** Whether its items vary (worked out, and not one it can't be without): the table's columns are items. */
  itemsVary: boolean
  /** Its points worked out, a row per item (those alike for every hit as one; one where its item isn't worked out): a
   * strip per stat in play (in `stats` order), at each of its values (a bar each, `axes`) the share of the hits' rolls
   * that fit (the other stats, and its nature, averaged as the meta runs them, within the points a set has) and its
   * likeliest build there; null where none does, or no build has that value. */
  curves: TheirCurveRow[] | null
  /** Its points worked out, the strips' axes, per stat in play (in `stats` order): a bar per value (`statAxis`). */
  axes: StatAxis[] | null
  /** Per strip and bar, the share of the opponent's sets at that value; null where none run it, or with none to go by. */
  shares: (number | null)[][] | null
  /** Its points worked out, with HP and a defense in play (hits of yours on it): a grid per defense (Def, SpD), HP
   * against it, per group of items alike in every hit and per nature (by its effect on them); null otherwise. */
  grids: FitGrids | null
  /** Where the spreads it's worked out against came from (`opponentSpreads`): with its extremes, the rows have no
   * share. */
  source: SpreadSource
}

/** A grid: at each HP point (rows, from none) and each point of a defense (columns), the share of the rolls of the hits
 * on those two that fit (`R * hp + points`). */
export interface FitGrid {
  stat: number
  /** The nature's effect on the defense. */
  effect: NatureEffect
  cells: Float32Array
}
/** A nature (by its effect on the grids' defenses): its grids, the meta's spreads at it as dots, and how often it's
 * run and how likely it is given what was seen (null with no usage data). */
export interface FitGridNature {
  nature: string
  /** Its share of the spreads (alike with no usage data). */
  w: number
  likely: number | null
  grids: FitGrid[]
  /** The meta's spreads at it, each its nature and how likely it is (its share times how often it fits every hit). */
  dots: { points: Points; w: number; nature: string | null; likely: number }[]
}
/** A group of items alike in every hit (merged), its natures. */
export interface FitGridGroup {
  items: (ItemId | null)[]
  /** Its most run, the one Use gives it. */
  item: ItemId | null
  /** How likely it is given what was seen (null with no usage data). */
  likely: number | null
  natures: FitGridNature[]
}
export interface FitGrids {
  /** The opponent's most common points: what Use keeps of the stats the grids don't set. */
  base: Points
  groups: FitGridGroup[]
}

/**
 * The table's columns, its items, those alike in every row's fit merged into one (their shares added), the most run
 * first; the rows' fits following. An item that changes nothing of what was entered is no column of its own, so the
 * columns left are those that matter. Alike within a hair: fits worked out apart can differ in the last bits.
 */
export function mergeColumns(rows: ReverseRow[], columns: readonly ReverseColumn[]): ReverseColumn[] {
  const order = columns.map((_, ci) => ci).sort((x, y) => (columns[y]!.share ?? 0) - (columns[x]!.share ?? 0))
  const merged: ReverseColumn[] = []
  const colOf: number[][] = []
  for (const ci of order) {
    const same = colOf.findIndex((cols) => rows.every((r) => Math.abs(r.fits[cols[0]!]! - r.fits[ci]!) < 1e-9))
    if (same >= 0) {
      colOf[same]!.push(ci)
      merged[same]!.items.push(...columns[ci]!.items)
      if (columns[ci]!.share !== null) merged[same]!.share = (merged[same]!.share ?? 0) + columns[ci]!.share
    } else {
      colOf.push([ci])
      merged.push({ items: [...columns[ci]!.items], share: columns[ci]!.share })
    }
  }
  for (const r of rows) r.fits = colOf.map((cols) => r.fits[cols[0]!]!)
  return merged
}

/** The opponent at a build, from its set: its nature, points and item. */
type Build = { nature: string | null; points: readonly number[]; item: ItemId | null }

/**
 * The work, a step a hit worked out: a generator for `runSliced`, which returns the result. `total` with it says how
 * many steps, for the progress shown.
 */
export function reverseDamage(input: ReverseInput): { total: number; steps: Generator<unknown, ReverseResult | null> } {
  const { field, entry, work } = input
  // Each at the HP its card has, attacking and hit, but for the defender where a hit seen says otherwise (`before`).
  const { yours, theirs } = input
  // The partners; one missing, the hits with it count for nothing (left out below).
  const partners: Partial<Record<Partner, Fighter>> = {}
  for (const k of ['c', 'd'] as const) {
    const f = input.partners?.[k]
    if (f && battlerOf(f)) partners[k] = f
  }
  /** The one a hit or order is against, in the opponent's place's other end: yours, or the partner it's with. */
  const otherOf = (o: HitSeen | SpeedSeen) => (o.with ? partners[o.with] : yours)
  const atHp = new Map<string, Fighter>()
  /** The other with what it had left before a hit (yours' and your partner's in HP, the opponent's partner's in
   * percent), made once per number. */
  const otherWith = (o: HitSeen) => {
    const f = otherOf(o)!
    const pct = inPercent(o)
    const max = pct ? 100 : (statsOf(f)?.hp ?? 1)
    if (o.before === undefined) return o.worn && !o.after ? atOwn(o, f, o.worn) : f
    const key = `${o.with ?? 'a'}|${o.before}`
    let g = atHp.get(key)
    if (!g) atHp.set(key, (g = { ...f, hp: Math.min(100, (Math.max(pct ? 0.01 : 1, o.before) / max) * 100) }))
    return g
  }
  /** The other at the HP it has left, made once each. */
  function atOwn(o: HitSeen, f: Fighter, own: OwnHp) {
    const hp = ownPct(own, f.hp, maxShown(o.with ?? 'a', f), f.member.item)
    const key = `${o.with ?? 'a'}|at ${hp}`
    let g = atHp.get(key)
    if (!g) atHp.set(key, (g = { ...f, hp }))
    return g
  }
  const otherHitting = (o: HitSeen) => (o.own ? atOwn(o, otherOf(o)!, o.own) : otherOf(o)!)
  /** The opponent's HP at a hit, in percent, holding `it`: before one on it, or as it attacks. */
  const theirHp = (o: Observation, it: ItemId | null) =>
    o.by === 'a'
      ? Math.min(100, Math.max(0.01, o.before ?? ownPct(o.after ? undefined : o.worn, theirs.hp, 100, it)))
      : o.by === 'b'
        ? ownPct(o.own, theirs.hp, 100, it)
        : theirs.hp
  const id = battlerOf(theirs)
  const m = theirs.member
  // What was seen with a partner not on the field, left out.
  const obs = input.obs.filter((o) => !o.with || partners[o.with])
  if (!id || !battlerOf(yours) || !obs.length)
    return {
      total: 0,
      steps: (function* () {
        return null
      })(),
    }
  const base = POKEMON[id].stats

  // What each hit hangs on of the opponent; the order seen, its Speed. Hits in a row on a Pokémon (`chainsOf`) are one,
  // hanging on what each of them does (`links`).
  type Plan = { o: Observation; calc: number[]; used: number[]; links?: { o: HitSeen; calc: number[] }[] }
  const planOf = (o: HitSeen): Plan & { o: HitSeen } => {
    if (o.by === 'a') {
      const { calc, used } = takenStats(o.move, otherOf(o)!, field)
      return { o, calc, used }
    }
    const calc = dealtStats(o.move, theirs)
    return { o, calc, used: calc }
  }
  const plans = chainsOf(obs).map((c): Plan => {
    if (!Array.isArray(c)) return { o: c, calc: [5], used: [5] }
    const links = c.map(planOf)
    if (!inChain(c)) return links[0]!
    const union = (of: (p: Plan) => number[]) => [...new Set(links.flatMap(of))].sort()
    return { o: c[0]!, calc: union((p) => p.calc), used: union((p) => p.used), links }
  })
  const S = [...new Set(plans.flatMap((p) => p.used))].sort()
  const { spreads: theirSpreads, source } = opponentSpreads(entry, input.baseEntry, m, work, S, POKEMON[id].stats)

  // Its natures, by what they do to the stats in play: every one, worked out; else its own (none, a neutral one).
  const effectOf = (n: string | null, s: number): NatureEffect => (!s || !n ? 'neutral' : natureEffectOn(n, STATS[s]!))
  const natures = work.nature ? NATURE_IDS : [m.nature ?? NEUTRAL]
  /** Its points tried in a stat: every number, worked out; else its own. */
  const pointsOf = (s: number) => (work.points ? POINT_VALUES : [m.points[s]!])
  const groups = new Map<string, { rep: string; natures: string[] }>()
  for (const n of natures) {
    const key = S.map((s) => effectOf(n, s)).join()
    const g = groups.get(key)
    if (g) g.natures.push(n)
    else groups.set(key, { rep: n, natures: [n] })
  }
  const groupList = [...groups.values()]
  // No nature yet, a neutral one.
  const groupOf = (n: string | null) => {
    const i = groupList.findIndex((g) => g.natures.includes(n ?? 'hardy'))
    return i >= 0 ? i : 0
  }

  // Its items: given (as set, none for none) or one it can't be without (a Mega's stone, Ogerpon's mask), alone;
  // worked out, those run on `ITEM_MIN` of its sets or more (none, no item). Those alike for every hit (none changes
  // them) as one.
  const fixedItem = !work.item || !!stoneMega(m) || (!!m.pokemon && itemBound(m.pokemon))
  const itemPrior = fixedItem
    ? [{ value: m.item, w: 1 }]
    : weighted<ItemId | null>(
        (entry?.items ?? [])
          .filter((x) => !ITEMS[x.id]?.megas && (x.share ?? 0) >= ITEM_MIN)
          .map((x) => ({ value: x.id, share: x.share ?? 0 })),
      )
  if (!itemPrior.length) itemPrior.push({ value: null, w: 1 })
  const analytic = abilityOf(theirs) === 'analytic'
  const itemKey = (it: ItemId | null) =>
    plans
      .flatMap((p): Pick<Plan, 'o' | 'calc'>[] => p.links ?? [p])
      .map((p) =>
        (
          p.o.by === 'speed'
            ? !it || ITEMS[it]?.category !== 'speed'
            : it === 'lifeorb' && orbTells(p.o, 'b')
              ? false
              : p.o.by === 'b'
                ? inert(it, p.o.move, analytic)
                : takenInert(it, p.o.move, p.calc)
        )
          ? '-'
          : (it ?? ''),
      )
      .join('|')
  const itemGroups = new Map<string, { rep: ItemId | null; items: Weighted<ItemId | null> }>()
  for (const it of itemPrior) {
    const key = itemKey(it.value)
    const g = itemGroups.get(key)
    if (g) g.items.push(it)
    else itemGroups.set(key, { rep: it.value, items: [it] })
  }
  const itemList = [...itemGroups.values()]
  const itemGroupOf = (it: ItemId | null) => itemList.findIndex((g) => g.items.some((x) => x.value === it))

  // The opponent at a build, made once (so the calc's Pokémon for it is too, `lean`).
  const made = new Map<string, Fighter>()
  const fighterAt = (b: Build, hp = theirs.hp): Fighter => {
    const key = `${b.nature}|${b.points.join('.')}|${b.item}|${hp}`
    let f = made.get(key)
    if (!f)
      made.set(
        key,
        (f = {
          ...theirs,
          hp,
          sets: false,
          pooled: undefined,
          member: { ...m, nature: b.nature, points: [...b.points] as Points, item: b.item },
        }),
      )
    return f
  }
  const valueOf = (s: number, p: number, effect: NatureEffect) => statValue(base[s]!, p, effect, !s)

  // For each hit, each item and nature group: the share of its rolls fitting at every point of the stats it hangs on
  // (`used`, mixed radix in their order), worked out once per value of the stats the calc reads (`calc`).
  const radix = MAX_POINTS + 1
  const fitTables = new Map<string, Float64Array>()
  const projKey = (pi: number, gi: number) => plans[pi]!.used.map((s) => effectOf(groupList[gi]!.rep, s)).join()
  const tableKey = (pi: number, ii: number, gi: number) => `${pi}|${ii}|${projKey(pi, gi)}`
  // The work to do: each table, and the calc's hits it takes.
  const jobs: { pi: number; ii: number; gi: number }[] = []
  let total = 0
  const seen = new Set<string>()
  for (let pi = 0; pi < plans.length; pi++)
    for (let ii = 0; ii < itemList.length; ii++)
      for (let gi = 0; gi < groupList.length; gi++) {
        const key = tableKey(pi, ii, gi)
        if (seen.has(key)) continue
        seen.add(key)
        jobs.push({ pi, ii, gi })
      }
  // The calc's hits, by the hit, item and the values of what it reads.
  const rollMemo = new Map<string, { h: Hit; d: Defended } | null>()
  const toHit = new Set<string>()
  /** The steps filling the chains' tables takes, a slice of `CHAIN_SLICE` builds each. */
  let slices = 0
  for (const { pi, ii, gi } of jobs) {
    const rep = groupList[gi]!.rep
    const { links, used } = plans[pi]!
    if (links) slices += Math.floor(used.reduce((n, s) => n * pointsOf(s).length, 1) / CHAIN_SLICE)
    for (const [li, { calc }] of (links ?? [plans[pi]!]).entries())
      for (const pts of assignments(calc.map(pointsOf)))
        toHit.add(`${pi}|${ii}|${li}|${calc.map((s, k) => valueOf(s, pts[k]!, effectOf(rep, s))).join()}`)
  }
  // Then each nature group and item: what fits, and the strips' averages.
  total = toHit.size + slices + 3 * groupList.length * itemList.length

  const otherSpeed = new Map<Partner | 'a', number | null>()
  /** The Speed of the one an order was seen against, as the calc has it. */
  const speedAgainst = (o: SpeedSeen) => {
    const k = o.with ?? 'a'
    if (!otherSpeed.has(k)) otherSpeed.set(k, speedOf(otherOf(o)!, field))
    return otherSpeed.get(k)!
  }
  const speedMemo = new Map<string, number>()
  const idOfTaken = takenIds()
  const linkMemo = new Map<string, { taken: Taken | null; id: number }>()
  const chainMemo = new Map<string, number>()
  /** A chain's table: each of its hits asked at every value it reads, then every build's fit from those. */
  function* chainTable(pi: number, ii: number, gi: number): Generator<unknown, Float64Array> {
    const { used, links } = plans[pi]!
    const rep = groupList[gi]!.rep
    const item = itemList[ii]!.rep
    const table = new Float64Array(radix ** used.length)
    const asked: { taken: Taken | null; id: number }[][] = []
    for (const [li, { o, calc }] of links!.entries()) {
      const at: { taken: Taken | null; id: number }[] = []
      for (const pts of assignments(calc.map(pointsOf))) {
        const key = `${pi}|${ii}|${li}|${calc.map((s, k) => valueOf(s, pts[k]!, effectOf(rep, s))).join()}`
        let t = linkMemo.get(key)
        if (!t) {
          const points = [...m.points]
          calc.forEach((s, k) => (points[s] = pts[k]!))
          const cand = fighterAt({ nature: rep, points, item }, o.by === 'b' ? theirHp(o, item) : undefined)
          const other = o.by === 'a' ? otherHitting(o) : otherOf(o)!
          let taken: Taken | null = null
          try {
            taken =
              o.by === 'a'
                ? takenOf(other, cand, o.move, field, o.opts, li ? undefined : theirHp(o, item))
                : takenOf(cand, other, o.move, field, o.opts, li ? undefined : otherWith(o).hp)
          } catch (e) {
            console.error(`Reverse: ${o.move} left out`, e)
          }
          linkMemo.set(key, (t = { taken, id: idOfTaken(taken) }))
          yield
        }
        at[indexOf(pts)] = t
      }
      asked.push(at)
    }
    // The first hit's HP: the opponent's by its points, the others' known.
    const head = links![0]!.o
    const other = head.by === 'b' ? otherWith(head) : null
    const otherMax = (other && statsOf(other)?.hp) ?? 1
    const places = links!.map((l) => l.calc.map((s) => used.indexOf(s)))
    let n = 0
    for (const pts of assignments(used.map(pointsOf))) {
      if (++n % CHAIN_SLICE === 0) yield
      const maxHp = other ? otherMax : valueOf(0, pts[used.indexOf(0)]!, 'neutral')
      const hp = Math.max(1, Math.round((maxHp * (other ? other.hp : theirHp(head, item))) / 100))
      const hits = places.map((of, li) => asked[li]![of.reduce((x, k) => x * radix + pts[k]!, 0)]!)
      let key = `${pi}|${maxHp}|${item === 'lifeorb'}`
      for (const h of hits) key += `|${h.id}`
      let fit = chainMemo.get(key)
      if (fit === undefined) {
        fit = chainFit(
          hits.map((h, li) => {
            const o = links![li]!.o
            const [of, held] = other ? [otherMax, other.member.item] : [maxHp, item]
            const shown = inPercent(o) ? 100 : of
            return { saw: o.saw, taken: h.taken, worn: li ? (lostWith(o.worn, shown, held) / shown) * of : 0 }
          }),
          { maxHp, hp },
        )
        chainMemo.set(key, fit)
      }
      table[indexOf(pts)] = fit
    }
    return table
  }
  function* steps(): Generator<unknown, ReverseResult | null> {
    for (const { pi, ii, gi } of jobs) {
      const { o, calc, used, links } = plans[pi]!
      if (links) {
        fitTables.set(tableKey(pi, ii, gi), yield* chainTable(pi, ii, gi))
        continue
      }
      const rep = groupList[gi]!.rep
      const item = itemList[ii]!.rep
      const table = new Float64Array(radix ** used.length)
      // The order seen: at each of its Speed points, moving first fits, a tie half the time.
      if (o.by === 'speed') {
        for (const p of pointsOf(5)) {
          const key = `${pi}|${ii}|${valueOf(5, p, effectOf(rep, 5))}`
          let fit = speedMemo.get(key)
          if (fit === undefined) {
            const points = [...m.points]
            points[5] = p
            const theirSpeed = speedOf(fighterAt({ nature: rep, points, item }), field)
            const mine = speedAgainst(o)
            const lead = mine === null || theirSpeed === null ? null : leadOf(mine, theirSpeed, field)
            fit = lead === null ? 1 : lead === 'tie' ? 0.5 : (lead === 'a') === (o.first === 'a') ? 1 : 0
            speedMemo.set(key, fit)
            yield
          }
          table[p] = fit
        }
        fitTables.set(tableKey(pi, ii, gi), table)
        continue
      }
      // Each value of what the calc reads, worked out once.
      for (const pts of assignments(calc.map(pointsOf))) {
        const vals = calc.map((s, k) => valueOf(s, pts[k]!, effectOf(rep, s)))
        const memoKey = `${pi}|${ii}|${vals.join()}`
        let r = rollMemo.get(memoKey)
        if (r === undefined) {
          const points = [...m.points]
          calc.forEach((s, k) => (points[s] = pts[k]!))
          const cand = fighterAt({ nature: rep, points, item }, theirHp(o, item))
          const other = o.by === 'b' ? otherWith(o) : otherHitting(o)
          try {
            const opts = { ...o.opts, lean: true }
            const h = o.by === 'a' ? hit(other, cand, o.move, field, opts) : hit(cand, other, o.move, field, opts)
            r = h && { h, d: o.by === 'a' ? defendedOf(h, cand, other, field) : defendedOf(h, other, cand, field) }
          } catch (e) {
            console.error(`Reverse: ${o.move} left out`, e)
            r = null
          }
          rollMemo.set(memoKey, r)
          yield
        }
        // Every point of the stats in `used` the value stands for: HP's, where the calc doesn't read it, its own.
        const hpFree = used.includes(0) && !calc.includes(0)
        for (const hp of hpFree ? pointsOf(0) : [0]) {
          let fit = 1
          if (r) {
            let d = r.d
            if (hpFree) {
              const maxHp = valueOf(0, hp, 'neutral')
              const cur = Math.max(1, Math.round((maxHp * theirHp(o, item)) / 100))
              d = { ...d, maxHp, hp: cur, saved: d.saved && cur === maxHp }
            }
            fit = fitOf(r.h.rolls, o.saw, d)
          }
          const at = used.map((s) => (s === 0 && hpFree ? hp : pts[calc.indexOf(s)]!))
          table[indexOf(at)] = fit
        }
      }
      fitTables.set(tableKey(pi, ii, gi), table)
    }
    return yield* conclude()
  }

  const indexOf = (pts: readonly number[]) => pts.reduce((n, p) => n * radix + p, 0)
  /** Each hit's table at a nature group and item, looked up once. */
  const tablesAt = new Map<number, Float64Array[]>()
  const tablesOf = (gi: number, ii: number) => {
    const key = gi * 1000 + ii
    let list = tablesAt.get(key)
    if (!list) tablesAt.set(key, (list = plans.map((_, pi) => fitTables.get(tableKey(pi, ii, gi))!)))
    return list
  }
  /** The share of every hit's rolls fitting a build (their product), or of those of `of`. */
  const allPlans = plans.map((_, pi) => pi)
  const fitAt = (gi: number, ii: number, points: readonly number[], of: readonly number[] = allPlans) => {
    const tables = tablesOf(gi, ii)
    let fit = 1
    for (let k = 0; k < of.length && fit; k++) {
      const pi = of[k]!
      const used = plans[pi]!.used
      let at = 0
      for (let u = 0; u < used.length; u++) at = at * radix + points[used[u]!]!
      fit *= tables[pi]![at]!
    }
    return fit
  }

  function* conclude(): Generator<unknown, ReverseResult> {
    // Where some build fits, within the points a set has: given its nature group, item and HP, the other stats in
    // groups the hits tie together (`comps`), each tried at every point.
    const restUsed = plans.map((p) => p.used.filter((s) => s !== 0))
    const comps = components(
      S.filter((s) => s !== 0),
      restUsed,
    )
    // The hits each group's stats are of, and those of HP alone.
    const compPlans = comps.map((stats) => allPlans.filter((pi) => restUsed[pi]!.some((s) => stats.includes(s))))
    const hpPlans = allPlans.filter((pi) => !restUsed[pi]!.length)
    const hasHp = S.includes(0)
    const lo = new Map<number, number>()
    const hi = new Map<number, number>()
    const effects = new Map<number, Set<NatureEffect>>()
    const mark = (s: number, p: number, gi: number) => {
      lo.set(s, Math.min(lo.get(s) ?? Infinity, p))
      hi.set(s, Math.max(hi.get(s) ?? -Infinity, p))
      let e = effects.get(s)
      if (!e) effects.set(s, (e = new Set()))
      e.add(effectOf(groupList[gi]!.rep, s))
    }
    // The meta's spreads (its nature given, those of its nature), merged where alike in the stats in play.
    const spreads = weighted(
      theirSpreads.map((s) => ({ value: { nature: s.nature, points: s.points }, share: s.share ?? 0 })),
    )
    const merged = new Map<string, { nature: string | null; points: Points; w: number }>()
    for (const s of spreads) {
      const key = `${S.map((st) => effectOf(s.value.nature, st)).join()}|${S.map((st) => s.value.points[st]).join()}`
      const was = merged.get(key)
      if (was) was.w += s.w
      else merged.set(key, { nature: s.value.nature, points: s.value.points as Points, w: s.w })
    }
    const columnsOf = itemList.flatMap((g, ii) => g.items.map((it) => ({ ii, it })))
    // The item groups alike in every hit at every nature, merged (an item the coarse check kept apart that changes
    // nothing here, a resist berry against another type), for the strips and grids: their items, most run first.
    const sameFits = (a: number, b: number) =>
      plans.every((_, pi) =>
        groupList.every((_, gi) => {
          const x = fitTables.get(tableKey(pi, a, gi))!
          const y = fitTables.get(tableKey(pi, b, gi))!
          if (x === y) return true
          for (let k = 0; k < x.length; k++) if (Math.abs(x[k]! - y[k]!) > 1e-9) return false
          return true
        }),
      )
    const clusters: { ii: number; items: (ItemId | null)[]; item: ItemId | null; w: number }[] = []
    const clusterItems: Weighted<ItemId | null>[] = []
    for (let ii = 0; ii < itemList.length; ii++) {
      const at = clusters.findIndex((c) => sameFits(c.ii, ii))
      if (at >= 0) clusterItems[at]!.push(...itemList[ii]!.items)
      else {
        clusters.push({ ii, items: [], item: null, w: 0 })
        clusterItems.push([...itemList[ii]!.items])
      }
    }
    clusters.forEach((c, ci) => {
      const list = [...clusterItems[ci]!].sort((x, y) => y.w - x.w)
      c.items = list.map((x) => x.value)
      c.item = list[0]?.value ?? null
      c.w = list.reduce((n, x) => n + x.w, 0)
    })
    const rowFits = (b: { nature: string | null; points: readonly number[] }) =>
      columnsOf.map((c) => fitAt(groupOf(b.nature), c.ii, b.points))
    // Its points given: a row per nature it could have at them (one, its nature given), each with its share of the
    // spreads, its items across; nothing to range over.
    if (!work.points) return givenPoints(merged, columnsOf, rowFits)
    let chance: number | null = null
    const all = [...merged.values()].map((s) => {
      const fits = rowFits(s)
      const like = fits.reduce((n, f, ci) => n + f * columnsOf[ci]!.it.w, 0)
      return { ...s, fits, like }
    })
    // At its benchmarks, alike, no likelihood over them.
    if (all.length && source !== 'extremes') chance = all.reduce((n, s) => n + s.w * s.like, 0)
    const byShare = [...all].sort((x, y) => y.w - x.w)
    // At its extremes, none run more than another: those most likely to give what was entered, none if none does.
    // At its benchmarks, every one, fitting or not, the frailest first: where they stop fitting is the answer.
    const picked = source === 'extremes' ? all : byShare.filter((s) => s.w >= TABLE_MIN).slice(0, TABLE_MAX)
    if (chance && source !== 'extremes')
      for (const s of [...all].sort((x, y) => y.w * y.like - x.w * x.like).slice(0, LIKELY_MAX))
        if ((s.w * s.like) / chance >= LIKELY_MIN && !picked.includes(s)) picked.push(s)
    const rows: ReverseRow[] = picked.map((s) => ({
      nature: s.nature,
      points: s.points,
      share: source === 'extremes' ? null : s.w,
      fits: s.fits,
    }))
    // The nearest fit to the most common build, for the table when none of its common ones fit (and something does).
    const needNearest = !rows.some((r) => r.fits.some((f) => f > 0))
    const top = topBuild()
    let nearest: { d: number; build: Build } | null = null
    for (let gi = 0; gi < groupList.length; gi++)
      for (let ii = 0; ii < itemList.length; ii++) {
        yield
        for (const hp of hasHp ? POINT_VALUES : [0]) {
          const points = [...m.points]
          if (hasHp) points[0] = hp
          // Each group's fitting points, with their cost, distance from the most common build and share of the rolls.
          const hpFit = hpPlans.length ? fitAt(gi, ii, points, hpPlans) : 1
          if (!hpFit) continue
          const options = comps.map((stats, ci) => {
            const list: { pts: number[]; cost: number; d: number; fit: number }[] = []
            for (const pts of assignments(stats.map(() => POINT_VALUES))) {
              for (let k = 0; k < stats.length; k++) points[stats[k]!] = pts[k]!
              const fit = fitAt(gi, ii, points, compPlans[ci])
              if (!fit) continue
              let cost = 0
              let d = 0
              for (let k = 0; k < stats.length; k++) {
                cost += pts[k]!
                d += Math.abs(pts[k]! - top.points[stats[k]!]!)
              }
              list.push({ pts: [...pts], cost, d, fit })
            }
            return list
          })
          if (options.some((l) => !l.length)) continue
          const minCost = options.map((l) => Math.min(...l.map((x) => x.cost)))
          const spare = TOTAL_POINTS - hp - minCost.reduce((a, b) => a + b, 0)
          if (spare < 0) continue
          if (hasHp) mark(0, hp, gi)
          comps.forEach((stats, ci) =>
            options[ci]!.forEach((x) => {
              if (x.cost - minCost[ci]! <= spare) stats.forEach((s, k) => mark(s, x.pts[k]!, gi))
            }),
          )
          if (!needNearest) continue
          // The nearest within the points: each group's options by cost, the least distance for each total.
          const pen =
            (groupList[gi]!.natures.includes(top.nature ?? '') ? 0 : 100) + (ii === itemGroupOf(top.item) ? 0 : 50)
          let best = new Map<number, { d: number; picks: number[][] }>([[hasHp ? hp : 0, { d: 0, picks: [] }]])
          for (const l of options) {
            const next = new Map<number, { d: number; picks: number[][] }>()
            for (const [c, v] of best)
              for (const x of l) {
                const nc = c + x.cost
                if (nc > TOTAL_POINTS) continue
                const nd = v.d + x.d
                const was = next.get(nc)
                if (!was || nd < was.d) next.set(nc, { d: nd, picks: [...v.picks, x.pts] })
              }
            best = next
          }
          for (const v of best.values()) {
            const d = v.d + pen + (hasHp ? Math.abs(hp - top.points[0]!) : 0)
            if (nearest && d >= nearest.d) continue
            const pts = [...m.points]
            if (hasHp) pts[0] = hp
            comps.forEach((stats, ci) => stats.forEach((s, k) => (pts[s] = v.picks[ci]![k]!)))
            const g = groupList[gi]!
            const ig = itemList[ii]!
            nearest = {
              d,
              build: {
                nature: g.natures.includes(top.nature ?? '') ? top.nature : g.rep,
                points: pts,
                item: ig.items.some((x) => x.value === top.item) ? top.item : ig.rep,
              },
            }
          }
        }
      }
    // The strips' axes: a bar per value of the stat, over the nature effects it's drawn for (its nature given, its own;
    // worked out, one raising it and a neutral one, and one lowering it where the meta runs one). A build at an effect
    // its strip isn't drawn for is left out of it.
    const uniform = source === 'extremes' || !merged.size
    const axes = S.map((s) => {
      const effects = new Set<NatureEffect>()
      if (!work.nature) effects.add(effectOf(m.nature ?? NEUTRAL, s))
      else {
        effects.add('up').add('neutral')
        if (!uniform && [...merged.values()].some((sp) => sp.w > 0 && effectOf(sp.nature, s) === 'down'))
          effects.add('down')
      }
      return statAxis(base[s]!, s, effects)
    })
    /** A build's bar on a strip, by its stat's points and nature effect; -1 where the strip isn't drawn for it. */
    const barAt = (si: number, p: number, effect: NatureEffect) => {
      const axis = axes[si]!
      return axis.effects.includes(effect) ? valueOf(axis.stat, p, effect) - axis.from : -1
    }
    /**
    /**
     * The grids: with HP and a defense in play, HP against each defense (Def, SpD) its own group of stats, at every
     * point of each, the share of the rolls of the hits on them (and on HP alone) that fit; per group of items alike
     * and per nature by its effect on the defenses (those the meta runs; every one with no usage data), each with the
     * meta's spreads at it as dots and how likely it is given what was seen.
     */
    function* fitGrids(): Generator<unknown, FitGrids | null> {
      if (!hasHp || !work.points) return null
      const defs = comps.flatMap((stats, ci) =>
        stats.length === 1 && (stats[0] === 2 || stats[0] === 4) ? [{ st: stats[0], ci }] : [],
      )
      if (!defs.length) return null
      const R = MAX_POINTS + 1
      const keyOf = (n: string | null) => defs.map((d) => effectOf(n, d.st)).join()
      // The natures by their effect on the defenses, each its weight among the spreads.
      const opts = new Map<string, { gi: number; w: number }>()
      groupList.forEach((g, gi) => {
        const key = keyOf(g.rep)
        let w = uniform ? g.natures.length : 0
        if (!uniform) for (const sp of merged.values()) if (groupOf(sp.nature) === gi) w += sp.w
        const was = opts.get(key)
        if (was) was.w += w
        else opts.set(key, { gi, w })
      })
      const optList = [...opts.entries()].filter(([, o]) => o.w > 0).sort((x, y) => y[1].w - x[1].w)
      const totalW = optList.reduce((n, [, o]) => n + o.w, 0) || 1
      // How likely what was seen is at an item group and nature: its spreads' weight times their fit.
      const likeOf = (ii: number, key: string | null) => {
        let n = 0
        for (const sp of merged.values())
          if (key === null || keyOf(sp.nature) === key) n += sp.w * fitAt(groupOf(sp.nature), ii, sp.points)
        return n
      }
      const groupLike = clusters.map((c) => c.w * likeOf(c.ii, null))
      const allLike = groupLike.reduce((n, x) => n + x, 0)
      const groups: FitGridGroup[] = []
      for (let c = 0; c < clusters.length; c++) {
        const cl = clusters[c]!
        const natures: FitGridNature[] = []
        const likes = optList.map(([key]) => likeOf(cl.ii, key))
        const sumLike = likes.reduce((n, x) => n + x, 0)
        for (let k = 0; k < optList.length; k++) {
          const [key, o] = optList[k]!
          yield
          const grids = defs.map(({ st, ci }) => {
            const cells = new Float32Array(R * R)
            const of = [...hpPlans, ...compPlans[ci]!]
            const points = [...m.points]
            for (let hp = 0; hp < R; hp++) {
              points[0] = hp
              for (let p = 0; p < R; p++) {
                points[st] = p
                cells[hp * R + p] = fitAt(o.gi, cl.ii, points, of)
              }
            }
            return { stat: st, effect: effectOf(groupList[o.gi]!.rep, st), cells }
          })
          const dots = uniform
            ? []
            : [...merged.values()]
                .filter((sp) => keyOf(sp.nature) === key)
                .map((sp) => ({
                  points: sp.points,
                  w: sp.w,
                  nature: sp.nature,
                  likely: sp.w * fitAt(groupOf(sp.nature), cl.ii, sp.points),
                }))
          // Its nature worked out, the likeliest one of those alike to the defenses.
          const likeliest = work.nature && dots.length ? dots.reduce((x, y) => (y.likely > x.likely ? y : x)) : null
          natures.push({
            nature:
              (likeliest?.likely && likeliest.nature) ||
              (m.nature && groupList[o.gi]!.natures.includes(m.nature) ? m.nature : groupList[o.gi]!.rep),
            w: o.w / totalW,
            likely: uniform || !sumLike ? null : likes[k]! / sumLike,
            grids,
            dots,
          })
        }
        groups.push({
          items: cl.items,
          item: cl.item,
          likely: uniform || !allLike ? null : groupLike[c]! / allLike,
          natures,
        })
      }
      // The likeliest group first, then the most run.
      groups.sort((x, y) => (y.likely ?? 0) - (x.likely ?? 0))
      return { base: [...topBuild().points] as Points, groups }
    }
    /**
     * The strips: per item group and stat in play, at each of its values the share of the hits' rolls that fit,
     * averaged over what isn't known of it, its other stats' points and its nature, each weighted by how the meta runs
     * it (its spreads' share of each, taken apart), or alike with none to go by (every number of points, every nature);
     * builds past the points a set has left out. The rolls fitting are the product of each group of stats' (`comps`)
     * and HP's, so each group's options are summed by cost and put together within the points left. Each bar also
     * keeps its likeliest build (its weight times its fit), for its Use.
     */
    function* averagedCurves(): Generator<unknown, TheirCurveRow[]> {
      const R = MAX_POINTS + 1
      const groupW = groupList.map((g) => (uniform ? g.natures.length : 0))
      const ptsW = new Map(S.map((s) => [s, Array<number>(R).fill(uniform ? 1 : 0)]))
      if (!uniform)
        for (const sp of merged.values()) {
          groupW[groupOf(sp.nature)]! += sp.w
          for (const s of S) ptsW.get(s)![sp.points[s]!]! += sp.w
        }
      const placeOf = new Map(S.map((s, i) => [s, i]))
      // An option of a group: its points, cost, fit, its weight and, for its own stats' strips, its weight but theirs.
      type Opt = { pts: number[]; cost: number; fit: number; w: number; but: number[] }
      const out: TheirCurveRow[] = []
      for (const cl of clusters) {
        const ii = cl.ii
        const num = axes.map((a) => new Float64Array(barsOf(a)))
        const den = axes.map((a) => new Float64Array(barsOf(a)))
        const like = axes.map((a) => Array<{ score: number; build: Build } | null>(barsOf(a)).fill(null))
        for (let gi = 0; gi < groupList.length; gi++) {
          const wg = groupW[gi]!
          if (!wg) continue
          yield
          const g = groupList[gi]!
          const nature = m.nature && g.natures.includes(m.nature) ? m.nature : g.rep
          for (const hp of hasHp ? POINT_VALUES : [0]) {
            const wh = hasHp ? ptsW.get(0)![hp]! : 1
            const points = [...m.points]
            if (hasHp) points[0] = hp
            const hpFit = hpPlans.length ? fitAt(gi, ii, points, hpPlans) : 1
            const budget = TOTAL_POINTS - hp
            const opts: Opt[][] = comps.map((stats, ci) => {
              const list: Opt[] = []
              for (const pts of assignments(stats.map(() => POINT_VALUES))) {
                let cost = 0
                for (let k = 0; k < stats.length; k++) {
                  points[stats[k]!] = pts[k]!
                  cost += pts[k]!
                }
                if (cost > budget) continue
                const ws = stats.map((st, k) => ptsW.get(st)![pts[k]!]!)
                const w = ws.reduce((a, b) => a * b, 1)
                const but = ws.map((_, k) => ws.reduce((a, b, j) => (j === k ? a : a * b), 1))
                list.push({ pts: [...pts], cost, fit: fitAt(gi, ii, points, compPlans[ci]), w, but })
              }
              return list
            })
            // Every group but `skip` put together: its weight times its fit (`A`) and its weight (`B`), by cost, each
            // summed up to that cost.
            const conv = (skip: number) => {
              let A = new Float64Array(budget + 1)
              let B = new Float64Array(budget + 1)
              A[0] = 1
              B[0] = 1
              opts.forEach((list, ci) => {
                if (ci === skip) return
                const nA = new Float64Array(budget + 1)
                const nB = new Float64Array(budget + 1)
                for (let c = 0; c <= budget; c++) {
                  if (!B[c]) continue
                  for (const x of list) {
                    const nc = c + x.cost
                    if (nc > budget) continue
                    nA[nc] = nA[nc]! + A[c]! * x.w * x.fit
                    nB[nc] = nB[nc]! + B[c]! * x.w
                  }
                }
                A = nA
                B = nB
              })
              for (let c = 1; c <= budget; c++) {
                A[c] = A[c]! + A[c - 1]!
                B[c] = B[c]! + B[c - 1]!
              }
              return { A, B }
            }
            // The likeliest of every group but `skip` within `room` points, one group after another.
            const likeliest = (skip: number, room: number) => {
              const picks: (number[] | null)[] = comps.map(() => null)
              let score = 1
              for (let ci = 0; ci < comps.length; ci++) {
                if (ci === skip) continue
                let best: Opt | null = null
                for (const x of opts[ci]!) if (x.cost <= room && (!best || x.w * x.fit > best.w * best.fit)) best = x
                if (!best) return null
                picks[ci] = best.pts
                room -= best.cost
                score *= best.w * best.fit
              }
              return { picks, score }
            }
            const offer = (si: number, p: number, score: number, picks: (number[] | null)[]) => {
              if (!score || p < 0) return
              const was = like[si]![p]
              if (was && was.score >= score) return
              const pts = [...m.points] as Points
              if (hasHp) pts[0] = hp
              comps.forEach((stats, ci) => stats.forEach((st, k) => (pts[st] = picks[ci]![k]!)))
              like[si]![p] = { score, build: { nature, points: pts, item: cl.item } }
            }
            // HP's own strip: at this HP, the rest averaged.
            if (hasHp) {
              const { A, B } = conv(-1)
              const si = placeOf.get(0)!
              const bar = barAt(si, hp, 'neutral')
              num[si]![bar] = num[si]![bar]! + wg * hpFit * A[budget]!
              den[si]![bar] = den[si]![bar]! + wg * B[budget]!
              const l = likeliest(-1, budget)
              // Its own weight left out: every HP has its bar, run or not.
              if (l) offer(si, bar, wg * hpFit * l.score, l.picks)
            }
            // Each group's stats' strips: at each of its options, the other groups averaged within the points left.
            comps.forEach((stats, ci) => {
              const { A, B } = conv(ci)
              for (const x of opts[ci]!) {
                const room = budget - x.cost
                const l = likeliest(ci, room)
                stats.forEach((st, k) => {
                  const si = placeOf.get(st)!
                  // Its bar: the value its points give at the group's nature effect, if the strip's drawn for it.
                  const p = barAt(si, x.pts[k]!, effectOf(g.rep, st))
                  if (p < 0) return
                  num[si]![p] = num[si]![p]! + wg * wh * hpFit * x.but[k]! * x.fit * A[room]!
                  den[si]![p] = den[si]![p]! + wg * wh * x.but[k]! * B[room]!
                  if (l) {
                    const picks = [...l.picks]
                    picks[ci] = x.pts
                    // Its own weight left out (`but`): every number of its points has its bar, run or not.
                    offer(si, p, wg * wh * hpFit * x.but[k]! * x.fit * l.score, picks)
                  }
                })
              }
            })
          }
        }
        out.push({
          items: cl.items,
          curves: axes.map((axis, si) =>
            Array.from({ length: barsOf(axis) }, (_, p) => {
              const d = den[si]![p]!
              const l = like[si]![p]
              return d && l ? { ...l.build, points: l.build.points as Points, fit: num[si]![p]! / d } : null
            }),
          ),
        })
      }
      return out
    }

    const ranges: StatRange[] = S.filter((s) => lo.has(s)).map((s) => ({
      stat: s,
      from: lo.get(s)!,
      to: hi.get(s)!,
      effects: [...effects.get(s)!],
    }))

    // None of them fitting where something does, the nearest that does joins them, its item tried first.
    if (nearest && !rows.some((r) => r.fits.some((f) => f > 0))) {
      const b = nearest.build
      rows.push({ nature: b.nature, points: [...b.points] as Points, share: null, fits: rowFits(b), nearest: true })
    }
    const curveRows = yield* averagedCurves()
    const grids = yield* fitGrids()
    return table(rows, columnsOf, {
      ranges,
      chance,
      possible: ranges.length > 0,
      curves: curveRows,
      axes,
      shares: barShares(),
      grids,
    })

    /** Per strip and bar, the share of the meta's sets at its value (`ReverseResult.shares`). */
    function barShares(): (number | null)[][] {
      const total = [...merged.values()].reduce((n, sp) => n + sp.w, 0)
      return axes.map((axis) => {
        const at = Array<number | null>(barsOf(axis)).fill(null)
        if (!uniform && total)
          for (const sp of merged.values()) {
            const bar = valueOf(axis.stat, sp.points[axis.stat]!, effectOf(sp.nature, axis.stat)) - axis.from
            if (bar >= 0 && bar < at.length) at[bar] = (at[bar] ?? 0) + sp.w / total
          }
        return at
      })
    }
  }

  /** The table's columns, the items, those alike in every row merged, the most run first; and the result. */
  function table(
    rows: ReverseRow[],
    columnsOf: { ii: number; it: Weighted<ItemId | null>[number] }[],
    rest: Pick<ReverseResult, 'ranges' | 'chance' | 'possible'> & {
      curves?: TheirCurveRow[]
      axes?: StatAxis[]
      shares?: (number | null)[][]
      grids?: FitGrids | null
    },
  ): ReverseResult {
    const columns = mergeColumns(
      rows,
      columnsOf.map((c) => ({ items: [c.it.value], share: c.it.w })),
    )
    if (fixedItem) columns.forEach((c) => (c.share = null))
    return {
      stats: S,
      curves: null,
      axes: null,
      shares: null,
      grids: null,
      ...rest,
      rows,
      columns,
      itemsVary: !fixedItem,
      source,
    }
  }

  /** Its points given: a row per nature group at them, by the share of its spreads at each (none, as many as there
   * are), how likely what was seen was by them and its items. */
  function givenPoints(
    merged: Map<string, { nature: string | null; points: Points; w: number }>,
    columnsOf: { ii: number; it: Weighted<ItemId | null>[number] }[],
    rowFits: (b: { nature: string | null; points: readonly number[] }) => number[],
  ): ReverseResult {
    // At its extremes, its natures alike, none run more: no shares.
    const shares = groupList.map(() => 0)
    if (source !== 'extremes') for (const s of merged.values()) shares[groupOf(s.nature)]! += s.w
    const total = shares.reduce((n, x) => n + x, 0)
    const rows: ReverseRow[] = groupList.map((g, gi) => {
      const nature = m.nature && g.natures.includes(m.nature) ? m.nature : g.rep
      return { nature, points: [...m.points] as Points, share: total ? shares[gi]! / total : null, fits: [] }
    })
    for (const r of rows) r.fits = rowFits(r)
    const likes = rows.map((r) => r.fits.reduce((n, f, ci) => n + f * columnsOf[ci]!.it.w, 0))
    const chance = total ? likes.reduce((n, l, gi) => n + l * (shares[gi]! / total), 0) : null
    // The natures most run first; those with no sets after.
    const order = rows.map((_, i) => i).sort((x, y) => (rows[y]!.share ?? 0) - (rows[x]!.share ?? 0))
    return table(
      order.map((i) => rows[i]!),
      columnsOf,
      { ranges: [], chance, possible: likes.some((l) => l > 0) || rows.some((r) => r.fits.some((f) => f > 0)) },
    )
  }

  /** The build the nearest is measured from: its most common spread and item; at its extremes, the first, no points
   * at a neutral nature (the fewest that fit). */
  function topBuild(): Build {
    const s = [...theirSpreads].sort((x, y) => (y.share ?? 0) - (x.share ?? 0))[0]!
    const it = [...itemPrior].sort((x, y) => y.w - x.w)[0]?.value ?? m.item
    return { nature: s.nature, points: s.points, item: it }
  }

  return { total, steps: steps() }
}

/** Every assignment of points to stats, each from its own list (every number, or one given); the array yielded is
 * reused, so copied to be kept. */
function* assignments(lists: readonly (readonly number[])[]): Generator<number[]> {
  const n = lists.length
  const at = Array<number>(n).fill(0)
  const pts = lists.map((l) => l[0]!)
  if (!n) {
    yield pts
    return
  }
  for (;;) {
    yield pts
    let k = n - 1
    while (k >= 0 && at[k] === lists[k]!.length - 1) {
      at[k] = 0
      pts[k] = lists[k]![0]!
      k--
    }
    if (k < 0) return
    pts[k] = lists[k]![++at[k]!]!
  }
}

/** The stats in groups the hits tie together: two stats one hit hangs on are in one group. */
function components(stats: readonly number[], sets: readonly number[][]): number[][] {
  const parent = new Map(stats.map((s) => [s, s]))
  const find = (s: number): number => (parent.get(s) === s ? s : find(parent.get(s)!))
  for (const set of sets) for (const s of set.slice(1)) parent.set(find(s), find(set[0]!))
  const out = new Map<number, number[]>()
  for (const s of stats) {
    const r = find(s)
    out.set(r, [...(out.get(r) ?? []), s])
  }
  return [...out.values()]
}
