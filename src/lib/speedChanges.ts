// What would change who moves first between two Pokémon, and what wouldn't: every change to their setup, each on its own,
// with both Speeds after it (the speed comparison's pair, `SpeedChanges`).

import { ability, condition, item, type AbilityId, type PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { NATURE_EFFECTS, SPEED_ABILITIES, pointsToMoveFirst } from './speed'
import {
  buildSpeed,
  doublers,
  modButtons,
  modsOf,
  moveFirstKind,
  pointsText,
  toggled,
  works,
  type BuildToggle,
  type SpeedBuild,
} from './speedBuild'
import { movesBefore } from './speedLineup'
import type { NatureEffect } from './stats'

type Side = 'a' | 'b'
const SIDES = ['a', 'b'] as const
const otherOf = (s: Side): Side => (s === 'a' ? 'b' : 'a')

export interface ChangeMon {
  id: PokemonId
  build: SpeedBuild
}
/** Where a setup leaves the two: their Speeds, who moves first (none on a tie), and its Speed over the other's (under
 * Trick Room, below 0). */
export interface Standing {
  speeds: Record<Side, number>
  first: Side | null
  by: number
}
export interface SpeedChange extends Standing {
  key: string
  /** Whose it is: one's, both's, or neither's (Trick Room). */
  who: readonly Side[]
  /** Its name; a nature's its effect instead. */
  label: string
  effect: NatureEffect | null
  /** What it needs to be at work (a doubling ability's weather). */
  tip: string | null
  /** The Speed points it takes, and of which one: the one it'd have move first. None where the points don't matter. `short` for a phone. */
  takes: { side: Side; text: string; short: string } | null
}

/** A change to try, before it's known what it does. */
interface Try {
  key: string
  who: readonly Side[]
  kind: keyof typeof RANK
  label: string
  effect?: NatureEffect
  tip?: string
  a: SpeedBuild
  b: SpeedBuild
  trickRoom: boolean
}
/** The likeliest in play first. */
const RANK = {
  tailwind: 0,
  trickroom: 1,
  scarf: 2,
  doubled: 3,
  doubled2: 3,
  stageDown: 4,
  stageUp: 5,
  paralysis: 6,
  nature: 7,
  ironball: 8,
}
/** A "What wouldn't" shorter than this takes changes that couldn't matter, up to as many. */
const FEW = 4

const stageText = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'))

/** A modifier's name, without what it multiplies Speed by: the Speeds say it. */
function toggleName(id: PokemonId, k: BuildToggle) {
  if (k === 'scarf') return refName(item('choicescarf'))
  if (k === 'ironball') return refName(item('ironball'))
  if (k === 'tailwind') return refName(condition('tailwind'))
  if (k === 'paralysis') return refName(condition('par'))
  return refName(ability(doublers(id)[k === 'doubled' ? 0 : 1] as AbilityId))
}

/** Whether a Pokémon could have a modifier on top of its build's: not a second item or ability, nor Unburden at work
 * while it holds an item; and an Electric type can't be paralyzed. */
function canAdd({ id, build }: ChangeMon, k: BuildToggle) {
  // `toggled` takes off what clashes: anything gone but the one added is a clash.
  if (toggled(build.toggles, k).length !== build.toggles.length + 1) return false
  if (k === 'paralysis') return !(POKEMON[id].types as readonly string[]).includes('electric')
  const lostItem = (x: BuildToggle) =>
    (x === 'doubled' || x === 'doubled2') &&
    SPEED_ABILITIES[doublers(id)[x === 'doubled' ? 0 : 1] ?? '']?.when === 'itemLost'
  const held = (x: BuildToggle) => x === 'scarf' || x === 'ironball'
  return !build.toggles.some((x) => (held(k) && lostItem(x)) || (lostItem(k) && held(x)))
}

/** Every change to try on the two, one's own first (`lead`), then the other's, then both's and Trick Room. */
function tries(mons: Record<Side, ChangeMon>, trickRoom: boolean, lead: Side): Try[] {
  const now = { a: mons.a.build, b: mons.b.build, trickRoom }
  const list: Try[] = []
  /** The modifiers each could have, those on it to be tried off. */
  const open = (s: Side) =>
    modButtons(mons[s].id).filter((m) => mons[s].build.toggles.includes(m.key) || canAdd(mons[s], m.key))
  const flip = (s: Side, k: BuildToggle) => ({ ...mons[s].build, toggles: toggled(mons[s].build.toggles, k) })
  for (const s of [lead, otherOf(lead)]) {
    const { id, build } = mons[s]
    for (const m of open(s)) {
      const on = build.toggles.includes(m.key)
      const name = toggleName(id, m.key)
      list.push({
        ...now,
        key: `${s}:${m.key}`,
        who: [s],
        kind: m.key,
        label: on ? t('speed.without', { mod: name }) : name,
        tip: !on && (m.key === 'doubled' || m.key === 'doubled2') ? m.tip : undefined,
        [s]: flip(s, m.key),
      })
    }
    for (const step of [-1, 1]) {
      const stage = build.stage + step
      if (Math.abs(stage) > 6) continue
      list.push({
        ...now,
        key: `${s}:stage${step}`,
        who: [s],
        kind: step > 0 ? 'stageUp' : 'stageDown',
        label: build.stage
          ? t('compare.changes.stage', { from: stageText(build.stage), to: stageText(stage) })
          : t('speed.stageShort', { stage: stageText(stage) }),
        [s]: { ...build, stage },
      })
    }
    for (const effect of NATURE_EFFECTS)
      if (effect !== build.effect)
        list.push({
          ...now,
          key: `${s}:${effect}`,
          who: [s],
          kind: 'nature',
          label: '',
          effect,
          [s]: { ...build, effect },
        })
  }
  // Both's, where the two have it or neither does: with one on already, the other's own row is both.
  for (const k of ['tailwind', 'scarf'] as const) {
    if (!SIDES.every((s) => open(s).some((m) => m.key === k))) continue
    const on = mons.a.build.toggles.includes(k)
    if (on !== mons.b.build.toggles.includes(k)) continue
    const name = toggleName(mons.a.id, k)
    list.push({
      ...now,
      key: `both:${k}`,
      who: SIDES,
      kind: k,
      label: on ? t('speed.without', { mod: name }) : name,
      a: flip('a', k),
      b: flip('b', k),
    })
  }
  const tr = t('speed.mod.trickroom')
  list.push({
    ...now,
    key: 'trickroom',
    who: [],
    kind: 'trickroom',
    label: trickRoom ? t('speed.without', { mod: tr }) : tr,
    trickRoom: !trickRoom,
  })
  return list
}

/**
 * What would change who moves first between two Pokémon as they're set, and what wouldn't: each change tried alone and
 * put where its result at their current points has it, a tie a change as well, the likeliest in play first. Those that
 * couldn't matter (the first one sped up) are left out, but for a few where little else wouldn't.
 */
export function speedChanges(a: ChangeMon, b: ChangeMon, trickRoom: boolean) {
  const mons = { a, b }
  const standing = (x: { a: SpeedBuild; b: SpeedBuild; trickRoom: boolean }): Standing => {
    const speeds = { a: buildSpeed(a.id, x.a), b: buildSpeed(b.id, x.b) }
    const r = movesBefore(speeds.a, speeds.b, x.trickRoom)
    const first = r > 0 ? 'a' : r < 0 ? 'b' : null
    return { speeds, first, by: first ? speeds[first] - speeds[otherOf(first)] : 0 }
  }
  const now = standing({ a: a.build, b: b.build, trickRoom })
  const behind = now.first && otherOf(now.first)

  const rows = tries(mons, trickRoom, behind ?? 'a').map((x) => {
    const after = standing(x)
    const changes = after.first !== now.first
    // On one's own, it matters if it brings the two closer, or past each other.
    const lead = (s: Standing) => (s.speeds[now.first!] - s.speeds[behind!]) * (trickRoom ? -1 : 1)
    const matters = changes || x.who.length !== 1 || !now.first || lead(after) < lead(now)
    const { key, who, label } = x
    const row: SpeedChange = {
      ...after,
      key,
      who,
      label,
      effect: x.effect ?? null,
      tip: x.tip ?? null,
      takes: matters ? takes(x, after, changes, behind ?? after.first) : null,
    }
    return { row, changes, matters, rank: RANK[x.kind] }
  })
  /** The points of the one it'd have move first, after it. */
  function takes(x: Try, after: Standing, changes: boolean, side: Side | null) {
    if (!side || (changes && !after.first)) return null
    const { id } = mons[side]
    const target = after.speeds[otherOf(side)]
    const r = pointsToMoveFirst(POKEMON[id].stats[5], x[side].effect, modsOf(x[side], id), target, x.trickRoom)
    if (r && 'ties' in r)
      return {
        side,
        text: t('compare.changes.toTie', { points: r.ties }),
        short: t('compare.changes.toTieShort', { points: r.ties }),
      }
    if (!works(r) || moveFirstKind(r) !== 'some') return null
    const short =
      'from' in r ? t('compare.changes.from', { points: r.from }) : t('compare.changes.upTo', { points: r.upTo })
    const said = (amount: string) => (changes ? amount : t('speed.vsNeeds', { amount }))
    return { side, text: said(pointsText(r)), short: said(short) }
  }

  const byRank = (list: typeof rows) => list.sort((p, q) => p.rank - q.rank).map((r) => r.row)
  const stays = rows.filter((r) => !r.changes && r.matters)
  const idle = rows.filter((r) => !r.matters).sort((p, q) => p.rank - q.rank)
  const would = byRank(rows.filter((r) => r.changes))
  const wouldnt = byRank([...stays, ...idle.slice(0, Math.max(0, FEW - stays.length))])
  const speeds = [now, ...would, ...wouldnt].flatMap((r) => [r.speeds.a, r.speeds.b])
  return { now, would, wouldnt, scale: [Math.min(...speeds), Math.max(...speeds)] as const }
}
