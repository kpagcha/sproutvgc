// The one on one: the two sides trading their hardest hits, played out turn by turn with every roll's chance, until one
// faints. The verdict, its chance, the turn by turn (`battleLog`) and the Meta tab's threat are all read off it, so none
// contradicts another. Counted: hazards and turns' ends as the calc has them (`turnEndOf`), Focus Sash and Sturdy, Sitrus
// and Oran Berries, recoil, Life Orb, draining and Shell Bell, what contact costs (Rough Skin, Rocky Helmet); what being
// hit does (Stamina, Spicy Spray, Weakness Policy, Disguise) and an item gone (Unburden); each move's changes to its user's
// stats, and when it can be used (`moves.battle.json`): Fake Out on the first turn alone, a recharge,
// a charge. Each turn a side uses its hardest hit as things stand. Every move hits, but one on a Pokémon away (Dig): left
// out are misses, what a move does to the other's stats (Icy Wind), and what `DUEL_LEFT_OUT` (`battleRules.ts`) lists. Each
// hit's damage is the calc's for how the two stand as it lands: their HP (Multiscale, Blaze, Eruption) and whether their
// items are gone (a Chople Berry eaten, what Knock Off took).

import { ability, condition, item, move, type AbilityId, type ItemId, type MoveId, type Ref } from '@/data/dex'
import EFFECTS from '@/data/generated/moves.battle.json'
import { MOVES } from '@/data/moves'
import { itemBound, POKEMON } from '@/data/pokemon'
import {
  abilityOf,
  accuracyOf,
  bestHit,
  BOOSTED,
  STAGE_MAX,
  STAGE_MIN,
  hardestHit,
  hit as hitOf,
  holdsOn,
  hpOf,
  hpShown,
  itemWorks,
  leadOf,
  breaks,
  grounded,
  isFixed,
  MAX_ATTACKED,
  moveCost,
  priorityOf,
  speedOf,
  turnEndOf,
  battlerOf,
  bladeOf,
  type TurnEnd,
  type Battlefield,
  type Boosted,
  type Boosts,
  type Fighter,
  type Hit,
  type HitOptions,
  type Lead,
} from '@/lib/damage'
import { chart } from '@/data/types'
import { stoneMega } from '@/lib/team'

type Key = 'a' | 'b'
const other = (k: Key): Key => (k === 'a' ? 'b' : 'a')

export interface OneOnOne {
  a: Hit | null
  b: Hit | null
  /** Who moves first: a priority move before one with less, else by Speed. */
  first: Lead
  /** The likelier winner; `tie` when it's down to the Speed tie, `even` when it's too close to call (`EVEN`), none when
   * neither knocks the other out within `TURNS`. */
  winner: Lead | 'even' | null
  /** Certain, whatever the rolls. */
  sure: boolean
  /** `a`'s chance to win it, 0 to 1: a half when neither can. */
  chance: number
  /** The first turn either may faint on. */
  turn: number | null
  /** The share of its HP each has left when it wins, on average: 0 when it can't. */
  left: Record<Key, number>
}
/** How far from a half a chance is still too close to call. */
export const EVEN = 0.05
/** The most turns played. */
const TURNS = 12
/** A chance too small to speak of, and a way it may stand too unlikely to follow. */
const NEGLIGIBLE = 1e-6
const DROPPED = 1e-9

/** What a side brings to it, worked out once. */
interface Corner {
  max: number
  start: number
  loss: number
  toxic: number
  /** What its turn's end is made of, for the turn by turn (`sourcesOf`). */
  sources: () => Source[]
  holds: Ref | null
  /** That's its item, so not once it's gone. */
  holdsByItem: boolean
  berry: { ref: Ref; heals: number } | null
  /** It has an item that can be taken or used up (not a Mega Stone). */
  loses: boolean
  /** What eating any berry heals it (Cheek Pouch). */
  pouch: number
  /** Hit to half its HP or less, its Special Attack rises (Berserk); once, though healed over half it could again. */
  rouses: boolean
  ability: Ref
  item: Ref | null
}
/** A side's move as it's used on a turn. */
interface Blow {
  hit: Hit
  /** Its hits as the two stand: its user's HP and the other's, and which items are gone. */
  at: (own: number, foe: number, ownGone: boolean, foeGone: boolean, roused: boolean) => Landing
  /** It takes the other's berry: gone, or eaten by it. */
  takes: 'removes' | 'eats' | null
  recoil: number
  drain: number
  bigRoot: boolean
  /** What it drains hurts it (the other's Liquid Ooze). */
  oozed: boolean
  own: number
  orb: number
  bell: boolean
  /** What each of its hits costs it by touching the other: its Rough Skin, its Rocky Helmet. */
  skin: number
  helmet: number
  /** Its user faints (Explosion), before the other: it can't win by it. */
  faints: boolean
  /** Its first hit only breaks the other's Disguise, which costs it this much. */
  busts: number
}

/** A move's hits as they land. */
interface Landing {
  /** Each of them: every damage and its chance. */
  strikes: [damage: number, chance: number][][]
  /** The other's berry softens it, and is eaten; its user's Gem strengthens it, and is used up. */
  softened: boolean
  spent: boolean
  /** The other's ability softens it at full HP; its user's strengthens it at low HP. */
  eased: boolean
  pinched: boolean
}

/** What a move does every time to the turns and its user's stats (`moveEffects` in `scripts/gen-data.ts`). */
interface Effect {
  boosts?: Partial<Record<Boosted, number>>
  turn?: 'first' | 'alternate' | 'recharge' | 'charge'
  skips?: string
  flinch?: boolean
  faints?: boolean
}
const effectOf = (m: MoveId): Effect => (EFFECTS as Partial<Record<string, Effect>>)[m] ?? {}
/** The moves whose user is out of reach as they charge, and those that reach it there. */
const AWAY: Partial<Record<string, readonly string[]>> = {
  dig: ['earthquake'],
  dive: ['surf', 'whirlpool'],
  fly: ['hurricane', 'thunder', 'gust', 'twister', 'smackdown'],
  bounce: ['hurricane', 'thunder', 'gust', 'twister', 'smackdown'],
  phantomforce: [],
}

const BERRIES: Partial<Record<string, (max: number) => number>> = {
  sitrusberry: (max) => Math.floor(max / 4),
  oranberry: () => 10,
}

function cornerOf(f: Fighter, foe: Fighter, field: Battlefield, foeHit: Hit | null): Corner {
  const { max, hp } = hpOf(f)
  const held = itemWorks(f, field) ? f.member.item : null
  const end = turnEndOf(foe, f, foeHit?.move ?? null, field)
  const heals = held && abilityOf(foe) !== 'unnerve' ? BERRIES[held]?.(max) : undefined
  const eaten = (n: number) =>
    n * (abilityOf(f) === 'ripen' ? 2 : 1) + (abilityOf(f) === 'cheekpouch' ? Math.floor(max / 3) : 0)
  const holds = holdsOn(f, foe, field)
  const it = f.member.item
  return {
    max,
    start: Math.max(1, hp - end.hazards),
    loss: end.loss,
    toxic: end.toxic,
    sources: () => sourcesOf(end, f, foe, foeHit?.move ?? null, max, field),
    holds,
    holdsByItem: holds?.kind === 'item',
    loses: !!it && !stoneMega(f.member) && !(f.member.pokemon && itemBound(f.member.pokemon)),
    pouch: abilityOf(f) === 'cheekpouch' ? Math.floor(max / 3) : 0,
    rouses: abilityOf(f) === 'berserk' && !!foeHit && !sheer(foe, foeHit.move),
    berry: heals ? { ref: item(held as ItemId), heals: eaten(heals) } : null,
    ability: ability(abilityOf(f) as AbilityId),
    item: it ? item(it) : null,
  }
}

/** With Sheer Force, a move loses its other effects: no change to its user's stats, no Life Orb nor Shell Bell. */
const sheer = (f: Fighter, m: MoveId) => abilityOf(f) === 'sheerforce' && MOVES[m].flags.includes('sheerforce')

/** A side with its stages changed, between the least and the most they can be. */
function staged(f: Fighter, by: Partial<Record<Boosted, number>>): Fighter {
  const boosts = [...f.boosts] as Boosts
  for (const [stat, n] of Object.entries(by) as [Boosted, number][]) {
    const i = BOOSTED.indexOf(stat)
    boosts[i] = Math.max(STAGE_MIN, Math.min(STAGE_MAX, boosts[i]! + n))
  }
  return { ...f, boosts }
}

/** Abilities softening a hit at full HP, and those strengthening their type's at a third of it or less. */
const FULL = new Set<string>(['multiscale', 'shadowshield', 'terashell'])
const PINCH: Partial<Record<string, string>> = { overgrow: 'grass', blaze: 'fire', torrent: 'water', swarm: 'bug' }
/** The moves whose power goes by their user's HP, in the steps it changes at, and those by the other's. */
const BY_OWN_HP: Partial<Record<string, number>> = {
  eruption: 150,
  waterspout: 150,
  dragonenergy: 150,
  reversal: 48,
  flail: 48,
}
const BY_FOE_HP = new Set<string>(['crushgrip', 'hardpress', 'wringout'])

/** A move's hits by how the two stand (`Blow.at`), asked of the calc once for each way that matters to it. */
function landingsOf(
  f: Fighter,
  foe: Fighter,
  hit: Hit,
  field: Battlefield,
  options: HitOptions | undefined,
): Blow['at'] {
  const m = hit.move
  const [mine, its] = [hpOf(f), hpOf(foe)]
  const [held, foeHeld] = [f.member.item, foe.member.item]
  const steps = BY_OWN_HP[m]
  const pinch = PINCH[abilityOf(f) ?? ''] === MOVES[m].type
  const full = FULL.has(abilityOf(foe) ?? '')
  // Without an item, a side hits or takes it as with one that does nothing to it: a berry that heals, or, hitting, any.
  const ownItem = !!held && (!held.endsWith('berry') || m === 'acrobatics')
  const foeItem = !!foeHeld && (!BERRIES[foeHeld] || m === 'knockoff')
  const softens = !!foeHeld?.endsWith('berry') && !BERRIES[foeHeld]
  const gem = !!held?.endsWith('gem')
  const without = (x: Fighter, hp: number, max: number, gone: boolean): Fighter => ({
    ...x,
    hp: (hp * 100) / max,
    member: gone ? { ...x.member, item: null } : x.member,
  })
  /** What of how they stand matters to it. */
  const keyOf = (own: number, there: number, ownGone: boolean, foeGone: boolean, roused: boolean) => {
    const ownStep = steps ? Math.floor((steps * own) / mine.max) : pinch ? Number(own * 3 <= mine.max) : 0
    const foeStep = BY_FOE_HP.has(m) ? there : full ? Number(there === its.max) : 0
    return `${ownStep} ${foeStep} ${ownGone} ${foeGone} ${roused}`
  }
  // As it was first worked out, so nothing's asked again for the most of them, which nothing changes.
  const hits = new Map<string, Hit | null>([[keyOf(mine.hp, its.hp, false, false, false), hit]])
  const ask = (own: number, there: number, ownGone: boolean, foeGone: boolean, roused: boolean) => {
    const key = keyOf(own, there, ownGone, foeGone, roused)
    let h = hits.get(key)
    if (h === undefined) {
      const x = without(roused ? staged(f, { spa: 1 }) : f, own, mine.max, ownGone)
      const y = without(foe, there, its.max, foeGone)
      hits.set(key, (h = hitOf(x, y, m, field, { ...options, lean: true })))
    }
    return { h, key }
  }
  const landings = new Map<string, Landing>()
  return (own, there, ownGoneNow, foeGoneNow, rousedNow) => {
    const ownGone = ownGoneNow && ownItem
    const foeGone = foeGoneNow && foeItem
    const roused = rousedNow && MOVES[m].category === 'special'
    const { h, key } = ask(own, there, ownGone, foeGone, roused)
    let l = landings.get(key)
    if (l) return l
    const than = (x: Hit | null) => (x?.max ?? 0) - (h?.max ?? 0)
    l = {
      strikes: h && !h.none ? (h.strikes ?? [h.rolls]).map(chancesOf) : [[[0, 1]]],
      softened: softens && !foeGone && than(ask(own, there, ownGone, true, roused).h) > 0,
      spent: gem && !ownGone && than(ask(own, there, true, foeGone, roused).h) < 0,
      eased: full && there === its.max && than(ask(own, there - 1, ownGone, foeGone, roused).h) > 0,
      pinched: pinch && own * 3 <= mine.max,
    }
    landings.set(key, l)
    return l
  }
}

function blowOf(f: Fighter, foe: Fighter, hit: Hit, field: Battlefield, options: HitOptions | undefined): Blow {
  const { max } = hpOf(f)
  const guard = abilityOf(f) === 'magicguard'
  const held = itemWorks(f, field) ? f.member.item : null
  const cost = moveCost(hit.move)
  const bare = sheer(f, hit.move)
  const kept = abilityOf(foe) === 'stickyhold'
  const touches = MOVES[hit.move].flags.includes('contact') && abilityOf(f) !== 'longreach' && !guard
  const helmet = foe.member.item === 'rockyhelmet' && itemWorks(foe, field)
  return {
    hit,
    at: landingsOf(f, foe, hit, field, options),
    takes: kept ? null : hit.move === 'knockoff' ? 'removes' : EATS.has(hit.move) ? 'eats' : null,
    recoil: guard || abilityOf(f) === 'rockhead' ? 0 : cost.recoil,
    drain: cost.drain,
    bigRoot: held === 'bigroot',
    oozed: abilityOf(foe) === 'liquidooze',
    own: guard ? 0 : Math.round(max * cost.own),
    orb: held === 'lifeorb' && !guard && !bare ? Math.max(1, Math.floor(max / 10)) : 0,
    bell: held === 'shellbell' && !bare,
    skin: touches && ['roughskin', 'ironbarbs'].includes(abilityOf(foe) ?? '') ? Math.max(1, Math.floor(max / 8)) : 0,
    helmet: touches && helmet ? Math.max(1, Math.floor(max / 6)) : 0,
    faints: !!effectOf(hit.move).faints,
    busts: 0,
  }
}
const EATS = new Set<MoveId>(['bugbite', 'pluck'] as MoveId[])

/** A part of what a turn's end does to a side's HP: what it's from, and how much (less than 0 for lost), or, bad
 * poison's, growing, none. */
interface Source {
  ref: Ref
  by: number | null
}
/** What a turn's end is made of, from the calc's words for it, each at the game's own share; none when they don't add up
 * to what the calc counts, so no wrong amount is ever told. */
function sourcesOf(
  end: TurnEnd,
  f: Fighter,
  foe: Fighter,
  foeMove: MoveId | null,
  max: number,
  field: Battlefield,
): Source[] {
  const out: Source[] = []
  const part = (n: number) => Math.floor(max / n)
  const own = ability(abilityOf(f) as AbilityId)
  const says = (words: string, ref: Ref, by: number | null) => {
    if (end.said.includes(words)) out.push({ ref, by })
  }
  says('sandstorm damage', condition('sandstorm'), -part(16))
  for (const words of ['Dry Skin damage', 'Solar Power damage']) says(words, own, -part(8))
  for (const words of ['Rain Dish recovery', 'Ice Body recovery']) says(words, own, part(16))
  for (const words of ['Dry Skin recovery', 'Poison Heal']) says(words, own, part(8))
  says('Leftovers recovery', item('leftovers' as ItemId), part(16))
  says('Grassy Terrain recovery', condition('grassyterrain'), part(16))
  says('Leech Seed damage', condition('leechseed'), -part(8))
  const drained = Math.floor(hpOf(foe).max / 8)
  const healed = f.member.item === 'bigroot' && itemWorks(f, field) ? Math.trunc((drained * 5324) / 4096) : drained
  says('Leech Seed recovery', condition('leechseed'), healed)
  says('Liquid Ooze damage', ability('liquidooze' as AbilityId), -healed)
  says(' poison damage', condition('psn'), -part(8))
  says('toxic damage', condition('tox'), null)
  says('burn damage', condition('brn'), -part(end.said.includes('reduced burn') ? 32 : 16))
  const soaked = POKEMON[battlerOf(f)!].types.some((x) => x === 'water' || x === 'steel')
  says('Salt Cure', move('saltcure' as MoveId), -part(soaked ? 8 : 16))
  if (foeMove)
    says('trapping damage', move(foeMove), -part(foe.member.item === 'bindingband' && itemWorks(foe, field) ? 6 : 8))
  return out.reduce((s, x) => s - (x.by ?? 0), 0) === end.loss ? out : []
}

function chancesOf(rolls: readonly number[]): [number, number][] {
  const by = new Map<number, number>()
  for (const x of rolls) by.set(x, (by.get(x) ?? 0) + 1 / rolls.length)
  return [...by]
}

/** Something that changed a Pokémon's HP, or kept it: what it is, how much of its whole HP (less than 0 for lost), least
 * and most, and how likely; or a stat's stages, by how many. */
export interface Note {
  what: Ref | 'recoil' | 'drain' | 'end' | { stat: Boosted }
  lo: number
  hi: number
  chance: number
  /** An item the other's move took from it. */
  taken?: boolean
}
/** A Pokémon after a step: its HP left, least and most, in whole percents, the chance it faints there, and why. */
export interface Result {
  who: Key
  lo: number
  hi: number
  faints: number
  notes: Note[]
  /** The most HP it could have before, in whole percents: what's past `hi` is what the step took. */
  was?: number
}
/** A step of a turn: a side's move and what it did to the other, and to its user where it did; or the turn's end. */
export interface LogStep {
  by: Key | null
  move: MoveId | null
  results: Result[]
  /** Its move's chance to hit, in percent, when it can miss: said, not played (every move hits). */
  accuracy?: number | null
  /** Why it does nothing this turn: it recharges, charges, flinched, or the other's out of reach. */
  idle?: Idle
}
export type Idle = 'recharges' | 'charges' | 'flinches' | 'misses'

/** Gathers a step as it's played: HP and notes, by how likely each. */
class Tally {
  private hp = new Map<Key, { lo: number; hi: number; out: number }>()
  private why = new Map<string, Note & { who: Key }>()
  /** How likely the step is come to. */
  reached = 0
  at(who: Key, hp: number, p: number) {
    const x = this.hp.get(who) ?? { lo: Infinity, hi: 0, out: 0 }
    x.lo = Math.min(x.lo, hp)
    x.hi = Math.max(x.hi, hp)
    if (hp <= 0) x.out += p
    this.hp.set(who, x)
  }
  note(who: Key, what: Note['what'], by: number, p: number, taken = false) {
    const key =
      who + (typeof what === 'string' ? what : 'stat' in what ? `stat ${what.stat}` : what.id) + (taken ? ' taken' : '')
    const x = this.why.get(key)
    if (!x) this.why.set(key, { who, what, lo: by, hi: by, chance: p, ...(taken && { taken }) })
    else {
      x.lo = Math.min(x.lo, by)
      x.hi = Math.max(x.hi, by)
      x.chance += p
    }
  }
  result(who: Key, max: number): Result {
    const x = this.hp.get(who)!
    const pct = (hp: number) => (hp <= 0 ? 0 : hpShown((hp * 100) / max))
    const whole = (hp: number) => Math.sign(hp) * Math.max(hp ? 1 : 0, Math.round((Math.abs(hp) * 100) / max))
    const share = (p: number) => (p > this.reached * (1 - NEGLIGIBLE) ? 1 : p / this.reached)
    return {
      who,
      lo: pct(x.lo),
      hi: pct(x.hi),
      faints: x.hi <= 0 ? 1 : Math.min(share(x.out), 1 - NEGLIGIBLE),
      notes: [...this.why.values()]
        .filter((n) => n.who === who)
        .map((n) => ({
          what: n.what,
          ...(typeof n.what === 'object' && 'stat' in n.what
            ? { lo: n.lo, hi: n.hi }
            : { lo: whole(n.lo), hi: whole(n.hi) }),
          chance: share(n.chance),
          ...(n.taken && { taken: true }),
        })),
    }
  }
  has(who: Key) {
    return [...this.why.values()].some((n) => n.who === who)
  }
}

/** The battle as it may stand: both's HP, whether each one's item is gone and whether each is roused (Berserk), in one
 * number, and its chance. */
type States = Map<number, number>
const SPAN = 2048
const pack = (a: number, b: number, gone: number) => (a * SPAN + b) * 16 + gone
const add = (m: States, key: number, p: number) => {
  if (p > DROPPED) m.set(key, (m.get(key) ?? 0) + p)
}

interface Played {
  /** Each one's chance to have won, and the first turn either may have fainted on. */
  a: number
  b: number
  /** The share of its HP each has left as it wins, by how likely it is to. */
  left: Record<Key, number>
  turn: number | null
}

/** What a side does on a turn: its move, or why it does nothing; and what that did to its own stats, and to the other's. */
interface Act {
  k: Key
  move: MoveId
  blow: Blow | null
  idle?: Idle
  accuracy?: number | null
  notes: Note[]
  foeNotes: Note[]
  /** Whose items it used up for sure (a White Herb, a Weakness Policy). */
  spends: Key[]
}
/** A turn: its acts in order and who's the faster at its end, by who's the faster at its start, which the items gone
 * (`gone`) may change; what it does to either at its end for sure (Speed Boost), and what a burn taken since costs. */
interface Turn {
  orders: { acts: Act[]; faster: Key }[]
  orderAt: (gone: number) => number
  ends: Record<Key, { notes: Note[]; burn: number }>
}
/** How the two stand, but for what hangs on the rolls. */
interface Standing {
  now: Record<Key, Fighter>
  /** Which stats and statuses these are: what's worked out at each is kept. */
  version: number
  last: Record<Key, MoveId | null>
  resting: Record<Key, boolean>
  charging: Record<Key, MoveId | null>
  /** An item still there to act: a White Herb, a Weakness Policy, a Choice item. */
  herb: Record<Key, boolean>
  policy: Record<Key, boolean>
  choice: Record<Key, boolean>
  /** Hit already: no longer at full HP, for Gale Wings. */
  hurt: Record<Key, boolean>
  disguised: Record<Key, boolean>
  /** The moves used that can't be again (Burn Up). */
  spent: Record<Key, MoveId | null>
}
const both = <T>(of: (k: Key) => T): Record<Key, T> => ({ a: of('a'), b: of('b') })
/** The moves that take their type off their user, so work once. */
const ONCE = new Set<string>(['burnup', 'doubleshock'])
/** Items changing Speed, which it loses with them. */
const SPEED_ITEMS = new Set<string>(['choicescarf', 'ironball'])
/** What being hit does to a side's stats, a hit, by its ability. */
function reaction(f: Fighter, m: MoveId): Partial<Record<Boosted, number>> | null {
  const { type, category } = MOVES[m]
  switch (abilityOf(f) as string | null) {
    case 'stamina':
      return { def: 1 }
    case 'weakarmor':
      return category === 'physical' ? { def: -1, spe: 2 } : null
    case 'justified':
      return type === 'dark' ? { atk: 1 } : null
    case 'rattled':
      return ['dark', 'bug', 'ghost'].includes(type) ? { spe: 1 } : null
    case 'thermalexchange':
      return type === 'fire' ? { atk: 1 } : null
    case 'watercompaction':
      return type === 'water' ? { def: 2 } : null
    default:
      return null
  }
}
/** Abilities keeping a burn off, and those keeping the other from lowering its stats. */
const UNBURNT = new Set<string>(['waterveil', 'waterbubble', 'thermalexchange', 'purifyingsalt', 'comatose'])
const STEADY = new Set<string>(['clearbody', 'whitesmoke', 'fullmetalbody'])

/** The turns as they come. Nothing in them hangs on the rolls but who's the faster: each side uses its hardest hit as both's
 * stats stand (`given`, at first), of the moves it can use then. A Speed tie goes to `tieTo`. */
function* turnsOf(
  sides: Record<Key, Fighter>,
  given: Record<Key, Hit | null>,
  field: Battlefield,
  tieTo: Key,
  options: boolean,
): Generator<Turn> {
  const held = both((k) => (itemWorks(sides[k], field) ? sides[k].member.item : null))
  let st: Standing = {
    now: { ...sides },
    version: 0,
    last: { a: null, b: null },
    resting: { a: false, b: false },
    charging: { a: null, b: null },
    herb: both((k) => held[k] === 'whiteherb'),
    policy: both((k) => held[k] === 'weaknesspolicy'),
    choice: both((k) => !!held[k]?.startsWith('choice')),
    hurt: { a: false, b: false },
    disguised: both((k) => abilityOf(sides[k]) === 'disguise' && !breaks(sides[other(k)])),
    spent: { a: null, b: null },
  }
  let versions = 0
  const hits = new Map<string, Hit | null>()
  const blows = new Map<Hit, Blow>()
  const leads = new Map<number, Key>()
  const hitWith = (x: Standing, k: Key, m: MoveId) => {
    if (!x.version && given[k]?.move === m) return given[k]
    const key = `${k} ${m} ${x.version}`
    let h = hits.get(key)
    if (h === undefined) {
      const opts = { ...(options && x.now[k].hitOpts?.[m]), lean: true }
      hits.set(key, (h = hitOf(x.now[k], x.now[other(k)], m, field, opts)))
    }
    return h
  }
  const blowWith = (x: Standing, k: Key, h: Hit) => {
    let b = blows.get(h)
    if (!b) {
      const opts = options ? x.now[k].hitOpts?.[h.move] : undefined
      blows.set(h, (b = blowOf(x.now[k], x.now[other(k)], h, field, opts)))
    }
    return b
  }
  const become = (x: Standing, k: Key, f: Partial<Fighter>) => {
    x.now = { ...x.now, [k]: { ...x.now[k], ...f } }
    x.version = ++versions
  }
  /** Changes a side's stages, its White Herb undoing the first drop. */
  const boost = (x: Standing, k: Key, by: Partial<Record<Boosted, number>>, notes: Note[], spends: Key[]) => {
    const f = x.now[k]
    const sign = abilityOf(f) === 'contrary' ? -1 : 1
    const next = staged(f, Object.fromEntries(Object.entries(by).map(([stat, n]) => [stat, n * sign])))
    const moved = next.boosts.map((n, i) => n - f.boosts[i]!)
    for (const [i, n] of moved.entries()) if (n) notes.push({ what: { stat: BOOSTED[i]! }, lo: n, hi: n, chance: 1 })
    let boosts = next.boosts
    if (x.herb[k] && moved.some((n) => n < 0)) {
      x.herb = { ...x.herb, [k]: false }
      spends.push(k)
      boosts = boosts.map((n) => Math.max(0, n)) as Boosts
      notes.push({ what: item('whiteherb' as ItemId), lo: 0, hi: 0, chance: 1 })
    }
    if (boosts.some((n, i) => n !== f.boosts[i])) become(x, k, { boosts })
  }
  /** What a side being hit does back, past the damage: to its own stats, and to whoever hit it. */
  const react = (x: Standing, act: Act, h: Hit) => {
    const { k, move: m } = act
    const foe = other(k)
    const it = x.now[foe]
    const own = reaction(it, m)
    if (own)
      boost(x, foe, Object.fromEntries(Object.entries(own).map(([s, n]) => [s, n * h.hits])), act.foeNotes, act.spends)
    if (x.policy[foe] && !isFixed(m) && strong(m, it)) {
      x.policy = { ...x.policy, [foe]: false }
      act.spends.push(foe)
      act.foeNotes.push({ what: item('weaknesspolicy' as ItemId), lo: 0, hi: 0, chance: 1 })
      boost(x, foe, { atk: 2, spa: 2 }, act.foeNotes, act.spends)
    }
    const by = abilityOf(it) as string | null
    if (by === 'electromorphosis' && !it.abilityOn) {
      act.foeNotes.push({ what: ability(by as AbilityId), lo: 0, hi: 0, chance: 1 })
      become(x, foe, { abilityOn: true })
    }
    const mine = abilityOf(x.now[k]) as string | null
    const touches = MOVES[m].flags.includes('contact') && mine !== 'longreach'
    if (touches && (by === 'gooey' || by === 'tanglinghair') && !STEADY.has(mine ?? ''))
      boost(x, k, { spe: -h.hits }, act.notes, act.spends)
    if (by === 'spicyspray' && !x.now[k].status && burns(x.now[k], field)) {
      act.notes.push({ what: condition('brn'), lo: 0, hi: 0, chance: 1 })
      become(x, k, { status: 'brn' })
    }
  }

  for (let n = 1; ; n++) {
    /** The turn with `faster` the faster, from how the two stand, and how they do after it. */
    const actsOf = (from: Standing, faster: Key): { acts: Act[]; after: Standing } => {
      const x: Standing = { ...from }
      const set = <F extends keyof Standing>(field: F, k: Key, value: unknown) => {
        x[field] = { ...(x[field] as object), [k]: value } as Standing[F]
      }
      const usable = (k: Key, m: MoveId) => {
        // A Choice item keeps it to the first move it used.
        if (x.choice[k] && x.last[k] && x.last[k] !== m) return false
        if (x.spent[k] === m) return false
        const { turn } = effectOf(m)
        return turn === 'first' ? n === 1 : turn === 'alternate' ? x.last[k] !== m : true
      }
      const pick = (k: Key): MoveId | null => {
        if (x.charging[k]) return x.charging[k]
        const g = given[k]
        // With no hit at first, it hasn't a move that does anything.
        if (!g) return null
        if (!x.version && !g.none && usable(k, g.move)) return g.move
        return bestOf(x.now[k].member.moves.map((m) => (m && usable(k, m) ? hitWith(x, k, m) : null)))?.move ?? null
      }
      const plan = both((k) => (x.resting[k] ? null : pick(k)))
      const priority = (k: Key) =>
        plan[k] ? priorityOf(x.hurt[k] ? { ...x.now[k], hp: 99 } : x.now[k], plan[k], field) : 0
      const by = priority('a') - priority('b')
      const first: Key = by ? (by > 0 ? 'a' : 'b') : faster
      const acts: Act[] = []
      let flinched: Key | null = null
      for (const k of [first, other(first)]) {
        const foe = other(k)
        const does = (move: MoveId, more: Partial<Act>) => {
          const act: Act = { k, move, blow: null, notes: [], foeNotes: [], spends: [], ...more }
          acts.push(act)
          return act
        }
        if (x.resting[k]) {
          set('resting', k, false)
          does(x.last[k]!, { idle: 'recharges' })
          continue
        }
        const m = plan[k]
        if (!m) continue
        if (flinched === k) {
          set('charging', k, null)
          does(m, { idle: 'flinches' })
          continue
        }
        // Aegislash is in its Blade Forme from its first attack on, and hit in it.
        const blade = bladeOf(x.now[k])
        const drawn = blade !== x.now[k]
        if (drawn) become(x, k, blade)
        const effect = effectOf(m)
        if (effect.turn === 'charge' && !x.charging[k] && effect.skips !== field.weather) {
          set('charging', k, m)
          does(m, { idle: 'charges' })
          continue
        }
        set('charging', k, null)
        set('last', k, m)
        const reach = x.charging[foe] && AWAY[x.charging[foe]]
        if (reach && !reach.includes(m) && ![x.now[k], x.now[foe]].some((f) => abilityOf(f) === 'noguard')) {
          does(m, { idle: 'misses' })
          continue
        }
        const h = hitWith(x, k, m)
        if (!h || h.none) continue
        const blow = blowWith(x, k, h)
        const act = does(m, {
          blow: x.disguised[foe] ? { ...blow, busts: Math.floor(hpOf(sides[foe]).max / 8) } : blow,
          accuracy: accuracyOf(x.now[k], x.now[foe], m, field, k !== first),
        })
        if (drawn) act.notes.push({ what: ability('stancechange' as AbilityId), lo: 0, hi: 0, chance: 1 })
        set('disguised', foe, false)
        set('resting', k, effect.turn === 'recharge')
        set('hurt', foe, true)
        if (ONCE.has(m)) set('spent', k, m)
        // Rage Fist grows with each hit taken.
        const { attacked, member } = x.now[foe]
        if (member.moves.includes('ragefist' as MoveId) && attacked < MAX_ATTACKED)
          become(x, foe, { attacked: Math.min(MAX_ATTACKED, attacked + h.hits) })
        const steady = ['innerfocus', 'shielddust'].includes(abilityOf(x.now[foe]) ?? '')
        if (effect.flinch && !sheer(x.now[k], m) && !steady) flinched = foe
        // Electromorphosis's charge goes with the Electric move it's for.
        if (abilityOf(x.now[k]) === 'electromorphosis' && MOVES[m].type === 'electric' && x.now[k].abilityOn)
          become(x, k, { abilityOn: false })
        react(x, act, h)
        // What it knocks off does nothing from then on.
        if (blow.takes === 'removes')
          for (const what of ['herb', 'policy', 'choice'] as const) if (x[what][foe]) set(what, foe, false)
        if (effect.boosts && !sheer(x.now[k], m)) boost(x, k, effect.boosts, act.notes, act.spends)
      }
      return { acts, after: x }
    }

    // Who's the faster, by whose item is gone: a Choice Scarf with it, Unburden without it.
    const start = st
    const fasterAt = (gone: number): Key => {
      const key = start.version * 4 + gone
      let faster = leads.get(key)
      if (faster) return faster
      const as = (k: Key) => {
        const f = start.now[k]
        if (!(gone & bit(k))) return f
        const abilityOn = f.abilityOn || (abilityOf(f) as string) === 'unburden'
        return { ...f, abilityOn, member: { ...f.member, item: null } }
      }
      const lead = leadOf(speedOf(as('a'), field) ?? 0, speedOf(as('b'), field) ?? 0, field)
      leads.set(key, (faster = lead === 'tie' ? tieTo : lead))
      return faster
    }
    let mask = 0
    for (const k of ['a', 'b'] as const) {
      const it = sides[k].member.item
      if (it && (SPEED_ITEMS.has(it) || (abilityOf(sides[k]) as string) === 'unburden')) mask |= bit(k)
    }
    const fasters = mask ? [0, 1, 2, 3].map((gone) => fasterAt(gone & mask)) : [fasterAt(0)]
    const orders = [...new Set(fasters)].map((faster) => ({ faster, ...actsOf(start, faster) }))
    // Either order leaves the two the same.
    const x: Standing = { ...orders[0]!.after }
    const ends = both((k): Turn['ends'][Key] => {
      const f = x.now[k]
      const notes: Note[] = []
      if (abilityOf(f) === 'speedboost') boost(x, k, { spe: 1 }, notes, [])
      const burnt = f.status === 'brn' && sides[k].status !== 'brn' && abilityOf(f) !== 'magicguard'
      const burn = burnt ? Math.max(1, Math.floor(hpOf(sides[k]).max / (abilityOf(f) === 'heatproof' ? 32 : 16))) : 0
      return { notes, burn }
    })
    st = x
    yield { orders, orderAt: (gone) => (mask ? orders.findIndex((o) => o.faster === fasters[gone & 3]) : 0), ends }
  }
}
/** Whether a move's type is strong against a side. */
const strong = (m: MoveId, f: Fighter) =>
  POKEMON[battlerOf(f)!].types.reduce((x, type) => x * chart(MOVES[m].type, type), 1) > 1
/** Whether a side can be burned. */
const burns = (f: Fighter, field: Battlefield) =>
  !POKEMON[battlerOf(f)!].types.includes('fire') &&
  !UNBURNT.has(abilityOf(f) ?? '') &&
  !(field.terrain === 'Misty' && grounded(f, field))
/** The hardest of a side's hits, one that faints its user only when it has no other. */
const bestOf = (hits: readonly (Hit | null)[]) =>
  bestHit(hits.filter((h) => h && !effectOf(h.move).faints)) ?? bestHit(hits)

/** Plays it out over `script`'s turns, telling each step to `tell`, which stops it by returning false. */
function play(
  corners: Record<Key, Corner>,
  script: Iterable<Turn>,
  turns: number,
  tell?: (turn: number, step: LogStep) => boolean,
): Played {
  const won: Played = { a: 0, b: 0, left: { a: 0, b: 0 }, turn: null }
  let n = 0
  const wins = (k: Key, p: number, at: number) => {
    won[k] += p
    won.left[k] += at / corners[k].max
    if (p > 0) won.turn ??= n
  }
  let states: States = new Map([[pack(corners.a.start, corners.b.start, 0), 1]])

  for (const { orders, orderAt, ends } of script) {
    if (++n > turns) break
    // Each way it may stand goes by its own order, the two together again at the turn's end; told as one, in the order
    // most of them have.
    const groups = orders.length > 1 ? orders.map((): States => new Map()) : [states]
    if (orders.length > 1) for (const [key, p] of states) groups[orderAt(key % 16)]!.set(key, p)
    const told = tell && { a: new Tally(), b: new Tally(), end: new Tally() }
    const main = groups.reduce((best, g, i) => (sum(g) > sum(groups[best]!) ? i : best), 0)
    const next: States = new Map()
    for (const [i, { acts, faster }] of orders.entries()) {
      let now = groups[i]!
      for (const { k, blow, spends } of acts) {
        if (!blow || !now.size) continue
        if (told) told[k].reached += sum(now)
        now = strike(now, k, corners[k], blow, corners[other(k)], told?.[k], wins)
        const used = spends.reduce((bits, x) => bits | bit(x), 0)
        if (used) now = marked(now, used)
      }
      endTurn(now, next, corners, n, faster, ends, told?.end, wins)
    }
    states = next
    if (tell && told) {
      const { acts, faster } = orders[main]!
      for (const { k, move: used, blow, idle, accuracy, notes, foeNotes } of acts) {
        if (!blow) {
          if (!tell(n, { by: k, move: used, results: [], idle })) return won
          continue
        }
        const tally = told[k]
        if (tally.reached < NEGLIGIBLE) return won
        const foe = other(k)
        const hit = tally.result(foe, corners[foe].max)
        // What it did to either's stats matters no more once the other's down.
        const [own, its] = hit.faints < 1 ? [notes, foeNotes] : [[], []]
        const results = [{ ...hit, notes: [...hit.notes, ...its] }]
        if (tally.has(k) || own.length || blow.faints) {
          const mine = tally.result(k, corners[k].max)
          results.push({ ...mine, notes: [...mine.notes, ...own] })
        }
        if (!tell(n, { by: k, move: used, results, accuracy })) return won
      }
      if (told.end.reached < NEGLIGIBLE) return won
      const results = [faster, other(faster)]
        .filter((k) => told.end.has(k) || ends[k].notes.length)
        .map((k) => {
          const end = told.end.result(k, corners[k].max)
          return { ...end, notes: [...end.notes, ...ends[k].notes] }
        })
      if (results.length && !tell(n, { by: null, move: null, results })) return won
    }
    if (sum(states) < NEGLIGIBLE) return won
  }
  return won
}
const marked = (states: States, bits: number) => {
  const out: States = new Map()
  for (const [key, p] of states) add(out, key - (key % 16) + ((key % 16) | bits), p)
  return out
}

/** The end of turn `n`: what it takes from each or heals, the faster first, on every way it may stand, into `next`. */
function endTurn(
  states: States,
  next: States,
  corners: Record<Key, Corner>,
  n: number,
  faster: Key,
  ends: Turn['ends'],
  tally: Tally | undefined,
  wins: (k: Key, p: number, at: number) => void,
) {
  if (tally) tally.reached += sum(states)
  const order = [faster, other(faster)] as const
  const takes = { a: 0, b: 0 }
  const told: Record<Key, Source[]> = { a: [], b: [] }
  for (const k of order) {
    const c = corners[k]
    const toxic = c.toxic ? Math.floor(((c.toxic + n - 1) * c.max) / 16) : 0
    takes[k] = c.loss + toxic + ends[k].burn
    if (!tally) continue
    told[k] = c.sources().map((x) => ({ ...x, by: x.by ?? -toxic }))
    if (ends[k].burn) told[k].push({ ref: condition('brn'), by: -ends[k].burn })
  }
  // Two that cancel out (sand and Leftovers) are still told.
  const touched = both((k) => takes[k] !== 0 || told[k].length > 1)
  if (!touched.a && !touched.b && !tally) {
    for (const [key, p] of states) add(next, key, p)
    return
  }
  for (const [key, p] of states) {
    const s = unpack(key)
    let out: Key | null = null
    for (const k of order) {
      if (!out && touched[k]) {
        const c = corners[k]
        const was = s[k]
        s[k] = Math.max(0, Math.min(c.max, was - takes[k]))
        // One source by what it did, so nothing past full HP; more, each by its own share.
        if (tally && told[k].length > 1) for (const x of told[k]) tally.note(k, x.ref, x.by!, p)
        else if (s[k] !== was) tally?.note(k, told[k][0]?.ref ?? 'end', s[k] - was, p)
        if (s[k] <= 0) out = k
        else eat(s, k, c, p, tally)
      }
      tally?.at(k, s[k], p)
    }
    if (out) wins(other(out), p, p * s[other(out)])
    else add(next, pack(s.a, s.b, s.gone), p)
  }
}

interface State {
  a: number
  b: number
  gone: number
}
const unpack = (key: number): State => {
  const hp = Math.floor(key / 16)
  return { a: Math.floor(hp / SPAN), b: hp % SPAN, gone: key % 16 }
}
const bit = (k: Key) => (k === 'a' ? 1 : 2)
/** The bit for one being roused, by the bit for its item. */
const ROUSED = 4
const sum = (m: States) => {
  let p = 0
  for (const x of m.values()) p += x
  return p
}
/** Its berry, eaten at half its HP or less. */
function eat(s: State, k: Key, c: Corner, p: number, tally?: Tally) {
  if (!c.berry || s.gone & bit(k) || s[k] <= 0 || s[k] * 2 > c.max) return
  const was = s[k]
  s[k] = Math.min(c.max, was + c.berry.heals)
  s.gone |= bit(k)
  tally?.note(k, c.berry.ref, s[k] - was, p)
}

/** Damage a hit does to what's left of the other, and whether something held it at 1 HP. */
function dealtBy(me: Blow, it: Corner, roll: number, hp: number, own: number, gone: boolean): number {
  const move = me.hit.move
  const d = move === 'superfang' ? Math.max(1, Math.floor(hp / 2)) : move === 'endeavor' ? Math.max(0, hp - own) : roll
  if (d < hp) return d
  return hp === it.max && it.holds && !(gone && it.holdsByItem) ? hp - 1 : hp
}
/** What a hit drains for its user, as it lands (less than 0 off a Liquid Ooze). */
function drainOf(me: Blow, dealt: number, itemGone: boolean): number {
  if (!dealt || !me.drain) return 0
  const back = Math.max(1, Math.round(dealt * me.drain))
  const whole = me.bigRoot && !itemGone ? Math.trunc((back * 5324) / 4096) : back
  return me.oozed ? -whole : whole
}
/** What a move takes from its user once it's over, by all it dealt: its recoil. */
const recoilOf = (me: Blow, dealt: number) => (dealt && me.recoil ? Math.max(1, Math.round(dealt * me.recoil)) : 0)

/** What using a move does to its user's HP, by the damage it did, for one hitting `times` over: what it loses (less than 0
 * when it heals), Life Orb's apart, as whether it would take it if held (`orb`), and whether it faints by it (Explosion).
 * As a strike has it, but for what being this low would stop. */
export function attackCost(
  f: Fighter,
  foe: Fighter,
  h: Hit,
  dealt: number,
  field: Battlefield,
  options?: HitOptions,
): { lost: number; orb: boolean; faints: boolean } {
  const blow = blowOf(f, foe, h, field, options)
  if (!dealt) return { lost: blow.own, orb: false, faints: blow.faints }
  const lands = blow.at(hpOf(f).hp, hpOf(foe).hp, false, false, false).strikes.length
  const lost =
    lands * (blow.skin + blow.helmet) +
    recoilOf(blow, dealt) +
    blow.own -
    drainOf(blow, dealt, false) -
    (blow.bell ? Math.floor(dealt / 8) : 0)
  const orb = itemWorks(f, field) && abilityOf(f) !== 'magicguard' && !sheer(f, h.move)
  return { lost, orb, faints: blow.faints }
}

/** `strike` for a move hitting once, with nothing to tell: the most of them by far, so with nothing made along the way. */
function strikeOnce(
  states: States,
  k: Key,
  me: Corner,
  blow: Blow,
  it: Corner,
  wins: (k: Key, p: number, at: number) => void,
): States {
  const next: States = new Map()
  const mine = bit(k)
  const its = bit(other(k))
  const isA = k === 'a'
  // How likely each is to win by it, and that by the HP they'd have left.
  let won = 0
  let wonAt = 0
  let lost = 0
  let lostAt = 0
  for (const [key, p0] of states) {
    const both = Math.floor(key / 16)
    const x = Math.floor(both / SPAN)
    const y = both % SPAN
    const bits = key % 16
    const spare = !(bits & mine)
    const land = blow.at(isA ? x : y, isA ? y : x, !spare, !!(bits & its), !!(bits & (mine * ROUSED)))
    for (const [roll, q] of land.strikes[0]!) {
      const p = p0 * q
      let gone = bits
      if (land.spent) gone |= mine
      let own = isA ? x : y
      let hp = isA ? y : x
      const was = hp
      const dealt = blow.busts ? 0 : dealtBy(blow, it, roll, hp, own, !!(bits & its))
      if (it.holdsByItem && dealt === hp - 1 && roll >= hp && hp === it.max) gone |= its
      hp -= dealt + blow.busts
      if (blow.faints) {
        lost += p
        lostAt += p * Math.max(0, hp)
        continue
      }
      const standing = hp > 0
      if (standing && it.rouses && was * 2 > it.max && hp * 2 <= it.max) gone |= its * ROUSED
      let ate = false
      const helmet = bits & its ? 0 : blow.helmet
      if (standing && land.softened && !blow.busts) {
        gone |= its
        hp = Math.min(it.max, hp + it.pouch)
      }
      if (standing && it.loses && blow.takes && !(gone & its)) {
        if (blow.takes === 'removes' || it.berry) gone |= its
        ate = blow.takes === 'eats' && !!it.berry
      }
      if (standing && it.berry && !(gone & its) && hp * 2 <= it.max) {
        hp = Math.min(it.max, hp + it.berry.heals)
        gone |= its
      }
      // Drained and hurt as it lands, the rest once it's over.
      own = Math.min(me.max, own + drainOf(blow, dealt, !spare))
      if (dealt) own -= blow.skin + helmet
      if (own > 0) own -= recoilOf(blow, dealt)
      if (own > 0) own -= blow.own
      if (own > 0 && blow.bell && spare) own = Math.min(me.max, own + Math.floor(dealt / 8))
      if (own > 0 && ate) own = Math.min(me.max, own + it.berry!.heals)
      if (own > 0 && spare) own -= blow.orb
      if (!standing) {
        won += p
        wonAt += p * Math.max(0, own)
        continue
      }
      if (own <= 0) {
        lost += p
        lostAt += p * hp
        continue
      }
      if (me.berry && !(gone & mine) && own * 2 <= me.max) {
        own = Math.min(me.max, own + me.berry.heals)
        gone |= mine
      }
      add(next, isA ? pack(own, hp, gone) : pack(hp, own, gone), p)
    }
  }
  if (won) wins(k, won, wonAt)
  if (lost) wins(other(k), lost, lostAt)
  return next
}

/** A way a move may be going, hit by hit. */
interface Way {
  s: State
  p: number
  dealt: number
  drained: number
  skin: number
  helmet: number
  held: boolean
  ate: boolean
  /** The other's item was taken. */
  took: boolean
}

/** One side's move, each of its hits in turn, on every way the battle may stand; the ways left with both standing. */
function strike(
  states: States,
  k: Key,
  me: Corner,
  blow: Blow,
  it: Corner,
  tally: Tally | undefined,
  wins: (k: Key, p: number, at: number) => void,
): States {
  if (!tally && blow.hit.hits <= 1 && !blow.hit.strikes) return strikeOnce(states, k, me, blow, it, wins)
  const foe = other(k)
  const next: States = new Map()
  for (const [key, p0] of states) {
    // What its hits have done to its user so far, as they land: drained, and hurt by touching the other. `dealt` is their
    // damage in all, kept where something goes by it once the move's over.
    let open: Way[] = [
      { s: unpack(key), p: p0, dealt: 0, drained: 0, skin: 0, helmet: 0, held: false, ate: false, took: false },
    ]
    const done: Way[] = []
    const from = unpack(key)
    const spare = !(from.gone & bit(k))
    const land = blow.at(from[k], from[foe], !spare, !!(from.gone & bit(foe)), !!(from.gone & (bit(k) * ROUSED)))
    if (land.spent) open[0]!.s.gone |= bit(k)
    const byDealt = blow.bell || blow.recoil > 0
    for (const [i, rolls] of land.strikes.entries()) {
      const merged = new Map<string, Way>()
      for (const o of open)
        for (const [roll, q] of rolls) {
          const s = { ...o.s }
          const hp = s[foe]
          const busts = i === 0 ? blow.busts : 0
          const dealt = busts ? 0 : dealtBy(blow, it, roll, hp, s[k], !!(s.gone & bit(foe)))
          // Held at 1 HP: short of what would have knocked it out.
          const held = !!it.holds && hp === it.max && dealt === hp - 1 && roll >= hp
          s[foe] = Math.max(0, hp - dealt - busts)
          const helmet = dealt && !(s.gone & bit(foe)) ? blow.helmet : 0
          if (held && it.holdsByItem) s.gone |= bit(foe)
          if (i === 0 && land.softened && !busts) {
            s.gone |= bit(foe)
            if (s[foe] > 0) s[foe] = Math.min(it.max, s[foe] + it.pouch)
          }
          const p = o.p * q
          const x: Way = { ...o, s, p, held: o.held || held }
          if (byDealt) x.dealt += dealt
          // Its HP as it goes: what it drains no further than its whole HP, then what touching the other costs.
          const was = s[k]
          s[k] = Math.max(0, Math.min(me.max, was + drainOf(blow, dealt, !spare)))
          x.drained += s[k] - was
          for (const [by, cost] of [
            ['skin', dealt ? blow.skin : 0],
            ['helmet', helmet],
          ] as const) {
            const lost = Math.min(s[k], cost)
            s[k] -= lost
            x[by] += lost
          }
          if (s[foe] <= 0) {
            done.push(x)
            continue
          }
          // A move taking its berry does before it's eaten, on its last hit.
          if (i === land.strikes.length - 1 && blow.takes && it.loses && !(s.gone & bit(foe))) {
            if (blow.takes === 'removes' || it.berry) s.gone |= bit(foe)
            x.took = !!(s.gone & bit(foe))
            x.ate = blow.takes === 'eats' && !!it.berry
          }
          eat(s, foe, it, p, tally)
          // Down by touching the other, it hits no more.
          if (s[k] <= 0) {
            done.push(x)
            continue
          }
          const id = `${s.a},${s.b},${s.gone},${x.dealt},${x.drained},${x.skin},${x.helmet},${x.held},${x.ate},${x.took}`
          const same = merged.get(id)
          if (same) same.p += p
          else merged.set(id, x)
        }
      open = [...merged.values()]
    }
    for (const x of [...done, ...open]) {
      const { s, p } = x
      const standing = s[foe] > 0
      if (x.held && it.holds) tally?.note(foe, it.holds, 0, p)
      // Roused by the move as a whole, a berry eaten along the way or not.
      const low = s[foe] * 2 <= it.max || (s.gone & bit(foe) && !(from.gone & bit(foe)) && !!it.berry && !x.took)
      if (it.rouses && standing && from[foe] * 2 > it.max && low && !(s.gone & (bit(foe) * ROUSED))) {
        s.gone |= bit(foe) * ROUSED
        tally?.note(foe, { stat: 'spa' }, 1, p)
      }
      if (blow.busts) tally?.note(foe, it.ability, -blow.busts, p)
      if (land.eased && !blow.busts) tally?.note(foe, it.ability, 0, p)
      if (land.softened && !blow.busts) tally?.note(foe, it.item!, 0, p)
      if (x.took) tally?.note(foe, it.item!, 0, p, true)
      if (land.pinched) tally?.note(k, me.ability, 0, p)
      if (land.spent) tally?.note(k, me.item!, 0, p)
      tally?.at(foe, s[foe], p)
      // Then what it cost its user: a target already down, it has won whatever it takes.
      const change = (by: number, what: Parameters<Tally['note']>[1]) => {
        const was = s[k]
        if (was <= 0) return
        s[k] = Math.max(0, Math.min(me.max, was + by))
        if (s[k] !== was) tally?.note(k, what, s[k] - was, p)
      }
      if (blow.faints) s[k] = 0
      if (x.drained) tally?.note(k, blow.oozed ? ability('liquidooze' as AbilityId) : 'drain', x.drained, p)
      if (x.skin) tally?.note(k, it.ability, -x.skin, p)
      if (x.helmet) tally?.note(k, item('rockyhelmet' as ItemId), -x.helmet, p)
      if (blow.recoil) change(-recoilOf(blow, x.dealt), 'recoil')
      if (blow.own) change(-blow.own, 'recoil')
      if (blow.bell && spare) change(Math.floor(x.dealt / 8), item('shellbell' as ItemId))
      if (x.ate && it.berry) change(it.berry.heals, it.berry.ref)
      if (blow.orb && spare) change(-blow.orb, item('lifeorb' as ItemId))
      if (s[k] > 0) eat(s, k, me, p, tally)
      tally?.at(k, s[k], p)
      if (blow.faints) wins(foe, p, p * s[foe])
      else if (!standing) wins(k, p, p * s[k])
      else if (s[k] <= 0) wins(foe, p, p * s[foe])
      else add(next, pack(s.a, s.b, s.gone), p)
    }
  }
  return next
}

const cornersOf = (a: Fighter, b: Fighter, field: Battlefield, ha: Hit | null, hb: Hit | null) => ({
  a: cornerOf(a, b, field, hb),
  b: cornerOf(b, a, field, ha),
})

export function oneOnOne(a: Fighter, b: Fighter, field: Battlefield): OneOnOne | null {
  const sa = speedOf(a, field)
  const sb = speedOf(b, field)
  if (sa === null || sb === null) return null
  return duelOf(a, b, field, hardestHit(a, b, field), hardestHit(b, a, field), sa, sb, true)
}
/** `oneOnOne` from each side's hardest hit and Speed already worked out; its moves at the options set on them, if `options`. */
export function duelOf(
  a: Fighter,
  b: Fighter,
  field: Battlefield,
  ha: Hit | null,
  hb: Hit | null,
  sa: number,
  sb: number,
  options = false,
): OneOnOne {
  // A move that faints its user wins nothing: its next best, if it has one.
  const spared = (x: Fighter, y: Fighter, h: Hit | null) =>
    h && effectOf(h.move).faints
      ? bestOf(x.member.moves.map((m) => m && hitOf(x, y, m, field, options ? x.hitOpts?.[m] : undefined)))
      : h
  ha = spared(a, b, ha)
  hb = spared(b, a, hb)
  const pa = ha ? priorityOf(a, ha.move, field) : 0
  const pb = hb ? priorityOf(b, hb.move, field) : 0
  const lead = leadOf(sa, sb, field)
  const first: Lead = pa !== pb ? (pa > pb ? 'a' : 'b') : lead
  const base = { a: ha, b: hb, first }
  const corners = cornersOf(a, b, field, ha, hb)
  const at = (k: Key) => play(corners, turnsOf({ a, b }, { a: ha, b: hb }, field, k, options), TURNS)
  const runs = first === 'tie' ? [at('a'), at('b')] : [at(first)]
  const all = (f: (r: Played) => number) => runs.reduce((s, r) => s + f(r), 0) / runs.length
  const decided = all((r) => r.a + r.b)
  const turn = Math.min(...runs.map((r) => r.turn ?? Infinity))
  const share = (r: Played) => (r.a + r.b ? r.a / (r.a + r.b) : 0.5)
  if (decided < 0.5) return { ...base, winner: null, sure: false, chance: 0.5, turn: null, left: { a: 0, b: 0 } }
  const chance = all(share)
  const left = both((k) => {
    const p = all((r) => r[k])
    return p ? all((r) => r.left[k]) / p : 0
  })
  const over = { ...base, turn, left }
  const certain = decided > 1 - NEGLIGIBLE
  if (certain && chance > 1 - NEGLIGIBLE) return { ...over, winner: 'a', sure: true, chance: 1 }
  if (certain && chance < NEGLIGIBLE) return { ...over, winner: 'b', sure: true, chance: 0 }
  const down = runs.length === 2 && share(runs[0]!) > 0.9 && share(runs[1]!) < 0.1
  const winner = down ? 'tie' : Math.abs(chance - 0.5) <= EVEN ? 'even' : chance > 0.5 ? 'a' : 'b'
  return { ...over, winner, sure: false, chance }
}

/** The most turns told. */
export const LOG_TURNS = 4

/** The one on one turn by turn, each turn its steps: up to a faint that's certain, or `LOG_TURNS`. Past a faint that may
 * not come it goes on as if it hadn't, but stops short of one that would surely be the likelier winner's. */
export function battleLog(a: Fighter, b: Fighter, field: Battlefield, duel: OneOnOne): LogStep[][] {
  const log: LogStep[][] = []
  if (speedOf(a, field) === null || speedOf(b, field) === null) return log
  // On a Speed tie, the winner second: it wins even so.
  const first = duel.first !== 'tie' ? duel.first : duel.winner === 'a' ? 'b' : 'a'
  const corners = cornersOf(a, b, field, duel.a, duel.b)
  const most = both((k) => hpShown((corners[k].start * 100) / corners[k].max))
  let tied = false
  const script = turnsOf({ a, b }, { a: duel.a, b: duel.b }, field, first, true)
  play(corners, script, LOG_TURNS, (turn, step) => {
    // Down to the Speed tie, it ends with the turn of the first faint: whoever moves first wins.
    if (tied && turn > log.length) return false
    // Unless the other may faint first, by the move it falls to itself (Steel Beam).
    if (
      step.results.some((r) => r.who === duel.winner && r.faints >= 1) &&
      !step.results.some((r) => r.who !== duel.winner && r.faints)
    )
      return false
    for (const r of step.results) {
      r.was = most[r.who]
      most[r.who] = r.hi
    }
    while (log.length < turn) log.push([])
    log[turn - 1]!.push(step)
    if (duel.winner === 'tie') {
      tied ||= step.results.some((r) => r.faints)
      return true
    }
    return !step.results.some((r) => r.faints >= 1)
  })
  return log
}
