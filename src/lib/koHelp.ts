// What would make a move a sure one-hit knockout: the smallest changes to its user's set or to the battle that get it
// there, for the damage tab's unfolded moves (`KoHelp`). One change at a time, each kind's least (the fewest stat
// points, one nature, one item, a partner's Helping Hand…); two together only when no one alone does. Each is worked out
// through `hit`, as the move's row is, so the chance it's given is the one the row has once it's applied.
//
// Smallest is what costs the set least: a few stat points, then a nature, an item, many stat points, then what the battle
// has to bring (one target, a partner's help, the weather, a stage), and two stages last (`sizeOf`).

import type { ItemId, MoveId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import { NATURE_IDS, natureEffects } from '@/data/natures'
import { itemBound, STATS, type StatId } from '@/data/pokemon'
import {
  abilityOf,
  battlerOf,
  damaging,
  hit,
  isFixed,
  spreadIn,
  STAGE_MAX,
  type Battlefield,
  type Boosts,
  type Fighter,
  type Hit,
  type Terrain,
  type Weather,
} from '@/lib/damage'
import { MAX_POINTS } from '@/lib/stats'
import { pointsLeft, stoneMega, type Points } from '@/lib/team'
import { inert, statsUsed } from '@/lib/threats'

/** One change: stat points into a stat (`n`, those past what's left to spend taken `from` others), a nature, an item (or
 * none), a partner's Helping Hand, the weather, the terrain, one target alone, stages in a stat. */
export type KoPart =
  | { kind: 'points'; stat: number; n: number; from: { stat: number; n: number }[] }
  | { kind: 'nature'; id: string }
  | { kind: 'item'; id: ItemId | null }
  | { kind: 'helping' }
  | { kind: 'weather'; id: Weather }
  | { kind: 'terrain'; id: Terrain }
  | { kind: 'single' }
  | { kind: 'stage'; stat: number; n: number }

export interface KoHelp {
  parts: KoPart[]
  /** The chance it knocks out in one hit with it. */
  chance: number
}

export interface KoHelpInput {
  user: Fighter
  target: Fighter
  field: Battlefield
  move: MoveId
  /** How often its user's sets run each item, from the meta. */
  items: readonly { id: ItemId; share?: number }[] | undefined
  /** What of the battle the regulation has. */
  has: { helping: boolean; weathers: readonly Weather[]; terrains: readonly Terrain[] }
}

/** The most suggested. */
const MOST = 3
/** The least chance worth suggesting, where it can't be made sure. */
const LIKELY = 0.5
/** Up to these many stat points are a smaller change than another nature or item. */
const FEW_POINTS = 16

type Setup = { user: Fighter; field: Battlefield }

/** A setup with a change made: what applying it does too. */
export function withPart({ user, field }: Setup, part: KoPart, move: MoveId): Setup {
  const m = user.member
  switch (part.kind) {
    case 'points': {
      const points = [...m.points] as Points
      points[part.stat]! += part.n
      for (const x of part.from) points[x.stat]! -= x.n
      return { user: { ...user, member: { ...m, points } }, field }
    }
    case 'nature':
      return { user: { ...user, member: { ...m, nature: part.id } }, field }
    case 'item':
      return { user: { ...user, member: { ...m, item: part.id } }, field }
    case 'helping':
      return { user: { ...user, side: [...user.side, 'helpingHand'] }, field }
    case 'weather':
      return { user, field: { ...field, weather: part.id } }
    case 'terrain':
      return { user, field: { ...field, terrain: part.id } }
    case 'single':
      return {
        user: { ...user, hitOpts: { ...user.hitOpts, [move]: { ...user.hitOpts?.[move], single: true } } },
        field,
      }
    case 'stage': {
      const boosts = [...user.boosts] as Boosts
      boosts[part.stat - 1]! += part.n
      return { user: { ...user, boosts }, field }
    }
  }
}

function sizeOf(p: KoPart): number {
  switch (p.kind) {
    case 'points':
      return (p.n > FEW_POINTS ? 4 : 1) + p.n / 100
    case 'nature':
      return 2
    case 'item':
      return 3
    case 'single':
      return 5
    case 'helping':
      return 5.1
    case 'weather':
      return 5.2
    case 'terrain':
      return 5.3
    case 'stage':
      return p.n > 1 ? 6 : 5.4
  }
}
const size = (h: KoHelp) => h.parts.reduce((s, p) => s + sizeOf(p), 0)

/** The chance a hit knocks out in one. */
export const ohkoChance = (h: Hit | null) => (h && !h.none && h.koHits === 1 ? h.koChance : 0)

/** The stats its damaging moves hang on, by index in `STATS`. */
const relied = (f: Fighter) => {
  const analytic = abilityOf(f) === 'analytic'
  return new Set(f.member.moves.filter(damaging).flatMap((mv) => [...statsUsed(mv, analytic)]))
}

/** `n` more points in a stat: from those left to spend, then from the attacking stat its moves don't use, then its bulk
 * they don't, the most invested first; never its Speed. Null where they can't be found. */
function pointsPart(f: Fighter, stat: number, n: number): KoPart | null {
  const { points } = f.member
  let need = n - Math.max(0, pointsLeft(f.member))
  const used = relied(f)
  const from: { stat: number; n: number }[] = []
  const bulk = [0, 2, 4].sort((a, b) => points[b]! - points[a]!)
  for (const s of [1, 3, ...bulk]) {
    if (need <= 0) break
    if (s === stat || used.has(s) || !points[s]) continue
    const take = Math.min(need, points[s]!)
    from.push({ stat: s, n: take })
    need -= take
  }
  return need > 0 ? null : { kind: 'points', stat, n, from }
}

/** The nature raising a stat that costs its user least: lowering what its own already lowers, else the attacking stat
 * its moves don't use, else the defense with fewer points; never its Speed nor a stat its moves use. */
function naturePart(f: Fighter, stat: number): KoPart | null {
  const m = f.member
  const now = m.nature ? natureEffects(m.nature) : null
  if (now?.plus === STATS[stat]) return null
  const used = relied(f)
  const cost = (minus: StatId) => {
    const s = STATS.indexOf(minus)
    if (s === 5 || used.has(s)) return Infinity
    if (now?.minus === minus) return 0
    return s === 1 || s === 3 ? 1 : 2 + m.points[s]!
  }
  const best = NATURE_IDS.flatMap((id) => {
    const e = natureEffects(id)
    return e?.plus === STATS[stat] ? [{ id, cost: cost(e!.minus) }] : []
  }).sort((a, b) => a.cost - b.cost)[0]
  return best && best.cost < Infinity ? { kind: 'nature', id: best.id } : null
}

/** A generator, a hit a step, so the work can stop between them (`runSliced`). */
export function* koHelpSteps(input: KoHelpInput): Generator<unknown, KoHelp[]> {
  const { user, target, field, move, has } = input
  const id = battlerOf(user)
  if (!id || isFixed(move)) return []
  const now: Setup = { user, field }
  const hitAt = (s: Setup) => hit(s.user, target, move, s.field, { ...s.user.hitOpts?.[move], lean: true })
  const base = hitAt(now)
  if (!base || base.none || ohkoChance(base) >= 1) return []
  const had = ohkoChance(base)
  const worth = (chance: number) => chance >= 1 || (chance >= LIKELY && chance > had)

  /** The fewest points in a stat doing the best that points there can, on a setup. */
  function* leastPoints(s: Setup, stat: number): Generator<unknown, { part: KoPart; hit: Hit } | null> {
    if (s.user.sets) return null
    let top = MAX_POINTS - s.user.member.points[stat]!
    while (top > 0 && !pointsPart(s.user, stat, top)) top--
    if (!top) return null
    const at = (n: number) => {
      const part = pointsPart(s.user, stat, n)!
      return { part, hit: hitAt(withPart(s, part, move)) }
    }
    let best = at(top)
    yield
    const goal = ohkoChance(best.hit)
    // Its damage only grows with them.
    let lo = 1
    let hi = top
    while (goal && lo < hi) {
      const mid = (lo + hi) >> 1
      const x = at(mid)
      yield
      if (ohkoChance(x.hit) >= goal) {
        best = x
        hi = mid
      } else lo = mid + 1
    }
    return best.hit ? { part: best.part, hit: best.hit } : null
  }

  const single: { part: KoPart; hit: Hit }[] = []
  const add = (part: KoPart | null) => {
    if (!part) return
    const h = hitAt(withPart(now, part, move))
    if (h && !h.none) single.push({ part, hit: h })
  }
  // The stats a set and its stages can raise it by: not its HP, nor its Speed.
  const stats = statsUsed(move, false).filter((s) => s > 0 && s < 5)
  for (const stat of stats) {
    const points = yield* leastPoints(now, stat)
    if (points) single.push(points)
    if (!user.sets) add(naturePart(user, stat))
    yield
    // One stage, or two where one isn't enough.
    const room = STAGE_MAX - user.boosts[stat - 1]!
    if (room >= 1) add({ kind: 'stage', stat, n: 1 })
    yield
    if (room >= 2 && ohkoChance(single.at(-1)?.hit ?? null) < 1) add({ kind: 'stage', stat, n: 2 })
    yield
  }

  // Its item: any it can hold, one suggested: a sure one its sets run the most, else the likeliest to knock out.
  if (!stoneMega(user.member) && !itemBound(user.member.pokemon!)) {
    const share = new Map(input.items?.map((x) => [x.id, x.share ?? 0]))
    const analytic = abilityOf(user) === 'analytic'
    let best: { part: KoPart; hit: Hit; share: number } | null = null
    const ids: (ItemId | null)[] = [null, ...(Object.keys(ITEMS) as ItemId[])]
    for (const x of ids) {
      if (x === user.member.item) continue
      const it = x && ITEMS[x]
      if (it && (it.megas || !['held', 'berry'].includes(it.kind) || (it.users && !it.users.includes(id)))) continue
      // Taking its item off is only worth trying where that's what the move wants.
      if (x ? inert(x, move, analytic) : move !== 'acrobatics') continue
      const part: KoPart = { kind: 'item', id: x }
      const h = hitAt(withPart(now, part, move))
      yield
      if (!h || h.none) continue
      const s = (x && share.get(x)) || 0
      const by = best
        ? ohkoChance(h) - ohkoChance(best.hit) || (ohkoChance(h) >= 1 ? s - best.share : 0) || h.max - best.hit.max
        : 1
      if (by > 0) best = { part, hit: h, share: s }
    }
    if (best) single.push(best)
  }

  // The battle's: one of each kind, the weather and the terrain that does the most.
  if (spreadIn(user, move, field) && !user.hitOpts?.[move]?.single) add({ kind: 'single' })
  if (has.helping && !user.side.includes('helpingHand')) add({ kind: 'helping' })
  yield
  const most = function* (parts: KoPart[]) {
    let best: { part: KoPart; hit: Hit } | null = null
    for (const part of parts) {
      const h = hitAt(withPart(now, part, move))
      yield
      if (h && !h.none && h.max > (best?.hit.max ?? base.max)) best = { part, hit: h }
    }
    if (best) single.push(best)
  }
  yield* most(has.weathers.filter((x) => x && x !== field.weather).map((x) => ({ kind: 'weather', id: x })))
  yield* most(has.terrains.filter((x) => x && x !== field.terrain).map((x) => ({ kind: 'terrain', id: x })))

  let found: KoHelp[] = single
    .map((x) => ({ parts: [x.part], chance: ohkoChance(x.hit) }))
    .filter((x) => worth(x.chance))
  // None alone: two of different kinds, of those that do something.
  if (!found.length) {
    const some = single.filter((x) => x.hit.max > base.max)
    for (let i = 0; i < some.length; i++)
      for (let j = i + 1; j < some.length; j++) {
        // The points last, the fewest that do on top of the other.
        const [a, b] = some[i]!.part.kind === 'points' ? [some[j]!.part, some[i]!.part] : [some[i]!.part, some[j]!.part]
        if (a.kind === b.kind) continue
        const first = withPart(now, a, move)
        if (b.kind === 'points') {
          const x = yield* leastPoints(first, b.stat)
          if (x) found.push({ parts: [a, x.part], chance: ohkoChance(x.hit) })
        } else {
          found.push({ parts: [a, b], chance: ohkoChance(hitAt(withPart(first, b, move))) })
          yield
        }
      }
    found = found.filter((x) => worth(x.chance))
  }
  // The sure ones first to be kept, the smallest of them; then shown smallest first.
  const bySize = (x: KoHelp, y: KoHelp) => size(x) - size(y)
  found.sort((x, y) => Number(y.chance >= 1) - Number(x.chance >= 1) || bySize(x, y))
  return found.slice(0, MOST).sort(bySize)
}
