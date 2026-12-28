// A battle of the simulator from the reader's side: each side's Pokémon as the team builder has them, how it starts (a
// damage calc played out), and its steps. As the simulator takes it (`scriptOf`), and in the page's URL, so a battle is a
// link: the teams and the start as the damage calculator writes its sides and field (`calcState.ts`; several Pokémon a
// side, `!` between them), the steps packed in `p`.

import { POKEMON } from '@/data/pokemon'
import type { MetaData } from '@/data/meta'
import { decodeField, decodeFighter, encodeField, encodeFighter } from '@/lib/calcState'
import {
  BOOSTED,
  emptyField,
  emptyFighter,
  type Battlefield,
  type FieldEffect,
  type Fighter,
  type SideEffect,
  type Terrain,
  type Weather,
} from '@/lib/fighter'
import { BROUGHT, setsAs, type Member } from '@/lib/team'
import type { Action, Actions, BattleView, Begin, BeginSide, MonRef, Script, SideId, SimSet, Step } from './types'

export const SIDES = ['p1', 'p2'] as const
export type Steps = Script['steps']

/** How it starts, off the damage calculator: its field, and what each side's first Pokémon had. */
export interface Start {
  field: Battlefield
  p1: Fighter | null
  p2: Fighter | null
}
export interface Setup {
  /** Those brought, the first two leading. */
  members: Record<SideId, Member[]>
  start: Start | null
  /** What its random rolls come from (`Script`). */
  seed: number
}
/** Luck of its own for a battle. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 32)

export const WEATHER_IDS: Record<Weather, string> = {
  '': '',
  Sun: 'sunnyday',
  Rain: 'raindance',
  Sand: 'sandstorm',
  Snow: 'snowscape',
}
export const TERRAIN_IDS: Record<Terrain, string> = {
  '': '',
  Electric: 'electricterrain',
  Grassy: 'grassyterrain',
  Psychic: 'psychicterrain',
  Misty: 'mistyterrain',
}
export const FIELD_IDS: Partial<Record<FieldEffect, string>> = {
  gravity: 'gravity',
  magicRoom: 'magicroom',
  wonderRoom: 'wonderroom',
  trickRoom: 'trickroom',
}
/** What lasts on a side; the rest of the calc's is an ally's or one turn's. */
export const SIDE_IDS: Partial<Record<SideEffect, string>> = {
  reflect: 'reflect',
  lightScreen: 'lightscreen',
  auroraVeil: 'auroraveil',
  tailwind: 'tailwind',
  stealthRock: 'stealthrock',
}
const present = <T>(x: T | undefined): x is T => x !== undefined

function beginSide(f: Fighter | null): BeginSide {
  if (!f) return {}
  const boosts = Object.fromEntries(BOOSTED.map((stat, i) => [stat, f.boosts[i]!] as const).filter(([, n]) => n))
  return {
    ...(f.hp < 100 && { hp: f.hp }),
    ...(f.status && { status: f.status }),
    ...(Object.keys(boosts).length && { boosts }),
    conditions: [...f.side.map((s) => SIDE_IDS[s]).filter(present), ...Array<string>(f.spikes).fill('spikes')],
  }
}
/** The start as the simulator takes it; null when there's nothing to it. */
export function beginOf(start: Start | null): Begin | null {
  if (!start) return null
  const { field } = start
  const begin: Begin = {
    ...(field.weather && { weather: WEATHER_IDS[field.weather] }),
    ...(field.terrain && { terrain: TERRAIN_IDS[field.terrain] }),
    field: field.effects.map((e) => FIELD_IDS[e]).filter(present),
    sides: { p1: beginSide(start.p1), p2: beginSide(start.p2) },
  }
  const plain = (s: BeginSide | undefined) => !s?.hp && !s?.status && !s?.boosts && !s?.conditions?.length
  const nothing = !begin.weather && !begin.terrain && !begin.field!.length && SIDES.every((s) => plain(begin.sides[s]))
  return nothing ? null : begin
}

function simSet(m: Member): SimSet {
  const abilities = POKEMON[m.pokemon!].abilities
  return {
    species: m.pokemon!,
    item: m.item ?? '',
    // A Mega's ability, as team lists often give it, isn't the one it comes in with.
    ability: m.ability && abilities.includes(m.ability) ? m.ability : abilities[0]!,
    nature: m.nature ?? '',
    moves: m.moves.filter((x) => x !== null),
    points: [...m.points],
  }
}
export const scriptOf = (setup: Setup, steps: Steps): Script => ({
  teams: { p1: setup.members.p1.map(simSet), p2: setup.members.p2.map(simSet) },
  begin: beginOf(setup.start),
  steps,
  seed: setup.seed,
})
export const stepsOf = (steps: readonly Step[]): Steps =>
  steps.map(({ actions, chosen, luck }) => ({ actions, chosen, luck }))

/** A set with stat points of its own: its most used spread, at its nature if it has one. */
export function withPoints(m: Member, data: MetaData | null): Member {
  const spreads = data?.[setsAs(m)!]?.spreads ?? data?.[m.pokemon!]?.spreads
  const spread = spreads?.find((s) => s.nature === m.nature) ?? spreads?.[0]
  return spread ? { ...m, nature: m.nature ?? spread.nature, points: [...spread.points] as Member['points'] } : m
}

/** The steps once a Pokémon's set changed: a move of its replaced is the one now in its place, everywhere it was used, with
 * its rolls. */
export function withMoves(steps: readonly Step[], ref: MonRef, before: Member, after: Member): Steps {
  const now = new Map<string, string>()
  before.moves.forEach((old, i) => {
    const to = after.moves[i]
    if (old && to && old !== to && !after.moves.includes(old)) now.set(old, to)
  })
  const side = ref.slice(0, 2) as SideId
  return stepsOf(steps).map(({ actions, chosen, luck }, k) => {
    if (!actions || !now.size) return { actions, chosen, luck }
    const slot = steps[k - 1]!.after.mons.find((m) => m.ref === ref)?.slot
    const own = actions[side].map((a, i) =>
      i === slot && a.do === 'move' ? { ...a, move: now.get(a.move) ?? a.move } : a,
    )
    const rolls = Object.entries(chosen).map(([key, value]) => {
      const parts = key.split('|')
      if (parts[1] === ref && now.has(parts[2]!)) parts[2] = now.get(parts[2]!)!
      return [parts.join('|'), value] as const
    })
    return { actions: { ...actions, [side]: own }, chosen: Object.fromEntries(rolls), luck }
  })
}

/** A battle before it's been played again: who was brought, the first two out, everything else a stand-in to be drawn as not
 * known yet (`SimField`'s `loading`). */
export function outlineOf(members: Setup['members']): BattleView {
  const mons = SIDES.flatMap((side) =>
    members[side].map((m, i) => ({
      ref: `${side}:${i}` as MonRef,
      species: m.pokemon!,
      hp: 100,
      maxhp: 100,
      status: '',
      item: m.item ?? '',
      ability: '',
      boosts: {},
      on: [],
      slot: i < 2 ? i : null,
      fainted: false,
      ...(i < 2 && { speed: { now: 100, own: 100 } }),
    })),
  )
  return { turn: 0, mons, weather: null, terrain: null, field: [], sides: { p1: [], p2: [] }, winner: null }
}

// ---------- In the URL ----------

export interface SimQuery {
  a?: string
  b?: string
  f?: string
  p?: string
  /** What the reader called each side, if anything (`useSideNames`). */
  na?: string
  nb?: string
}

/** An action as text: `rockslide`, `flareblitz,1`, `earthquake,,m` Mega Evolving, `>2` switching to its third. */
function packAction(a: Action): string {
  if (a.do === 'pass') return ''
  if (a.do === 'switch') return `>${a.to.split(':')[1]}`
  return [a.move, a.target ?? '', a.mega ? 'm' : ''].join(',').replace(/,+$/, '')
}
function unpackAction(s: string, side: SideId): Action {
  if (!s) return { do: 'pass' }
  if (s[0] === '>') return { do: 'switch', to: `${side}:${Number(s.slice(1)) || 0}` }
  const [move = '', target, mega] = s.split(',')
  return { do: 'move', move, ...(target && { target: Number(target) }), ...(mega && { mega: true }) }
}

async function through(bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer())
}
/** With random rolls, a step's `luck` too, and the battle's seed on the first. */
type Packed = [p1: string[], p2: string[], chosen: Record<string, string>, luck?: number | null, seed?: number]
async function packSteps(steps: Steps, seed: number): Promise<string> {
  const random = steps.some((s) => s.luck !== undefined)
  const rows = steps.map(({ actions, chosen, luck }, i): Packed => [
    actions?.p1.map(packAction) ?? [],
    actions?.p2.map(packAction) ?? [],
    chosen,
    ...((!i && random ? [luck ?? null, seed] : luck === undefined ? [] : [luck]) as [number?, number?]),
  ])
  const bytes = await through(new TextEncoder().encode(JSON.stringify(rows)), new CompressionStream('deflate-raw'))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
async function unpackSteps(p: string): Promise<{ steps: Steps; seed: number }> {
  const text = atob(p.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = await through(
    Uint8Array.from(text, (c) => c.charCodeAt(0)),
    new DecompressionStream('deflate-raw'),
  )
  const rows = JSON.parse(new TextDecoder().decode(bytes)) as Packed[]
  const steps = rows.map(([p1, p2, chosen, luck], i) => ({
    actions: i
      ? ({ p1: p1.map((a) => unpackAction(a, 'p1')), p2: p2.map((a) => unpackAction(a, 'p2')) } as Actions)
      : null,
    chosen,
    ...(typeof luck === 'number' && { luck }),
  }))
  return { steps, seed: rows[0]?.[4] ?? newSeed() }
}

const packSide = (members: readonly Member[], first: Fighter | null) =>
  members.map((m, i) => encodeFighter(!i && first ? { ...first, member: m } : emptyFighter(m))).join('!')
function unpackSide(s: unknown): Fighter[] {
  if (typeof s !== 'string') return []
  return s
    .split('!')
    .slice(0, BROUGHT)
    .flatMap((x) => decodeFighter(x) ?? [])
}

/** The teams and the start a query has, a damage calc's or a battle's. */
export function setupOf(query: Record<string, unknown>): Omit<Setup, 'seed'> {
  const sides = { p1: unpackSide(query.a), p2: unpackSide(query.b) }
  const start = { field: decodeField(query.f), p1: sides.p1[0] ?? null, p2: sides.p2[0] ?? null }
  return {
    members: { p1: sides.p1.map((f) => f.member), p2: sides.p2.map((f) => f.member) },
    start: beginOf(start) && start,
  }
}
export async function queryOf({ members, start, seed }: Setup, steps: Steps): Promise<SimQuery> {
  const f = encodeField(start?.field ?? emptyField())
  return {
    a: packSide(members.p1, start?.p1 ?? null),
    b: packSide(members.p2, start?.p2 ?? null),
    ...(f && { f }),
    p: await packSteps(steps, seed),
  }
}
/** The battle a query has: null when it has none, or not one that can be read. */
export async function battleOf(query: Record<string, unknown>): Promise<{ setup: Setup; steps: Steps } | null> {
  const setup = setupOf(query)
  if (typeof query.p !== 'string' || !setup.members.p1.length || !setup.members.p2.length) return null
  try {
    const { steps, seed } = await unpackSteps(query.p)
    return { setup: { ...setup, seed }, steps }
  } catch {
    return null
  }
}
