// What the checks share: random numbers, Pokémon and choices to play battles with, and the report.

import { readFileSync } from 'node:fs'
import { run } from '../../src/lib/sim/engine.ts'
import type {
  Actions,
  Action,
  Ask,
  Command,
  LogEvent,
  MonRef,
  Session,
  SideId,
  SimSet,
} from '../../src/lib/sim/types.ts'

const GENERATED = new URL('../../src/data/generated/', import.meta.url)
const read = <T>(file: string) => JSON.parse(readFileSync(new URL(`${file}.json`, GENERATED), 'utf8')) as T

interface PokemonData {
  abilities: string[]
  battleOnly?: string
  mega?: unknown
  cosmetic?: unknown
}
export const POKEMON = read<Record<string, PokemonData>>('pokemon.data')
export const LEARNS = read<Record<string, string[]>>('pokemon.learnsets')
export const MOVES = read<Record<string, { category: string; accuracy?: number; priority?: number }>>('moves.data')
export const ITEMS = read<Record<string, { megas?: Record<string, string> }>>('items.data')
export const MOVE_NAMES = read<Record<string, string>>('moves.names.en')
/** The regulation's entries of a category. */
export const legal = (category: 'moves' | 'abilities' | 'items') =>
  Object.entries(read<Record<string, { available?: boolean }>>(category)).flatMap(([id, x]) =>
    x.available ? [id] : [],
  )
/** Those that can be brought. */
export const SPECIES = Object.keys(POKEMON).filter((id) => {
  const { battleOnly, mega, cosmetic } = POKEMON[id]
  return !battleOnly && !mega && !cosmetic && LEARNS[id]?.length
})
const LEGAL_ITEMS = legal('items')

/** Random numbers that come out the same for the same seed (mulberry32). */
export class Rng {
  private state: number
  constructor(seed: number) {
    this.state = Math.imul(seed, 0x9e3779b1) >>> 0
  }
  /** From 0 up to 1. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  below(n: number): number {
    return Math.floor(this.next() * n)
  }
  pick<T>(list: readonly T[]): T {
    return list[this.below(list.length)]
  }
}

export interface Found {
  counts: Record<string, number>
  problems: [what: string, { times: number; example: string }][]
}
/** What a check counted, and what didn't match: each kind of problem once, with how often and its first example. */
export class Report {
  private counts: Record<string, number> = {}
  private problems = new Map<string, { times: number; example: string }>()
  count(what: string, n = 1) {
    this.counts[what] = (this.counts[what] ?? 0) + n
  }
  problem(what: string, example: unknown, times = 1) {
    const known = this.problems.get(what)
    if (known) known.times += times
    else this.problems.set(what, { times, example: typeof example === 'string' ? example : JSON.stringify(example) })
  }
  add({ counts, problems }: Found) {
    for (const [what, n] of Object.entries(counts)) this.count(what, n)
    for (const [what, { times, example }] of problems) this.problem(what, example, times)
  }
  found(): Found {
    return { counts: this.counts, problems: [...this.problems].sort((a, b) => b[1].times - a[1].times) }
  }
}

export interface Run {
  rng: Rng
  report: Report
  /** Its battles are split in `parts`, each in a worker: which this is, from 0. */
  part: number
  parts: number
  /** How many times the usual battles to play. */
  times: number
}
export interface Check {
  parts: number
  run(on: Run): void | Promise<void>
}

export interface SetOptions {
  /** Moves to come up more often than the rest it learns. */
  want?: ReadonlySet<string>
  /** Items to pick from rather than any. */
  items?: readonly string[]
  /** The least of its moves, from 0 to 1, to be attacks, where it learns them. */
  attacks?: number
}
/** A Pokémon with moves it learns, an ability it has and any item, its own Mega Stone half the time. */
export function randomSet(rng: Rng, { want, items = LEGAL_ITEMS, attacks = 0 }: SetOptions = {}): SimSet {
  const species = rng.pick(SPECIES)
  const learns = LEARNS[species]
  const wanted = learns.filter((id) => want?.has(id))
  const hits = learns.filter((id) => MOVES[id].category !== 'status')
  const moves = new Set<string>()
  for (let i = 0; i < 40 && moves.size < 4; i++) {
    const from = wanted.length && rng.next() < 0.6 ? wanted : hits.length && rng.next() < attacks ? hits : learns
    moves.add(rng.pick(from))
  }
  const stones = LEGAL_ITEMS.filter((id) => ITEMS[id]?.megas?.[species])
  return {
    species,
    item: stones.length && rng.below(2) ? rng.pick(stones) : rng.pick(items),
    ability: rng.pick(POKEMON[species].abilities),
    nature: 'serious',
    moves: [...moves],
    points: rng.below(2) ? [32, 0, 1, 0, 1, 32] : [2, 20, 4, 20, 4, 16],
  }
}
export const randomTeams = (rng: Rng, options?: SetOptions, size = 4): Record<SideId, SimSet[]> => {
  const team = () => Array.from({ length: size }, () => randomSet(rng, options))
  return { p1: team(), p2: team() }
}

const PROTECTS = new Set([
  'protect',
  'detect',
  'spikyshield',
  'kingsshield',
  'banefulbunker',
  'silktrap',
  'burningbulwark',
])
/** Moves aimed at one Pokémon of the reader's choice. */
const CHOSEN = new Set(['normal', 'any', 'adjacentFoe'])
export interface Chosen {
  move: string
  mega: boolean
  target?: number
}
/** Random choices for both sides, and the move of each Pokémon that makes one. */
export function randomActions(
  rng: Rng,
  ask: Ask,
  { switches = 0.06, protects = 0.3 } = {},
): { actions: Actions; chosen: Map<MonRef, Chosen> } {
  const chosen = new Map<MonRef, Chosen>()
  const side = (id: SideId): Action[] => {
    const { slots, bench } = ask.sides[id]
    const used = new Set<MonRef>()
    let evolved = false
    return slots.map((slot, k): Action => {
      if (slot.kind === 'none') return { do: 'pass' }
      const free = bench.filter((x) => !used.has(x))
      if (slot.kind === 'switch' || (slot.canSwitch && free.length && rng.next() < switches)) {
        if (!free.length) return { do: 'pass' }
        const to = rng.pick(free)
        used.add(to)
        return { do: 'switch', to }
      }
      const can = slot.moves.filter((m) => !m.disabled)
      const others = can.filter((m) => !PROTECTS.has(m.id))
      const { id: move, target: kind = '' } = rng.pick(others.length && rng.next() > protects ? others : can)
      const mega = !!slot.mega && !evolved && rng.below(3) > 0
      evolved ||= mega
      const own = -1 - k
      const allyThere = slots.length > 1 && slots[1 - k].kind !== 'none'
      const target = CHOSEN.has(kind)
        ? kind !== 'adjacentFoe' && allyThere && rng.next() < 0.08
          ? -1 - (1 - k)
          : 1 + rng.below(2)
        : kind === 'adjacentAllyOrSelf'
          ? allyThere
            ? -1 - rng.below(2)
            : own
          : undefined
      chosen.set(slot.mon, { move, mega, target })
      return { do: 'move', move, target, mega }
    })
  }
  return { actions: { p1: side('p1'), p2: side('p2') }, chosen }
}

/** Has the simulator do it, or reports that it wouldn't. */
export function attempt(report: Report, command: Command): Session | null {
  try {
    return run(command)
  } catch (e) {
    report.problem(`The simulator refused to ${command.do}: ${(e as Error).message}`, command)
    return null
  }
}
/** A battle of those teams, its rolls at random (`luck`) or each at its likeliest. */
export const start = (report: Report, teams: Record<SideId, SimSet[]>, seed: number, random: boolean) =>
  attempt(report, {
    do: 'load',
    script: { teams, begin: null, seed, steps: random ? [{ actions: null, chosen: {}, luck: 0 }] : [] },
  })
/** Whether a turn begins, rather than Pokémon coming in partway through or after one. */
export const isTurn = (ask: Ask) => [...ask.sides.p1.slots, ...ask.sides.p2.slots].some((x) => x.kind === 'move')

/** What came of the move, or the like, at `i`: the lines under it, up to where the end of the turn begins to show. */
export function under(events: readonly LogEvent[], i: number): LogEvent[] {
  const out: LogEvent[] = []
  for (const e of events.slice(i + 1)) {
    // Attacks made turns ago land there.
    if (!e.minor || (e.type === '-end' && ['futuresight', 'doomdesire'].includes(e.id ?? ''))) break
    out.push(e)
  }
  return out
}
/** An attack's hits on `target` among the lines under it. */
export const hitsOn = (events: readonly LogEvent[], target: MonRef) =>
  events.filter((e) => e.type === '-damage' && !e.from && e.who === target && e.before! > e.hp!)
/** Whether nothing came of a move, by the lines under it; one whose own line says it worked (After You) did something. */
export const cameToNothing = (events: readonly LogEvent[], move: string) =>
  events.length > 0 &&
  events.every(
    (e) =>
      ['-fail', '-immune', '-block'].includes(e.type) ||
      (e.type === '-activate' && !!e.id && e.id !== move && e.id !== 'trapped'),
  )
/** Events in short, for a problem's example. */
export const brief = (events: readonly LogEvent[]) =>
  events
    .slice(0, 12)
    .map(
      (e) =>
        `${e.type}${e.id ? ` ${e.id}` : ''}${e.from ? ` (${e.from})` : ''} ${e.who ?? ''}${e.hp === undefined ? '' : ` ${e.before}→${e.hp}`}`,
    )
    .join(' | ')
