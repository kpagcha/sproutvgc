import { TYPES, chart, type Multiplier, type TypeId } from '@/data/types'
import { typeName } from '@/i18n'

export const MULTIPLIERS: Multiplier[] = [0, 0.25, 0.5, 1, 2, 4]

export function effectiveness(atk: TypeId, def: readonly TypeId[]): Multiplier {
  let m = 1
  for (const d of def) m *= chart(atk, d)
  return m as Multiplier
}

export function formatMult(m: number): string {
  if (m === 0.25) return '¼×'
  if (m === 0.5) return '½×'
  return `${m}×`
}

/** A type chart cell's text: blank for neutral, so the chart's other multipliers stand out. */
export function chartCellText(m: number): string {
  return m === 1 ? '' : m === 0.5 ? '½' : String(m)
}

/** CSS class used to color a multiplier cell. */
export function multClass(m: number): string {
  return `m-${String(m).replace('.', '_')}`
}

export function typesLabel(types: readonly TypeId[]): string {
  return types.map(typeName).join('/')
}

export type Profile = Record<Multiplier, TypeId[]>

function emptyProfile(): Profile {
  return { 0: [], 0.25: [], 0.5: [], 1: [], 2: [], 4: [] }
}

/** Every attacking type grouped by its multiplier against `def`. */
export function defensiveProfile(def: readonly TypeId[]): Profile {
  const p = emptyProfile()
  for (const atk of TYPES) p[effectiveness(atk, def)].push(atk)
  return p
}

/** Every defending type grouped by the multiplier `atk` deals to it. */
export function attackProfile(atk: TypeId): Profile {
  const p = emptyProfile()
  for (const def of TYPES) p[chart(atk, def) as Multiplier].push(def)
  return p
}

/** The best multiplier any of `atks` reaches against `def`. */
export function bestAgainst(atks: readonly TypeId[], def: readonly TypeId[]): Multiplier {
  return Math.max(0, ...atks.map((a) => effectiveness(a, def))) as Multiplier
}
