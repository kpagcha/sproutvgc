// The meta from Smogon's usage stats (notes/reference/usage-stats.md): Pokémon Showdown's ladder for a regulation's format over
// each month it has (`smogon` in `sources.json`), as a snapshot per month and rating cutoff, in the shape
// `src/data/meta.ts` reads.
// Each snapshot takes the month's `chaos` JSON (usage and sets, weighted by the cutoff) and its usage table (how often
// each Pokémon is brought, counted over every player whatever the cutoff). A month's files never change once
// published, so they're cached by month.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const STATS = 'https://www.smogon.com/stats'
const PROVIDER = { name: 'Smogon', url: 'https://www.smogon.com/' }

/** The rating cutoffs Smogon publishes, a snapshot each. */
const CUTOFFS = [1760, 1630, 1500, 0] as const

/** How much of each list to keep: Smogon's own moveset files show about as much. Less than 1% is noise. Speeds are
 * kept whole (`speeds`), as the app adds them up: what's left out would be left out of its totals too. */
const KEEP = { list: 10, spreads: 6, min: 0.01, natures: 6, natureMin: 0.05 }
// Its moves, every one over `KEEP.min`: its meta page shows its whole movepool with the share of each (its sets' view
// the top `KEEP.list` of them).
const KEEP_MOVES = Infinity

// What `src/data/meta.ts` reads (`MetaSnapshot`, `PokemonMeta`), with IDs as plain strings.
export interface Snapshot {
  id: string
  kind: 'showdown'
  provider: { name: string; url: string }
  regulation: string
  from: string
  to: string
  /** A month of the ladder, or a regulation's months added up, or a family's (M-A's, M-B's and M-C's). */
  period: 'month' | 'regulation' | 'family'
  /** The regulations a family's adds up, those with months, in the order they began. */
  regulations?: string[]
  cutoff: number
  battles: number
  capabilities: string[]
  unweighted: string[]
  previous?: string
  history?: string
}
interface Share {
  id: string
  share: number
}
export interface MetaEntry {
  rank: number
  usage: number
  brought?: number
  moves: Share[]
  items: Share[]
  abilities: Share[]
  teammates: Share[]
  spreads: { nature: string; points: number[]; share: number }[]
  speeds: { points: number; nature: string; share: number }[]
  natures: Share[]
  pooled: { points: number[]; mult: number[]; natures?: Record<string, number[]> }
  prev?: { rank: number; usage?: number }
  /** In a family's snapshot, the regulations it was legal in, when not all of those it adds up. */
  legalIn?: string[]
}

/** What the dex has, to check Smogon's names and IDs against: a Pokémon's ID by its name, or whether an ID exists. */
export interface Known {
  pokemon: (name: string) => string | undefined
  moves: ReadonlySet<string>
  items: ReadonlySet<string>
  abilities: ReadonlySet<string>
}

type Get = (url: string) => Promise<Buffer | null>

// `chaos` JSON: weights by ID (Pokémon by name), not shares.
export interface Chaos {
  info: { 'number of battles': number }
  data: Record<
    string,
    {
      usage: number
      /** The teams with it, whatever their rating. */
      'Raw count': number
      Abilities: Record<string, number>
      Items: Record<string, number>
      Moves: Record<string, number>
      Teammates: Record<string, number>
      Spreads: Record<string, number>
    }
  >
}

export class Smogon {
  private cache: string
  private get: Get
  /** The format's ID, Showdown's format name made an ID ("gen9championsvgc2026regmc"). */
  private format: string
  constructor(cache: string, get: Get, format: string) {
    this.cache = cache
    this.get = get
    this.format = format
  }

  /** Every month with stats for the format, oldest first: a regulation's run of them, as the newest found back to
   * the first before it with none, looking no further back than the year its name gives ("vgc2026"). */
  async months(): Promise<string[]> {
    const listing = (await this.get(`${STATS}/`))!.toString('utf8')
    const all = [...new Set([...listing.matchAll(/href="(\d{4}-\d{2})\/"/g)].map((m) => m[1]!))].sort().reverse()
    const since = this.format.match(/vgc(\d{4})/)?.[1] ?? ''
    const found: string[] = []
    for (const month of all.filter((m) => m >= since)) {
      if (await this.get(`${STATS}/${month}/${this.format}-0.txt`)) found.push(month)
      else if (found.length) break
    }
    return found.reverse()
  }

  /** A file of the month's stats, through the cache. */
  private async file(month: string, path: string): Promise<string> {
    const cached = join(this.cache, month, path)
    if (!existsSync(cached)) {
      const body = await this.get(`${STATS}/${month}/${path}`)
      if (!body) throw new Error(`Smogon has no ${month}/${path}`)
      mkdirSync(dirname(cached), { recursive: true })
      writeFileSync(cached, body)
    }
    return readFileSync(cached, 'utf8')
  }

  /** A month's `chaos` JSON at a cutoff alone. */
  async chaos(month: string, cutoff: number): Promise<Chaos> {
    return JSON.parse(await this.file(month, `chaos/${this.format}-${cutoff}.json`)) as Chaos
  }

  /** A month's raw stats, what its snapshots are made of: each cutoff's `chaos` JSON and the brought counts. */
  async raw(month: string): Promise<Raw> {
    // How often each Pokémon is brought (appears in battle) when on a team: unweighted, so any cutoff's table has it.
    const brought = new Map<string, { raw: number; real: number }>()
    for (const [, name, raw, real] of (await this.file(month, `${this.format}-0.txt`)).matchAll(
      /^\|\s*\d+\s*\|\s*(.+?)\s*\|\s*[\d.]+%\s*\|\s*(\d+)\s*\|\s*[\d.]+%\s*\|\s*(\d+)\s*\|/gm,
    )) {
      brought.set(name!, { raw: Number(raw), real: Number(real) })
    }
    const chaos = new Map<number, Chaos>()
    for (const cutoff of CUTOFFS) chaos.set(cutoff, await this.chaos(month, cutoff))
    return { brought, chaos }
  }

  /**
   * The month's snapshots, a cutoff each, by snapshot ID (`smogon-<regulation>-<month>-<cutoff>`). Stops on any name or
   * ID the dex doesn't have when `strict` (the current regulation's); else leaves them out, saying so (a past
   * regulation's, which may have what the dex no longer does).
   */
  async snapshots(month: string, regulation: string, known: Known, strict: boolean) {
    return this.build(month, await this.raw(month), regulation, known, strict)
  }

  /** The month's snapshots from its raw stats, as `snapshots`. */
  build(month: string, raw: Raw, regulation: string, known: Known, strict: boolean) {
    return build(raw, known, strict, {
      id: `smogon-${slug(regulation)}-${month}`,
      regulation,
      from: `${month}-01`,
      to: monthEnd(month),
      period: 'month',
      what: `Smogon's ${month} stats of Regulation ${regulation}`,
    })
  }
}

/** A month's last day, as an ISO date ("2026-09-30" for "2026-09"). */
export function monthEnd(month: string): string {
  const [year, mon] = month.split('-').map(Number) as [number, number]
  return `${month}-${String(new Date(Date.UTC(year, mon, 0)).getUTCDate()).padStart(2, '0')}`
}

/** A month's raw stats (`Smogon.raw`), or several months' added up (`RawTotal`). */
export interface Raw {
  /** Each Pokémon's games on a team and those it was brought in, by name, unweighted. */
  brought: Map<string, { raw: number; real: number }>
  /** Each cutoff's `chaos` JSON. */
  chaos: Map<number, Chaos>
}

/**
 * A month's raw stats with only the Pokémon `legal` accepts, by name. A regulation's last month can have a few teams
 * with the next one's Pokémon, as Showdown takes them in the old format too around the change (M-C's December had 34
 * teams with Regidrago, new to M-D), which would pass for Pokémon it had.
 */
export function onlyLegal(raw: Raw, legal: (name: string) => boolean): { raw: Raw; left: string[] } {
  const left = new Set<string>()
  const keep = <T>(list: Record<string, T>) => Object.fromEntries(Object.entries(list).filter(([name]) => legal(name)))
  const chaos = new Map<number, Chaos>()
  for (const [cutoff, c] of raw.chaos) {
    for (const name of Object.keys(c.data)) if (!legal(name)) left.add(name)
    const data = Object.entries(keep(c.data)).map(([name, d]) => [name, { ...d, Teammates: keep(d.Teammates) }])
    chaos.set(cutoff, { ...c, data: Object.fromEntries(data) as Chaos['data'] })
  }
  return { raw: { brought: new Map([...raw.brought].filter(([name]) => legal(name))), chaos }, left: [...left] }
}

/**
 * Months' raw stats added up, as one month's, a month at a time (so only the total stays in memory, not every month):
 * every weight summed, so the shares made of them are the whole period's exactly (each month counting by its own
 * battles), none of each month's floors and cuts applied yet. A Pokémon's usage, a share of teams, is its weight over
 * the teams' weight, which each month's own usage gives back (its Pokémon's weights over their usage, summed).
 */
export class RawTotal {
  private brought = new Map<string, { raw: number; real: number }>()
  private cutoffs = new Map<
    number,
    { data: Chaos['data']; weight: Map<string, number>; teams: number; battles: number }
  >()
  /** How many months it adds up. */
  months = 0

  add(r: Raw) {
    this.months++
    for (const [name, b] of r.brought) {
      const sum = this.brought.get(name) ?? { raw: 0, real: 0 }
      this.brought.set(name, { raw: sum.raw + b.raw, real: sum.real + b.real })
    }
    for (const [cutoff, c] of r.chaos) {
      let t = this.cutoffs.get(cutoff)
      if (!t) this.cutoffs.set(cutoff, (t = { data: {}, weight: new Map(), teams: 0, battles: 0 }))
      let w = 0
      let u = 0
      for (const [name, d] of Object.entries(c.data)) {
        const total = sum(d.Abilities)
        t.weight.set(name, (t.weight.get(name) ?? 0) + total)
        w += total
        u += d.usage
        const into = (t.data[name] ??= {
          usage: 0,
          'Raw count': 0,
          Abilities: {},
          Items: {},
          Moves: {},
          Teammates: {},
          Spreads: {},
        })
        into['Raw count'] += d['Raw count']
        for (const list of LISTS) for (const [k, x] of Object.entries(d[list])) into[list][k] = (into[list][k] ?? 0) + x
      }
      if (u) t.teams += w / u
      t.battles += c.info['number of battles']
    }
  }

  /** The total, as a month's raw stats. */
  raw(): Raw {
    const chaos = new Map<number, Chaos>()
    for (const [cutoff, t] of this.cutoffs) {
      for (const [name, d] of Object.entries(t.data)) d.usage = t.teams ? t.weight.get(name)! / t.teams : 0
      chaos.set(cutoff, { info: { 'number of battles': t.battles }, data: t.data })
    }
    return { brought: this.brought, chaos }
  }
}

const LISTS = ['Abilities', 'Items', 'Moves', 'Teammates', 'Spreads'] as const
const sum = (weights: Record<string, number>) => Object.values(weights).reduce((a, b) => a + b, 0)
/** A regulation as an ID's part: "mc" for "M-C". */
export const slug = (regulation: string) => regulation.toLowerCase().replace(/[^a-z0-9]/g, '')

/** What a snapshot made of raw stats is, besides what they say: `id` is its ID but the cutoff, appended to it. */
export interface Period {
  id: string
  regulation: string
  from: string
  to: string
  period: Snapshot['period']
  /** The regulations it adds up, for a family's. */
  regulations?: string[]
  /** What it is, for the error naming what the dex lacks. */
  what: string
}

/** The snapshots of raw stats (a month's, or several added up), a cutoff each: what `src/data/meta.ts` reads. */
export function build(raw: Raw, known: Known, strict: boolean, p: Period) {
  const unknown = new Set<string>()
  const pokemon = (name: string) => {
    const id = known.pokemon(name)
    if (!id) unknown.add(`Pokémon "${name}"`)
    return id
  }
  const result: { snapshot: Snapshot; data: Record<string, MetaEntry> }[] = []
  for (const cutoff of CUTOFFS) {
    const chaos = raw.chaos.get(cutoff)
    if (!chaos) continue
    /** The heaviest entries of a weight list, as shares of `total`, keeping those `keep` accepts. */
    const top = (weights: Record<string, number>, total: number, n: number, keep: (id: string) => boolean) =>
      Object.entries(weights)
        .sort((a, b) => b[1] - a[1])
        .filter(([id, w]) => w / total >= KEEP.min && keep(id))
        .slice(0, n)
        .map(([id, w]) => ({ id, share: round(w / total) }))
    /** What its sets put into Speed, from every spread (the long tail of them is most of the sets): stat points and
     * nature, as shares, every one of them (but those too rare to show at the shares' precision), so they add up to
     * all of its sets. Lists in the app leave out the rare ones themselves. */
    const speeds = (spreads: Record<string, number>, total: number) => {
      const weights = new Map<string, number>()
      for (const [spread, w] of Object.entries(spreads)) {
        const [nature, points] = spread.split(':') as [string, string]
        const key = `${points.split('/')[5]}:${nature.toLowerCase()}`
        weights.set(key, (weights.get(key) ?? 0) + w)
      }
      return [...weights]
        .sort((a, b) => b[1] - a[1])
        .map(([key, w]) => {
          const [points, nature] = key.split(':') as [string, string]
          return { points: Number(points), nature, share: round(w / total) }
        })
        .filter((s) => s.share > 0)
    }
    /** Its sets pooled into one, every spread counting by its weight: per stat, the mean of the nature's multiplier
     * and the points' mean under it (the mean of points × multiplier, over the multiplier's mean), so its mean stat is
     * (base + 20 + points) × multiplier, HP's base + 75 + points: what the damage calculator's Every set is at. */
    const pooled = (spreads: Record<string, number>) => {
      let total = 0
      const mult = [0, 0, 0, 0, 0, 0]
      const pm = [0, 0, 0, 0, 0, 0]
      const byNature = new Map<string, { w: number; points: number[] }>()
      for (const [spread, w] of Object.entries(spreads)) {
        const [nature, points] = spread.split(':') as [string, string]
        const effect = NATURE_EFFECTS[nature.toLowerCase()]
        const p = points.split('/').map(Number)
        total += w
        let n = byNature.get(nature.toLowerCase())
        if (!n) byNature.set(nature.toLowerCase(), (n = { w: 0, points: [0, 0, 0, 0, 0, 0] }))
        n.w += w
        p.forEach((x, i) => (n.points[i]! += w * x))
        STAT_KEYS.forEach((stat, i) => {
          const m = effect?.[0] === stat ? 1.1 : effect?.[1] === stat ? 0.9 : 1
          mult[i]! += w * m
          pm[i]! += w * m * (p[i] ?? 0)
        })
      }
      if (!total) return { points: [0, 0, 0, 0, 0, 0], mult: [1, 1, 1, 1, 1, 1] }
      // Its common natures' own mean points, for a nature set with its points averaged: those on enough of its sets.
      const natures = [...byNature]
        .filter(([, n]) => n.w / total >= KEEP.natureMin)
        .sort((a, b) => b[1].w - a[1].w)
        .slice(0, KEEP.natures)
      return {
        points: pm.map((x, i) => Math.round((x / mult[i]!) * 100) / 100),
        mult: mult.map((x) => round(x / total)),
        ...(natures.length && {
          natures: Object.fromEntries(
            natures.map(([id, n]) => [id, n.points.map((x) => Math.round((x / n.w) * 100) / 100)]),
          ),
        }),
      }
    }
    /** Its natures, from every spread, as shares, the rare ones left out. */
    const natures = (spreads: Record<string, number>, total: number) => {
      const weights = new Map<string, number>()
      for (const [spread, w] of Object.entries(spreads)) {
        const nature = spread.split(':')[0]!.toLowerCase()
        weights.set(nature, (weights.get(nature) ?? 0) + w)
      }
      return [...weights]
        .sort((a, b) => b[1] - a[1])
        .map(([id, w]) => ({ id, share: round(w / total) }))
        .filter((x) => x.share >= KEEP.min)
        .slice(0, KEEP.list)
    }
    const check = (set: ReadonlySet<string>, what: string) => (id: string) => {
      if (!set.has(id)) unknown.add(`${what} "${id}"`)
      return set.has(id)
    }

    const data: Record<string, MetaEntry> = {}
    const ranked = Object.entries(chaos.data).sort((a, b) => b[1].usage - a[1].usage)
    ranked.forEach(([name, d], i) => {
      const id = pokemon(name)
      if (!id) return
      // Every set has one ability, so theirs add up to the Pokémon's total weight.
      const total = sum(d.Abilities)
      const teammates = top(d.Teammates, total, KEEP.list, (n) => !!pokemon(n))
      const b = raw.brought.get(name)
      data[id] = {
        rank: i + 1,
        usage: round(d.usage),
        brought: b ? round(b.real / b.raw) : undefined,
        moves: top(d.Moves, total, KEEP_MOVES, (m) => m !== '' && check(known.moves, 'move')(m)),
        // "nothing": no item.
        items: top(d.Items, total, KEEP.list, (it) => it !== 'nothing' && check(known.items, 'item')(it)),
        abilities: top(d.Abilities, total, KEEP.list, check(known.abilities, 'ability')),
        teammates: teammates.map((t) => ({ ...t, id: pokemon(t.id)! })),
        spreads: top(d.Spreads, total, KEEP.spreads, () => true).map(({ id, share }) => {
          const [nature, points] = id.split(':') as [string, string]
          return { nature: nature.toLowerCase(), points: points.split('/').map(Number), share }
        }),
        speeds: speeds(d.Spreads, total),
        // Its natures from every spread: the long tail of spreads is most of the sets, so its top spreads, a few
        // percent each, don't say what its natures are.
        natures: natures(d.Spreads, total),
        pooled: pooled(d.Spreads),
      }
    })
    result.push({
      snapshot: {
        id: `${p.id}-${cutoff}`,
        kind: 'showdown' as const,
        provider: PROVIDER,
        regulation: p.regulation,
        ...(p.regulations ? { regulations: p.regulations } : {}),
        from: p.from,
        to: p.to,
        period: p.period,
        cutoff,
        battles: chaos.info['number of battles'],
        capabilities: ['usage', 'brought', 'moves', 'items', 'abilities', 'teammates', 'spreads', 'speeds', 'natures'],
        unweighted: ['brought'],
      },
      data,
    })
  }
  if (unknown.size) {
    const msg = `${p.what} name what the dex hasn't: ${[...unknown].join(', ')}`
    if (strict) throw new Error(msg)
    console.warn(`${msg} (left out)`)
  }
  return result
}

/**
 * Each snapshot's previous one (`previous`): the one before it in its series (the same source, regulation, players and
 * kind of period); for a regulation's first, the last of the regulation before it in its family (M-A, M-B and M-C are
 * all Regulation M's: M-C's first month follows M-B's last, even the same month), so the trends run on across them.
 * Each Pokémon then gets its rank and usage there (`prev`); one it doesn't have is new to it. The family's first has
 * neither. Works on any adapter's snapshots, by what they say of themselves.
 */
export function withPrevious(index: Record<string, Snapshot>, data: Record<string, Record<string, MetaEntry>>) {
  // The series of each family, by source, players and kind of period, its regulations in the order they began.
  const families = new Map<string, Snapshot[][]>()
  for (const list of seriesOf(index).values()) {
    const s = list[0]!
    const key = [s.provider.name, family(s.regulation), s.cutoff, s.period].join('|')
    families.set(key, [...(families.get(key) ?? []), list])
  }
  for (const lists of families.values()) {
    lists.sort((a, b) => a[0]!.from.localeCompare(b[0]!.from) || a[0]!.regulation.localeCompare(b[0]!.regulation))
    lists.forEach((list, j) => {
      list.forEach((s, i) => {
        const before = i ? list[i - 1] : lists[j - 1]?.at(-1)
        if (!before) return
        s.previous = before.id
        const then = data[before.id]!
        for (const [id, m] of Object.entries(data[s.id]!)) {
          const p = then[id]
          if (p) m.prev = { rank: p.rank, usage: p.usage }
        }
      })
    })
  }
}

/** A regulation's family: "M" for "M-A", "M-B" and "M-C"; one without a letter after it is its own. */
export const family = (regulation: string) => regulation.replace(/-[A-Z]$/i, '')

/**
 * The snapshots by series (the same source, regulation, players and kind of period), each series' in order, by a key
 * naming it ("smogon-mb-1760-month").
 */
function seriesOf(index: Record<string, Snapshot>): Map<string, Snapshot[]> {
  const series = new Map<string, Snapshot[]>()
  for (const s of Object.values(index)) {
    const key = [s.provider.name, s.regulation, s.cutoff, s.period]
      .join('-')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
    series.set(key, [...(series.get(key) ?? []), s])
  }
  for (const list of series.values()) list.sort((a, b) => a.from.localeCompare(b.from))
  return series
}

/**
 * Each family's history (`meta/history/<key>.json`): every Pokémon's rank and usage in each snapshot of its series
 * across the family's regulations (M-A's, M-B's and M-C's months, one run each, the regulations in the order they
 * began), null where it wasn't, for a Pokémon's page to draw. Each snapshot is given its history's key (`history`); one
 * alone in it has none to draw, and no history.
 */
export function histories(index: Record<string, Snapshot>, data: Record<string, Record<string, MetaEntry>>) {
  const families = new Map<string, Snapshot[][]>()
  // Months alone: a regulation's or a family's months added up are given the history of their months (below).
  const months = Object.fromEntries(Object.entries(index).filter(([, s]) => s.period === 'month'))
  for (const list of seriesOf(months).values()) {
    const s = list[0]!
    const key = [s.provider.name, family(s.regulation), s.cutoff, s.period]
      .join('-')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
    families.set(key, [...(families.get(key) ?? []), list])
  }
  const files: Record<string, Record<string, ([number, number] | null)[]>> = {}
  for (const [key, lists] of families) {
    lists.sort((a, b) => a[0]!.from.localeCompare(b[0]!.from) || a[0]!.regulation.localeCompare(b[0]!.regulation))
    const list = lists.flat()
    if (list.length < 2) continue
    const ids = new Set(list.flatMap((s) => Object.keys(data[s.id]!)))
    files[key] = Object.fromEntries(
      [...ids].sort().map((id) => [
        id,
        list.map((s) => {
          const m = data[s.id]![id]
          return m ? [m.rank, m.usage] : null
        }),
      ]),
    )
    for (const s of list) s.history = key
  }
  // What adds months up has the history of its family's months at its cutoff.
  for (const s of Object.values(index)) {
    if (s.period === 'month') continue
    const key = [s.provider.name, family(s.regulation), s.cutoff, 'month']
      .join('-')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
    if (files[key]) s.history = key
  }
  return files
}

/** Shares to 4 decimals (0.01%): finer is noise, and it keeps the files small. */
const round = (x: number) => Math.round(x * 1e4) / 1e4

/** The stats in a spread's order, as Smogon writes them (HP/Atk/Def/SpA/SpD/Spe). */
const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const
/** The stat each nature raises and the one it lowers (the neutral five left out): the games', fixed since Gen 3. */
const NATURE_EFFECTS: Record<string, readonly [string, string]> = {
  lonely: ['atk', 'def'],
  adamant: ['atk', 'spa'],
  naughty: ['atk', 'spd'],
  brave: ['atk', 'spe'],
  bold: ['def', 'atk'],
  impish: ['def', 'spa'],
  lax: ['def', 'spd'],
  relaxed: ['def', 'spe'],
  modest: ['spa', 'atk'],
  mild: ['spa', 'def'],
  rash: ['spa', 'spd'],
  quiet: ['spa', 'spe'],
  calm: ['spd', 'atk'],
  gentle: ['spd', 'def'],
  careful: ['spd', 'spa'],
  sassy: ['spd', 'spe'],
  timid: ['spe', 'atk'],
  hasty: ['spe', 'def'],
  jolly: ['spe', 'spa'],
  naive: ['spe', 'spd'],
}
