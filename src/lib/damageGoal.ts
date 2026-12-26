// The inverse damage calc with yours worked out too: what of your set (its stat points, nature and item) gets what the
// hits say (a knockout, a survival, a number) against the opponent, given what of its set is worked out, at its sets.
// Every build of yours tried (its points in the stats the hits hang on, `ours`, within the 66 a set has) against each of
// the opponent's (its spreads and items as the meta runs them, at what's given of it): a cell fits on the share of the
// hits' rolls giving what was asked for. Read for yours, each build's coverage (the share of the opponent's sets, its
// rolls counted, it fits, weighed by how often they're run), and for each of your items the fewest points reaching
// half, nine in ten and all of them; read for the opponent, each of its common builds against your sets.
//
// The damage is the calc's, never worked out by hand; but each roll only grows with the attacker's stat and only falls
// with the defender's, so between two values of yours dealing the same rolls every value does too, and isn't asked for.

import type { ItemId, MoveId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import type { PokemonMeta } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { NATURE_IDS, natureEffectOn, natureEffects } from '@/data/natures'
import { itemBound, POKEMON, STATS, type StatId } from '@/data/pokemon'
import { battlerOf, hit, leadOf, speedOf, statsOf, type Battlefield, type Fighter } from '@/lib/damage'
import {
  chainFit,
  chainsOf,
  dealtStats,
  defendedOf,
  fitOf,
  inChain,
  ITEM_MIN,
  mergeColumns,
  lostWith,
  NEUTRAL,
  opponentSpreads,
  orbTells,
  ownPct,
  POINT_VALUES,
  takenIds,
  takenInert,
  takenOf,
  takenStats,
  weighted,
  type HitSeen,
  type Observation,
  type OpponentUnknowns,
  type Partner,
  type ReverseResult,
  type ReverseRow,
  type SpeedSeen,
  type Taken,
  type Weighted,
} from '@/lib/damageReverse'
import { barsOf, statAxis, type StatAxis } from '@/lib/statAxis'
import { MAX_POINTS, statValue, TOTAL_POINTS, type NatureEffect } from '@/lib/stats'
import { stoneMega, type Points } from '@/lib/team'
import { inert } from '@/lib/threats'

/** The coverages a row of yours names the fewest points for: half the opponent's sets, nine in ten, all. */
export const THRESHOLDS = [0.5, 0.9, 1] as const
/** A coverage counted as all of them, for the sums' rounding. */
const ALL = 1 - 1e-9
/** The most of your stats the hits may hang on at once: every build of more is too many to try. */
export const MAX_OURS = 2
/** The most of the opponent's spreads tried: its most run, the rest of its sets too few to change the answer. */
const THEIR_SPREADS = 30
/** The most of the opponent's spreads its table shows. */
const TABLE_MAX = 4

export interface GoalInput {
  yours: Fighter
  theirs: Fighter
  field: Battlefield
  /** The partners on the field: their hits count in a row with one of yours (`countedFor`). */
  partners?: Partial<Record<Partner, Fighter>>
  /** The meta's entries of the two's battlers (a stone holder's, its Mega's). */
  entryYours: PokemonMeta | undefined
  entryTheirs: PokemonMeta | undefined
  /** The natures yours is run with at the tournaments, the most common first: gone by where the meta has none. */
  tournamentNatures?: readonly string[]
  /** A stone holder's own entry, its spreads standing in for its Mega's where the meta has none. */
  baseEntryTheirs?: PokemonMeta
  workYours: OpponentUnknowns
  workTheirs: OpponentUnknowns
  obs: readonly Observation[]
}

/** A build of yours: its nature, points and item, how much of the opponent it covers, and the points it spends in the
 * stats in play. */
export interface GoalBuild {
  nature: string | null
  points: Points
  item: ItemId | null
  coverage: number
  cost: number
  /** With the order said: the share of the opponent's sets it holds against at this build (its Speed against theirs). */
  order?: number
}
/** One of your items (or those alike, merged): the fewest points reaching each threshold (null where none does), and
 * the most it covers, at its cheapest. */
export interface GoalRow {
  items: (ItemId | null)[]
  /** Its share of your sets, where your item is worked out and the meta has it. */
  share: number | null
  cells: (GoalBuild | null)[]
  best: GoalBuild | null
  /** Its item group, the result's own index of it. */
  mi?: number
  /** With your points worked out, a strip per stat of yours in play (in `ours` order): at each of its values (a bar
   * each, `GoalResult.axes`; Speed's at each number of its points, a line rather than a strip), the most it covers (the
   * other stat in play, and its nature, at their best for it, the fewest points at a tie), and that build; null where
   * no build has that value. For the strip drawn along them. */
  curves: (GoalBuild | null)[][] | null
  /** With your points worked out and two stats in play, neither Speed (HP and a defense, or both defenses): the whole
   * plane of them, `grid[p][q]` the most it covers at `p` points in the first (`ours[0]`) and `q` in the second, its
   * nature at its best for it; drawn as a heatmap in place of their strips. */
  grid: GoalBuild[][] | null
}
/** A row's strips and, two stats in play, its grid (`GoalRow`'s), against some of the opponent's builds. */
export interface GoalShape {
  curves: (GoalBuild | null)[][]
  grid: GoalBuild[][] | null
}
/** Each side read against one of the other's alone, as the speed solver's map and tiles are: what's worked out kept, so
 * nothing is asked of the calc again. */
export interface GoalLink {
  /** The opponent's table's fits (its rows', each of its columns') against one build of yours alone. */
  theirsAgainst(b: GoalBuild): number[][]
  /** Your rows' strips and grids (`GoalRow.curves`, `grid`, in `rows`' order) against the opponent's builds of one of
   * its table's tiles alone: its row's spreads, at its column's items. */
  shapesAgainst(row: number, col: number): (GoalShape | null)[]
}
export interface GoalResult {
  /** Your stats the hits hang on, in `STATS` order: what a build's points are shown in. */
  ours: number[]
  rows: GoalRow[]
  /** Whether the opponent is one set (its rolls alone counted) or its sets. */
  againstSets: boolean
  /** Whether your item varies, the rows being items. */
  itemsVary: boolean
  /** The opponent's common builds against your sets, where something of it is worked out. */
  theirs: ReverseResult | null
  /** Too many of your stats in play at once (`MAX_OURS`): nothing worked out. */
  tooMany: boolean
  /** Your strips' axes (`statAxis`), in `ours` order; null for Speed, its strip by points, and with no strips. */
  axes?: (StatAxis | null)[]
  /** Each side read against one of the other's alone, where both have an answer of builds. */
  link?: GoalLink
}

/** What of what was seen is yours' to work out from: what's between yours and the opponent alone, and a partner's hits
 * in a row with one of yours. The rest seen with a partner is the opponent's build's to narrow. */
export const countedFor = (obs: readonly Observation[]) =>
  chainsOf(obs).filter((c) => (Array.isArray(c) ? c.some((h) => !h.with) : !c.with))

type Build = { nature: string | null; points: readonly number[]; item: ItemId | null }
/** A build of the opponent's tried, with its weight among its sets. */
type Theirs = Build & { w: number; spread: number; itemIdx: number }
/** What a hit's calc gave at full HP: its rolls, and whether the defender holds on to 1 HP. */
type Rolled = { rolls: readonly number[]; saved: boolean } | null

export function goalDamage(input: GoalInput): { total: number; steps: Generator<unknown, GoalResult | null> } {
  const { field, workYours, workTheirs } = input
  const partnerOf = (o: HitSeen) => {
    const f = o.with && input.partners?.[o.with]
    return f && battlerOf(f) ? f : null
  }
  const obs = countedFor(input.obs).filter((c) => !Array.isArray(c) || c.every((h) => !h.with || partnerOf(h)))
  const none = {
    total: 0,
    steps: (function* () {
      return null
    })(),
  }
  // Each at the HP its card has, attacking and hit, but for the defender where a hit says otherwise (`before`).
  const yours: Fighter = { ...input.yours, sets: false, pooled: undefined }
  const theirs: Fighter = { ...input.theirs, sets: false, pooled: undefined }
  const yourId = battlerOf(yours)
  const theirId = battlerOf(theirs)
  if (!yourId || !theirId || !obs.length) return none
  const my = yours.member
  const their = theirs.member
  const myBase = POKEMON[yourId].stats
  const theirBase = POKEMON[theirId].stats

  // What each hit hangs on, of yours and of theirs: the stats the calc reads (`calc`) and those what it did hangs on
  // (`used`: the defender's HP too).
  // Hits in a row on a Pokémon (`chainsOf`) are one, hanging on what each of them does (`links`); a partner's in one, on
  // nothing of yours.
  type On = { calc: number[]; used: number[] }
  type HitPlan = { o: HitSeen; mine: On; theirs: On }
  type Plan = { o: HitSeen | SpeedSeen; mine: On; theirs: On; links?: HitPlan[] }
  const partners = new Map<Partner, Fighter>()
  for (const h of obs.flat())
    if (h.by !== 'speed' && h.with && !partners.has(h.with))
      partners.set(h.with, { ...partnerOf(h)!, sets: false, pooled: undefined })
  const planOf = (o: HitSeen): HitPlan => {
    if (o.by === 'a') {
      const att = o.with ? partners.get(o.with)! : yours
      const c = o.with ? [] : dealtStats(o.move, yours)
      return { o, mine: { calc: c, used: c }, theirs: takenStats(o.move, att, field) }
    }
    const c = dealtStats(o.move, theirs)
    return { o, mine: takenStats(o.move, theirs, field), theirs: { calc: c, used: c } }
  }
  const plans = obs.map((u): Plan => {
    if (!Array.isArray(u)) return { o: u, mine: { calc: [5], used: [5] }, theirs: { calc: [5], used: [5] } }
    const links = u.map(planOf)
    if (!inChain(u)) return links[0]!
    const union = (of: (p: HitPlan) => number[]) => [...new Set(links.flatMap(of))].sort()
    return {
      o: u[0]!,
      mine: { calc: union((p) => p.mine.calc), used: union((p) => p.mine.used) },
      theirs: { calc: union((p) => p.theirs.calc), used: union((p) => p.theirs.used) },
      links,
    }
  })
  const ours = [...new Set(plans.flatMap((p) => p.mine.used))].sort()
  const tooMany = workYours.points && ours.length > MAX_OURS
  if (tooMany)
    return {
      total: 0,
      steps: (function* () {
        return { ours, rows: [], againstSets: false, itemsVary: false, theirs: null, tooMany: true }
      })(),
    }

  // Yours: its natures by their effect on the stats in play (every one worked out, else its own), its points in them
  // (every number worked out, else its own), its items (worked out, those its sets run and those changing a hit's
  // damage; else its own, as one it can't be without).
  const myEffect = (n: string | null, s: number): NatureEffect => (!s || !n ? 'neutral' : natureEffectOn(n, STATS[s]!))
  const myNatures = workYours.nature ? NATURE_IDS : [my.nature ?? NEUTRAL]
  // The natures in the order they're named in: its own, as players run it, on the ladder, then at the tournaments, then
  // those costing it least. A group (natures alike in what the hits hang on) goes by its first, and so do the groups
  // where they come out even.
  const myMoves = [...my.moves, ...obs.flat().map((o) => ('move' in o && o.by === 'a' && !o.with ? o.move : null))]
  const natureOrder = [
    ...(my.nature ? [my.nature] : []),
    ...[...(input.entryYours?.natures ?? [])].sort((x, y) => (y.share ?? 0) - (x.share ?? 0)).map((x) => x.id),
    ...(input.tournamentNatures ?? []),
    ...leastCostly(myBase, myMoves),
  ]
  const myGroups = groupNatures(
    natureOrder.filter((n, i) => myNatures.includes(n) && natureOrder.indexOf(n) === i),
    ours,
    myEffect,
  )
  const myPoints = (s: number) => (workYours.points ? POINT_VALUES : [my.points[s]!])
  const myFixed = !workYours.item || !!stoneMega(my) || itemBound(my.pokemon!)
  const myItemPrior: Weighted<ItemId | null> = myFixed
    ? [{ value: my.item, w: 1 }]
    : weighted(
        (input.entryYours?.items ?? [])
          .filter((x) => !ITEMS[x.id]?.megas)
          .map((x) => ({ value: x.id as ItemId | null, share: x.share ?? 0 })),
      )
  const myItems: (ItemId | null)[] = myFixed ? [my.item] : [null, ...myItemPrior.map((x) => x.value)]

  // Theirs: its spreads as the meta runs them (at what's given of it), its most run, and its items; or its own set.
  const { spreads: theirSpreadsAll, source: theirSource } = theirSpreads(
    their,
    input.entryTheirs,
    input.baseEntryTheirs,
    workTheirs,
    [...new Set(plans.flatMap((p) => p.theirs.used))].sort(),
    theirBase,
  )
  const theirFixed = !workTheirs.item || !!stoneMega(their) || itemBound(their.pokemon!)
  let theirItemPrior: Weighted<ItemId | null> = theirFixed
    ? [{ value: their.item, w: 1 }]
    : weighted(
        (input.entryTheirs?.items ?? [])
          .filter((x) => !ITEMS[x.id]?.megas && (x.share ?? 0) >= ITEM_MIN)
          .map((x) => ({ value: x.id as ItemId | null, share: x.share ?? 0 })),
      )
  if (!theirItemPrior.length) theirItemPrior = [{ value: null, w: 1 }]
  const others: Theirs[] = theirSpreadsAll.flatMap((s, si) =>
    theirItemPrior.map((it, ii) => ({ ...s, item: it.value, w: s.w * it.w, spread: si, itemIdx: ii })),
  )
  const againstSets = workTheirs.nature || workTheirs.points || workTheirs.item

  /** The opponent's HP before a hit on it, in percent, and yours before one on it, in HP. */
  const theirHp = (o: HitSeen, it: ItemId | null) =>
    Math.min(100, Math.max(0.01, o.before ?? ownPct(o.after ? undefined : o.worn, theirs.hp, 100, it)))
  const myHp = (o: HitSeen, max: number, it: ItemId | null) =>
    Math.min(max, o.before ?? Math.max(1, Math.round((max * myWorn(o, max, it)) / 100)))

  /** Yours' HP as it attacks, in percent, by its HP points; and the opponent's. */
  const myOwn = (o: HitSeen, hpPoints: number, it: ItemId | null) =>
    ownPct(o.own, yours.hp, statValue(myBase[0]!, hpPoints, 'neutral', true), it)
  const theirOwn = (o: HitSeen, it: ItemId | null) => ownPct(o.own, theirs.hp, 100, it)
  /** Yours' HP before a hit on it, in percent, none seen: its card's, less what its own attacks took off it. */
  const myWorn = (o: HitSeen, max: number, it: ItemId | null) => ownPct(o.after ? undefined : o.worn, yours.hp, max, it)
  const myWornAt = (o: HitSeen, points: readonly number[], it: ItemId | null) =>
    myWorn(o, statValue(myBase[0]!, points[0]!, 'neutral', true), it)
  /** A partner as it attacks. */
  const partnerHitting = (o: HitSeen) => {
    const f = partners.get(o.with!)!
    return o.own ? { ...f, hp: ownPct(o.own, f.hp, statsOf(f)?.hp ?? 1, f.member.item) } : f
  }

  // Fighters, made once each.
  const made = new Map<string, Fighter>()
  const fighter = (base: Fighter, b: Build, hp = base.hp): Fighter => {
    const key = `${base === yours ? 'y' : 't'}|${b.nature}|${b.points.join('.')}|${b.item}|${hp}`
    let f = made.get(key)
    if (!f)
      made.set(
        key,
        (f = {
          ...base,
          hp,
          member: { ...base.member, nature: b.nature, points: [...b.points] as Points, item: b.item },
        }),
      )
    return f
  }

  // Your items, each hit's: those dealing (or taking) the same rolls as none at your set against the opponent's most run
  // count as one with it ('-'), but for Focus Sash and a Sitrus Berry on yours when hit (what it keeps of a hit, not
  // its rolls); a Speed item in the order, as itself. The calc asked once per item and hit.
  const ref = others.reduce((x, y) => (y.w > x.w ? y : x))
  const refHit = fighter(theirs, ref, 100)
  const rollsAt = new Map<string, string>()
  const rollsWith = (o: HitSeen, it: ItemId | null) => {
    const key = `${o.by}|${o.move}|${JSON.stringify([o.opts, o.own])}|${it}`
    let r = rollsAt.get(key)
    if (r === undefined) {
      const me = fighter(
        yours,
        { nature: my.nature, points: my.points, item: it },
        o.by === 'a' ? myOwn(o, my.points[0], it) : 100,
      )
      try {
        const opts = { ...o.opts, lean: true }
        const h =
          o.by === 'a'
            ? hit(me, refHit, o.move, field, opts)
            : hit(fighter(theirs, ref, theirOwn(o, ref.item)), me, o.move, field, opts)
        r = h ? h.rolls.join() : ''
      } catch {
        r = ''
      }
      rollsAt.set(key, r)
    }
    return r
  }
  const KEPT = new Set<string>(['focussash', 'sitrusberry'])
  const itemKeyMine = (pi: number, it: ItemId | null) => {
    const { o, links } = plans[pi]!
    if (o.by === 'speed') return !it || ITEMS[it]?.category !== 'speed' ? '-' : it
    if (!it) return '-'
    if (o.by === 'b' && KEPT.has(it)) return it
    if (it === 'lifeorb' && (links?.map((l) => l.o) ?? [o]).some((h) => orbTells(h, 'a'))) return it
    const hits = links ? links.map((l) => l.o).filter((h) => !h.with) : [o]
    return hits.every((h) => rollsWith(h, it) === rollsWith(h, null)) ? '-' : it
  }
  // Worked out, the items its sets don't run that change a hit: each tried, those changing nothing (a type's booster
  // for another type's move) left out.
  if (!myFixed)
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      const c = ITEMS[id]!.category
      if ((c !== 'offense' && c !== 'defense') || ITEMS[id]!.megas || myItems.includes(id)) continue
      if (plans.some((_, pi) => itemKeyMine(pi, id) !== '-')) myItems.push(id)
    }

  const itemKeyTheirs = (pi: number, it: ItemId | null) => {
    const { o, theirs: th, links } = plans[pi]!
    if (o.by === 'speed') return !it || ITEMS[it]?.category !== 'speed' ? '-' : it
    if (it === 'lifeorb' && (links?.map((l) => l.o) ?? [o]).some((h) => orbTells(h, 'b'))) return it
    return (links ?? [{ o, theirs: th }]).every((l) =>
      l.o.by === 'b' ? inert(it, l.o.move, false) : takenInert(it, l.o.move, l.theirs.calc),
    )
      ? '-'
      : (it ?? '')
  }
  // Your items alike for every hit, one.
  const myItemGroups = new Map<string, (ItemId | null)[]>()
  for (const it of myItems) {
    const key = plans.map((_, pi) => itemKeyMine(pi, it)).join('|')
    myItemGroups.set(key, [...(myItemGroups.get(key) ?? []), it])
  }
  // Each group's items the most run first (no item last), so it's shown, and used, as the one your sets run.
  const runOf = (it: ItemId | null) => (it === null ? -1 : (myItemPrior.find((x) => x.value === it)?.w ?? 0))
  const myItemList = [...myItemGroups.values()].map((g) => [...g].sort((x, y) => runOf(y) - runOf(x)))

  // Each hit's work: your calc values in order, so those between two dealing the same rolls go unasked.
  const valueOf = (base: readonly number[], s: number, p: number, e: NatureEffect) => statValue(base[s]!, p, e, !s)
  let total = 0
  for (const p of plans) total += p.links || p.mine.calc.length === 1 ? 12 : 70
  total *= myItemList.length * others.length

  const memos = new Map<string, Map<string, Rolled | number | null>>()
  const yourSpeed = new Map<string, number | null>()
  const theirSpeed = new Map<string, number | null>()

  // A chain's hits as asked of the calc, those alike the same number, and its fits by them.
  type Asked = { taken: Taken | null; id: number }
  const idOfTaken = takenIds()
  const linkMemo = new Map<string, Asked>()
  const chainMemo = new Map<string, number>()
  /**
   * A chain at one of the opponent's builds, for every point of yours it hangs on: each of its hits asked at the values
   * of yours it reads (in order where it's one, those between two alike unasked), then every build's fit from those.
   */
  function* fillChain(pi: number, myItem: ItemId | null, rep: string, j: number, table: Float64Array) {
    const { mine, links } = plans[pi]!
    const ob = others[j]!
    const radix = MAX_POINTS + 1
    const asked = links!.map((l, li) => {
      const { calc } = l.mine
      const key = `${pi}|${li}|${itemKeyMine(pi, myItem)}|${itemKeyTheirs(pi, ob.item)}|${l.theirs.calc.map((s) => valueOf(theirBase, s, ob.points[s]!, theirEffect(ob.nature, s))).join()}`
      const picks = Array.from(product(calc.map(myPoints)), (p) => [...p]).map((pts) => ({
        pts,
        at: pts.reduce((n, p) => n * radix + p, 0),
        vals: calc.map((s, k) => valueOf(myBase, s, pts[k]!, myEffect(rep, s))),
      }))
      const out: Asked[] = []
      const ask = (c: (typeof picks)[number]): Asked => {
        const k = `${key}|${c.vals.join()}`
        let t = linkMemo.get(k)
        if (!t) {
          const points = [...my.points]
          calc.forEach((s, i) => (points[s] = c.pts[i]!))
          const me = l.o.with
            ? partnerHitting(l.o)
            : fighter(yours, { nature: rep, points, item: myItem }, myOwn(l.o, points[0]!, myItem))
          const them = fighter(theirs, ob, l.o.by === 'b' ? theirOwn(l.o, ob.item) : undefined)
          let taken: Taken | null = null
          try {
            taken =
              l.o.by === 'a'
                ? takenOf(me, them, l.o.move, field, l.o.opts, li ? undefined : theirHp(l.o, ob.item))
                : takenOf(
                    them,
                    me,
                    l.o.move,
                    field,
                    l.o.opts,
                    li ? undefined : hpOf(l.o.before, myBase, points, myWornAt(l.o, points, myItem)),
                  )
          } catch (e) {
            console.error(`Goal: ${l.o.move} left out`, e)
          }
          linkMemo.set(k, (t = { taken, id: idOfTaken(taken) }))
        }
        out[c.at] = t
        return t
      }
      if (calc.length === 1) {
        const order = [...picks].sort((x, y) => x.vals[0]! - y.vals[0]!)
        const fill = (lo: number, hi: number) => {
          const a = ask(order[lo]!)
          const b = ask(order[hi]!)
          if (hi - lo <= 1) return
          if (a.id === b.id) {
            for (let k = lo + 1; k < hi; k++) {
              linkMemo.set(`${key}|${order[k]!.vals.join()}`, a)
              out[order[k]!.at] = a
            }
            return
          }
          const mid = (lo + hi) >> 1
          fill(lo, mid)
          fill(mid, hi)
        }
        fill(0, order.length - 1)
      } else picks.forEach(ask)
      return out
    })
    yield
    const head = links![0]!.o
    const places = links!.map((l) => l.mine.calc.map((s) => mine.used.indexOf(s)))
    const hpAt = mine.used.indexOf(0)
    const theirMax = valueOf(theirBase, 0, ob.points[0]!, 'neutral')
    for (const pts of product(mine.used.map(myPoints))) {
      const maxHp = head.by === 'a' ? theirMax : valueOf(myBase, 0, hpAt < 0 ? my.points[0]! : pts[hpAt]!, 'neutral')
      const hp =
        head.by === 'a' ? Math.max(1, Math.round((maxHp * theirHp(head, ob.item)) / 100)) : myHp(head, maxHp, myItem)
      const hits = places.map((of, li) => asked[li]![of.reduce((x, k) => x * radix + pts[k]!, 0)]!)
      const held = head.by === 'a' ? ob.item : myItem
      let key = `${pi}|${maxHp}|${held === 'lifeorb'}`
      for (const h of hits) key += `|${h.id}`
      let fit = chainMemo.get(key)
      if (fit === undefined) {
        fit = chainFit(
          hits.map((h, li) => {
            const { o } = links![li]!
            const shown = head.by === 'a' ? 100 : maxHp
            return { saw: o.saw, taken: h.taken, worn: li ? (lostWith(o.worn, shown, held) / shown) * maxHp : 0 }
          }),
          { maxHp, hp },
        )
        chainMemo.set(key, fit)
      }
      table[pts.reduce((n, p) => n * radix + p, 0) * others.length + j] = fit
    }
  }

  function* steps(): Generator<unknown, GoalResult | null> {
    // fit[pi]: for each of your item groups, nature groups and points in the hit's `used` stats (mixed radix), each of
    // the opponent's builds: the share of its rolls giving what was asked for.
    const radix = MAX_POINTS + 1
    const J = others.length
    const fits: Float64Array[][][] = []
    for (let pi = 0; pi < plans.length; pi++) {
      const { o, mine, theirs: th, links } = plans[pi]!
      const perItem: Float64Array[][] = []
      for (let mi = 0; mi < myItemList.length; mi++) {
        const myItem = myItemList[mi]![0]!
        const perGroup: Float64Array[] = []
        for (let gi = 0; gi < myGroups.length; gi++) {
          const rep = myGroups[gi]!.rep
          const table = new Float64Array(radix ** mine.used.length * J)
          if (links) {
            for (let j = 0; j < J; j++) yield* fillChain(pi, myItem, rep, j, table)
            perGroup.push(table)
            continue
          }
          // Your values the calc reads, each with the points giving it.
          // Copied as they come: the pick yielded is one array, reused.
          const combos = Array.from(product(mine.calc.map(myPoints)), (p) => [...p]).map((pts) => ({
            pts,
            vals: mine.calc.map((s, k) => valueOf(myBase, s, pts[k]!, myEffect(rep, s))),
          }))
          for (let j = 0; j < J; j++) {
            const ob = others[j]!
            const theirB: Build = ob
            // Your values' rolls (or Speed), asked for in order, those between two alike filled in; shared by your
            // natures and their builds alike in what the hit reads.
            const memoKey = `${pi}|${itemKeyMine(pi, myItem)}|${itemKeyTheirs(pi, ob.item)}|${th.calc.map((s) => valueOf(theirBase, s, ob.points[s]!, theirEffect(ob.nature, s))).join()}`
            let memo = memos.get(memoKey)
            if (!memo) memos.set(memoKey, (memo = new Map()))
            const ask = (c: (typeof combos)[number]): Rolled | number | null => {
              const k = c.vals.join()
              if (memo.has(k)) return memo.get(k)!
              const points = [...my.points]
              mine.calc.forEach((s, i) => (points[s] = c.pts[i]!))
              // Hit, at full HP but where the hit hangs on it (what's left worked out from the rolls after).
              const me = fighter(
                yours,
                { nature: rep, points, item: myItem },
                o.by === 'speed'
                  ? yours.hp
                  : o.by === 'a'
                    ? myOwn(o, points[0]!, myItem)
                    : mine.calc.includes(0)
                      ? hpOf(o.before, myBase, points, myWornAt(o, points, myItem))
                      : 100,
              )
              let r: Rolled | number | null
              if (o.by === 'speed') {
                const sk = `${itemKeyMine(pi, myItem)}|${c.vals.join()}`
                if (!yourSpeed.has(sk)) yourSpeed.set(sk, speedOf(me, field))
                r = yourSpeed.get(sk)!
              } else {
                const them = fighter(theirs, theirB, o.by === 'a' ? theirHp(o, ob.item) : theirOwn(o, ob.item))
                try {
                  const opts = { ...o.opts, lean: true }
                  const h = o.by === 'a' ? hit(me, them, o.move, field, opts) : hit(them, me, o.move, field, opts)
                  const d = h && (o.by === 'a' ? defendedOf(h, them, me, field) : defendedOf(h, me, them, field))
                  r = h && d ? { rolls: h.rolls, saved: d.saved } : null
                } catch (e) {
                  console.error(`Goal: ${o.move} left out`, e)
                  r = null
                }
              }
              memo.set(k, r)
              return r
            }
            if (mine.calc.length === 1 && o.by !== 'speed') {
              // In order of the value: between two alike, every one alike.
              const order = [...combos].sort((x, y) => x.vals[0]! - y.vals[0]!)
              const fill = (lo: number, hi: number) => {
                const a = ask(order[lo]!)
                const b = ask(order[hi]!)
                if (hi - lo <= 1) return
                if (same(a, b)) {
                  for (let k = lo + 1; k < hi; k++) memo.set(order[k]!.vals.join(), a)
                  return
                }
                const mid = (lo + hi) >> 1
                fill(lo, mid)
                fill(mid, hi)
              }
              if (order.length) fill(0, order.length - 1)
            }
            yield
            // Its HP for what's left, from its build.
            const theirMax = valueOf(theirBase, 0, ob.points[0]!, 'neutral')
            for (const c of combos) {
              const r = ask(c)
              for (const usedPts of product(
                mine.used.map((s) => (mine.calc.includes(s) ? [c.pts[mine.calc.indexOf(s)]!] : myPoints(s))),
              )) {
                let fit: number
                if (o.by === 'speed') {
                  const tk = `${itemKeyTheirs(pi, ob.item)}|${valueOf(theirBase, 5, ob.points[5]!, theirEffect(ob.nature, 5))}`
                  if (!theirSpeed.has(tk)) theirSpeed.set(tk, speedOf(fighter(theirs, theirB), field))
                  const ys = r as number | null
                  const ts = theirSpeed.get(tk)!
                  const lead = ys === null || ts === null ? null : leadOf(ys, ts, field)
                  fit = lead === null ? 1 : lead === 'tie' ? 0.5 : (lead === 'a') === (o.first === 'a') ? 1 : 0
                } else if (!r) fit = 1
                else {
                  const rolled = r as NonNullable<Rolled>
                  let maxHp: number
                  let cur: number
                  if (o.by === 'a') {
                    maxHp = theirMax
                    cur = Math.max(1, Math.round((maxHp * theirHp(o, ob.item)) / 100))
                  } else {
                    const hpPts = mine.used.includes(0) ? usedPts[mine.used.indexOf(0)]! : my.points[0]!
                    maxHp = valueOf(myBase, 0, hpPts, 'neutral')
                    cur = myHp(o, maxHp, myItem)
                  }
                  fit = fitOf(rolled.rolls, o.saw, {
                    maxHp,
                    hp: cur,
                    saved: rolled.saved && cur === maxHp,
                  })
                }
                let at = 0
                for (const p of usedPts) at = at * radix + p
                table[at * J + j] = fit
              }
            }
          }
          perGroup.push(table)
        }
        perItem.push(perGroup)
      }
      fits.push(perItem)
    }

    // A build of yours' fit against each of theirs: every hit's, multiplied.
    const fitRow = (mi: number, gi: number, points: readonly number[], out: Float64Array) => {
      out.fill(1)
      for (let pi = 0; pi < plans.length; pi++) {
        const used = plans[pi]!.mine.used
        let at = 0
        for (const s of used) at = at * radix + points[s]!
        const table = fits[pi]![mi]![gi]!
        const off = at * J
        for (let j = 0; j < J; j++) out[j] = out[j]! * table[off + j]!
      }
      return out
    }
    // The order alone, where it's said: the share of the opponent's sets it holds against at a build of yours.
    const orderAt = plans.findIndex((p) => p.o.by === 'speed')
    const orderOf = (mi: number, gi: number, points: readonly number[]) => {
      if (orderAt < 0) return undefined
      const table = fits[orderAt]![mi]![gi]!
      const off = points[5]! * J
      let c = 0
      for (let j = 0; j < J; j++) c += others[j]!.w * table[off + j]!
      return c
    }
    const row = new Float64Array(J)
    const coverageOf = (mi: number, gi: number, points: readonly number[]) => {
      fitRow(mi, gi, points, row)
      let c = 0
      for (let j = 0; j < J; j++) c += others[j]!.w * row[j]!
      return c
    }

    // Two of your stats in play, neither Speed: the grid of them, every pair of their points (64 at most, within the 66).
    const gridded = workYours.points && ours.length === 2 && !ours.includes(5)
    const emptyGrid = (): (GoalBuild | null)[][] => POINT_VALUES.map(() => POINT_VALUES.map(() => null))
    /** Whether a build covering `coverage` at `cost` takes the place of what a strip's bar or grid's cell has. */
    const better = (at: GoalBuild | null | undefined, coverage: number, cost: number) =>
      !at || coverage > at.coverage + 1e-9 || (Math.abs(coverage - at.coverage) <= 1e-9 && cost < at.cost)
    const whole = <T>(rows: (T | null)[][]) => (rows.every((c) => c.every(Boolean)) ? (rows as T[][]) : null)
    // Your strips' axes: a bar per value of the stat (`statAxis`), over your nature's effect on it, or, worked out, one
    // raising it and a neutral one (one lowering it is never the most a value can do, so it's left out); Speed's by
    // points, the line under the strips reading it so. Some values no build has: a strip is kept with a bar of it at all.
    const axes = ours.map((s) =>
      s === 5
        ? null
        : statAxis(
            myBase[s]!,
            s,
            workYours.nature ? (['up', 'neutral'] as const) : [myEffect(my.nature ?? NEUTRAL, s)],
          ),
    )
    /** A build's bar on a strip, by its points and nature group; -1 where the strip isn't drawn for its effect. */
    const barOf = (k: number, p: number, gi: number) => {
      const axis = axes[k]
      if (!axis) return p
      const e = myEffect(myGroups[gi]!.rep, axis.stat)
      return axis.effects.includes(e) ? valueOf(myBase, axis.stat, p, e) - axis.from : -1
    }
    const emptyCurves = (): (GoalBuild | null)[][] =>
      axes.map((a) => Array<GoalBuild | null>(a ? barsOf(a) : MAX_POINTS + 1).fill(null))
    const someOf = (curves: (GoalBuild | null)[][]) => (curves.every((c) => c.some(Boolean)) ? curves : null)

    /** A row's strips (and grid) against the opponent's builds weighed by `w` (all of its sets, or a tile's alone): per
     * stat in play, at each of its values, the build covering most (the fewest points on a tie). */
    const shapeFor = (mi: number, w: (j: number) => number): GoalShape | null => {
      if (!workYours.points) return null
      let total = 0
      for (let j = 0; j < J; j++) total += w(j)
      if (!total) return null
      const curves = emptyCurves()
      const grid = gridded ? emptyGrid() : null
      for (let gi = 0; gi < myGroups.length; gi++)
        for (const pts of product(ours.map(myPoints))) {
          const cost = pts.reduce((n, p) => n + p, 0)
          if (cost > TOTAL_POINTS) continue
          const points = [...my.points]
          ours.forEach((s, k) => (points[s] = pts[k]!))
          withinTotal(points, ours)
          fitRow(mi, gi, points, row)
          let c = 0
          for (let j = 0; j < J; j++) c += w(j) * row[j]!
          const coverage = c / total
          let b: GoalBuild | null = null
          const build = () =>
            (b ??= {
              nature: myGroups[gi]!.rep,
              points: [...points] as Points,
              item: myItemList[mi]![0]!,
              coverage,
              cost,
              order: orderOf(mi, gi, points),
            })
          curves.forEach((curve, k) => {
            const bar = barOf(k, pts[k]!, gi)
            if (bar >= 0 && better(curve[bar], coverage, cost)) curve[bar] = build()
          })
          if (grid && better(grid[pts[0]!]![pts[1]!], coverage, cost)) grid[pts[0]!]![pts[1]!] = build()
        }
      const c = someOf(curves)
      return c && { curves: c, grid: grid && whole(grid) }
    }

    // Yours: per item group, every nature group and points within the 66, the fewest reaching each threshold.
    const rows: GoalRow[] = []
    for (let mi = 0; mi < myItemList.length; mi++) {
      const cells: (GoalBuild | null)[] = THRESHOLDS.map(() => null)
      let best: GoalBuild | null = null
      const curved = workYours.points
      const curves = curved ? emptyCurves() : []
      const grid = gridded ? emptyGrid() : null
      for (let gi = 0; gi < myGroups.length; gi++) {
        yield
        for (const pts of product(ours.map(myPoints))) {
          const cost = pts.reduce((n, p) => n + p, 0)
          if (workYours.points && cost > TOTAL_POINTS) continue
          const points = [...my.points]
          ours.forEach((s, k) => (points[s] = pts[k]!))
          if (workYours.points) withinTotal(points, ours)
          const coverage = coverageOf(mi, gi, points)
          const b = (): GoalBuild => ({
            nature: myGroups[gi]!.rep,
            points: points as Points,
            item: myItemList[mi]![0]!,
            coverage,
            cost,
            order: orderOf(mi, gi, points),
          })
          THRESHOLDS.forEach((th, k) => {
            const c = cells[k]
            if (
              (th === 1 ? coverage >= ALL : coverage >= th) &&
              (!c || cost < c.cost || (cost === c.cost && coverage > c.coverage))
            )
              cells[k] = b()
          })
          if (
            !best ||
            coverage > best.coverage + 1e-9 ||
            (Math.abs(coverage - best.coverage) <= 1e-9 && cost < best.cost)
          )
            best = b()
          if (curved)
            curves.forEach((curve, k) => {
              const bar = barOf(k, pts[k]!, gi)
              if (bar >= 0 && better(curve[bar], coverage, cost)) curve[bar] = b()
            })
          if (grid && better(grid[pts[0]!]![pts[1]!], coverage, cost)) grid[pts[0]!]![pts[1]!] = b()
        }
      }
      const items = myItemList[mi]!
      const share = myFixed ? null : items.reduce((n, it) => n + (myItemPrior.find((x) => x.value === it)?.w ?? 0), 0)
      rows.push({
        items,
        share,
        cells,
        mi,
        best: best && best.coverage > 0 ? best : null,
        curves: curved ? someOf(curves) : null,
        grid: grid && whole(grid),
      })
    }
    // Those your sets run first, then by the most they cover, those covering nothing left out (no item kept).
    rows.sort((x, y) => (y.share ?? 0) - (x.share ?? 0) || (y.best?.coverage ?? 0) - (x.best?.coverage ?? 0))
    const shown = rows.filter((r, i) => r.best || i === 0 || r.items.includes(null))

    // Theirs, where something of it is worked out: its common builds against your sets (weighed by how often they're
    // run, at what's given of yours).
    let theirsResult: ReverseResult | null = null
    let link: GoalLink | undefined
    if (againstSets) {
      yield
      const mine = mySets(my, input.entryYours, workYours, myItemPrior)
      const share = new Float64Array(J)
      let mineTotal = 0
      for (const b of mine) {
        const mi = myItemList.findIndex((g) => g.includes(b.item))
        if (mi < 0) continue
        const gi = Math.max(
          0,
          myGroups.findIndex((g) => g.natures.includes(b.nature ?? NEUTRAL)),
        )
        fitRow(mi, gi, b.points, row)
        mineTotal += b.w
        for (let j = 0; j < J; j++) share[j] = share[j]! + b.w * row[j]!
      }
      if (mineTotal) for (let j = 0; j < J; j++) share[j] = share[j]! / mineTotal
      // Its spreads alike in what the hits hang on (each stat's nature effect and points) one row, their fits by how
      // often each is run; the most run first.
      const statsTheirs = [...new Set(plans.flatMap((p) => p.theirs.used))].sort()
      const groups = new Map<string, { s: (typeof theirSpreadsAll)[number]; w: number; fits: number[]; si: number[] }>()
      theirSpreadsAll.forEach((sp, si) => {
        const key = statsTheirs.map((st) => `${theirEffect(sp.nature, st)}${sp.points[st]}`).join()
        let g = groups.get(key)
        if (!g) groups.set(key, (g = { s: sp, w: 0, fits: theirItemPrior.map(() => 0), si: [] }))
        g.w += sp.w
        g.si.push(si)
        theirItemPrior.forEach((_, ii) => {
          g.fits[ii]! += sp.w * share[others.findIndex((x) => x.spread === si && x.itemIdx === ii)]!
        })
      })
      const tableGroups =
        theirSource === 'extremes'
          ? [...groups.values()]
          : [...groups.values()].sort((x, y) => y.w - x.w).slice(0, TABLE_MAX)
      const rowsTheirs: ReverseRow[] = tableGroups.map((g) => ({
        nature: g.s.nature,
        points: [...g.s.points] as Points,
        share: (workTheirs.points || workTheirs.nature) && theirSource !== 'extremes' ? g.w : null,
        fits: g.fits.map((f) => (g.w ? f / g.w : 0)),
      }))
      const chance = others.reduce((n, x, j) => n + x.w * share[j]!, 0)
      const columns = mergeColumns(
        rowsTheirs,
        theirItemPrior.map((x) => ({ items: [x.value], share: theirFixed ? null : x.w })),
      )
      // A tile's builds: its row's spreads at its column's items, each by how often it's run.
      const colItems = columns.map((c) => c.items.map((it) => theirItemPrior.findIndex((x) => x.value === it)))
      const inTile = (r: number, c: number) => {
        const si = new Set(tableGroups[r]?.si ?? [])
        const ii = new Set(colItems[c] ?? [])
        return (j: number) => (si.has(others[j]!.spread) && ii.has(others[j]!.itemIdx) ? others[j]!.w : 0)
      }
      link = {
        theirsAgainst(b) {
          const mi = Math.max(
            0,
            myItemList.findIndex((g) => g.includes(b.item)),
          )
          const gi = Math.max(
            0,
            myGroups.findIndex((g) => g.natures.includes(b.nature ?? NEUTRAL)),
          )
          const at = fitRow(mi, gi, b.points, new Float64Array(J))
          return tableGroups.map((_, r) =>
            columns.map((_, c) => {
              const w = inTile(r, c)
              let n = 0
              let d = 0
              for (let j = 0; j < J; j++) {
                n += w(j) * at[j]!
                d += w(j)
              }
              return d ? n / d : 0
            }),
          )
        },
        shapesAgainst: (r, c) => shown.map((x) => shapeFor(x.mi!, inTile(r, c))),
      }
      theirsResult = {
        // Both sides worked out: the opponent's answer is its table alone.
        grids: null,
        stats: statsTheirs,
        ranges: [],
        possible: chance > 0,
        // At its benchmarks, alike, no likelihood over them.
        chance: mineTotal && theirSource !== 'extremes' ? chance : null,
        rows: rowsTheirs,
        // Its items alike against every row one column, so only those changing what was entered stand apart.
        columns,
        itemsVary: !theirFixed,
        source: theirSource,
        curves: null,
        axes: null,
        shares: null,
      }
    }
    return {
      ours,
      rows: shown,
      againstSets,
      itemsVary: !myFixed,
      theirs: theirsResult,
      tooMany: false,
      link: workYours.points ? link : undefined,
      axes: workYours.points ? axes : undefined,
    }
  }

  function theirEffect(n: string | null, s: number): NatureEffect {
    return !s || !n ? 'neutral' : natureEffectOn(n, STATS[s]!)
  }

  return { total: Math.max(1, total), steps: steps() }
}

/**
 * A build of yours within the points a set has: the stats in play (`keep`) at the points worked out, the others as they
 * were set but taken down where the two together go over, a point at a time off the one with the most, Speed last (the
 * order can hang on it).
 */
function withinTotal(points: number[], keep: readonly number[]) {
  let over = points.reduce((n, p) => n + p, 0) - TOTAL_POINTS
  const free = [0, 1, 2, 3, 4].filter((s) => !keep.includes(s))
  for (const pool of [free, keep.includes(5) ? [] : [5]])
    while (over > 0) {
      let at = -1
      for (const s of pool) if (points[s]! > 0 && (at < 0 || points[s]! > points[at]!)) at = s
      if (at < 0) break
      points[at]!--
      over--
    }
}

/** Natures grouped by what they do to the stats in play, the first of each its representative. */
function groupNatures(
  natures: readonly string[],
  stats: readonly number[],
  effect: (n: string, s: number) => NatureEffect,
) {
  const groups = new Map<string, { rep: string; natures: string[] }>()
  for (const n of natures) {
    const key = stats.map((s) => effect(n, s)).join()
    const g = groups.get(key)
    if (g) g.natures.push(n)
    else groups.set(key, { rep: n, natures: [n] })
  }
  return [...groups.values()]
}

/**
 * The natures, those costing it least first: lowering the attack its moves don't use (with both kinds, or none, the lower
 * of the two), else lowering nothing, else its lower defense, then the other, then Speed, and the attack it uses last.
 * Of those alike, the one raising Speed, then a defense.
 */
function leastCostly(base: readonly number[], moves: readonly (MoveId | null)[]) {
  const kinds = new Set(moves.map((m) => m && MOVES[m]?.category))
  const physical = kinds.has('physical')
  const spare: StatId =
    physical !== kinds.has('special') ? (physical ? 'spa' : 'atk') : base[1]! >= base[3]! ? 'spa' : 'atk'
  const used: StatId = spare === 'atk' ? 'spa' : 'atk'
  const defenses: StatId[] = base[2]! <= base[4]! ? ['def', 'spd'] : ['spd', 'def']
  const lowered: (StatId | null)[] = [spare, null, ...defenses, 'spe', used]
  const raised: (StatId | null)[] = ['spe', 'def', 'spd', used, null, spare]
  const cost = (n: string) => {
    const e = natureEffects(n)
    return lowered.indexOf(e?.minus ?? null) * raised.length + raised.indexOf(e?.plus ?? null)
  }
  return [...NATURE_IDS].sort((a, b) => cost(a) - cost(b))
}

/** Your HP in percent before a hit, from your HP seen (in HP) and your HP points; none seen, your card's (`own`). */
function hpOf(before: number | undefined, base: readonly number[], points: readonly number[], own: number) {
  if (before === undefined) return own
  const max = statValue(base[0]!, points[0]!, 'neutral', true)
  return Math.min(100, Math.max(0.01, (before / max) * 100))
}

/** The opponent's spreads tried: its sets' (their nature as given, if it is; their points as given, if they are),
 * merged where alike, its most run; with none, its base forme's, else its extremes in the stats in play
 * (`opponentSpreads`). */
function theirSpreads(
  m: Fighter['member'],
  entry: PokemonMeta | undefined,
  baseEntry: PokemonMeta | undefined,
  work: OpponentUnknowns,
  stats: readonly number[],
  base: readonly number[],
) {
  const { spreads, source } = opponentSpreads(entry, baseEntry, m, work, stats, base)
  const list = spreads.map((s) => ({
    nature: work.nature ? s.nature : m.nature,
    points: work.points ? s.points : m.points,
    share: s.share ?? 0,
  }))
  const merged = new Map<string, { nature: string | null; points: readonly number[]; share: number }>()
  for (const s of list) {
    const key = `${s.nature}|${s.points.join('.')}`
    const was = merged.get(key)
    if (was) was.share += s.share
    else merged.set(key, { ...s })
  }
  // At its benchmarks, every one, in their order (the frailest first).
  const top =
    source === 'extremes'
      ? [...merged.values()]
      : [...merged.values()].sort((x, y) => y.share - x.share).slice(0, THEIR_SPREADS)
  const w = weighted(top.map((s) => ({ value: s, share: s.share })))
  return { spreads: w.map((x) => ({ nature: x.value.nature, points: x.value.points, w: x.w })), source }
}

/** Your sets as the meta runs them, at what's given of yours: to read the opponent's builds against. */
function mySets(
  m: Fighter['member'],
  entry: PokemonMeta | undefined,
  work: OpponentUnknowns,
  items: Weighted<ItemId | null>,
) {
  const spreads = (entry?.spreads ?? [])
    .filter((s) => work.nature || !m.nature || s.nature === m.nature)
    .map((s) => ({
      nature: work.nature ? s.nature : m.nature,
      points: work.points ? s.points : m.points,
      share: s.share ?? 0,
    }))
  const ws = weighted(spreads.map((s) => ({ value: s, share: s.share })))
  const base = ws.length ? ws : [{ value: { nature: m.nature, points: m.points, share: 1 }, w: 1 }]
  return base.flatMap((s) =>
    items.map((it) => ({ nature: s.value.nature, points: s.value.points, item: it.value, w: s.w * it.w })),
  )
}

/** Whether two of the calc's answers are alike. */
function same(a: Rolled | number | null, b: Rolled | number | null) {
  if (a === b) return true
  if (!a || !b || typeof a === 'number' || typeof b === 'number') return false
  if (a.saved !== b.saved || a.rolls.length !== b.rolls.length) return false
  for (let i = 0; i < a.rolls.length; i++) if (a.rolls[i] !== b.rolls[i]) return false
  return true
}

/** Every pick of one from each list; the array yielded is reused, so copied to be kept. */
function* product(lists: readonly (readonly number[])[]): Generator<number[]> {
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
