// What a Pokémon needs at each nature effect, as a small points bar: a thin strip from no Speed points (its left end)
// to all of them (its right), filled over the points that do it, a short tick across it at each point that only ties;
// one build alone, a dot at its points. Over it, its points in short: "≤15", "≥5", "any", "5–20", one number; only a
// tie, "=16"; none, "✕"; a tie besides, "=16" after it. The speed solver's map draws them under its chart, and what
// each of yours needs to move before every opponent.

import { t } from '@/i18n'
import type { Fit } from './speedReverse'
import { MAX_POINTS, type NatureEffect } from './stats'

/** Each nature effect's column on a grid of lines (after an icon and a Speed), so the lines' chips line up. */
export const NATURE_COLUMNS: Record<NatureEffect, number> = { up: 3, neutral: 4, down: 5 }
/** Where a point's slot starts on the strip, and how wide one is, in percent: 0 to 32, each a slot. */
export const slotAt = (p: number) => (Math.max(0, Math.min(MAX_POINTS + 1, p)) / (MAX_POINTS + 1)) * 100
const span = (pts: number[]) => {
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  return lo === hi ? String(lo) : `${lo}–${hi}`
}

export interface Dial {
  effect: NatureEffect
  column: number
  runs: { from: number; to: number; fit: Fit }[]
  /** The points only tying, a tick each. */
  ties: number[]
  /** One build alone: a dot at its points. */
  needle: { at: number; fit: Fit } | null
  label: string
  tie: string | null
  out: boolean
  aria: string
}

export interface DialCandidate {
  effect: NatureEffect
  points: number
  fit: Fit
}

/** A dial per nature effect the candidates have, in their order; `words` its aria label's text, if any. */
export function dialsOf(candidates: readonly DialCandidate[], words?: (e: NatureEffect) => string | null): Dial[] {
  const effects = [...new Set(candidates.map((c) => c.effect))]
  return effects.map((effect) => {
    const at = candidates.filter((c) => c.effect === effect).sort((p, q) => p.points - q.points)
    // Its runs of points alike, a stretch each.
    const runs: Dial['runs'] = []
    for (const c of at) {
      const last = runs[runs.length - 1]
      if (last && last.fit === c.fit && last.to === c.points - 1) last.to = c.points
      else runs.push({ from: c.points, to: c.points, fit: c.fit })
    }
    const wins = at.filter((c) => c.fit === 'fits').map((c) => c.points)
    const ties = at.filter((c) => c.fit === 'tie').map((c) => c.points)
    const one = at.length === 1 ? at[0]! : null
    let label: string
    if (one) label = one.fit === 'no' ? '✕' : one.fit === 'tie' ? `=${one.points}` : String(one.points)
    else if (!wins.length) label = ties.length ? `=${span(ties)}` : '✕'
    else {
      const lo = Math.min(...wins)
      const hi = Math.max(...wins)
      label =
        lo === 0 && hi === MAX_POINTS
          ? t('reverse.dial.any')
          : lo === 0
            ? `≤${hi}`
            : hi === MAX_POINTS
              ? `≥${lo}`
              : span(wins)
    }
    const tie = wins.length && ties.length && !one ? `=${span(ties)}` : null
    const said = words?.(effect)
    return {
      effect,
      column: NATURE_COLUMNS[effect],
      runs: one ? [] : runs.filter((r) => r.fit === 'fits'),
      // A tick across the strip at each point only tying.
      ties: one ? [] : ties,
      needle: one ? { at: one.points, fit: one.fit } : null,
      label,
      tie,
      out: !wins.length && !ties.length,
      aria: `${t(`speed.effect.${effect}`)}: ${said ?? `${label}${tie ? `, ${tie}` : ''}`}`,
    }
  })
}

/** A Speed read as the same chips: at each nature effect, a dot at the points giving it (a stretch, filled), in the
 * color of how it goes; its text ("11 pts", "can't"). */
export function probeDial(effect: NatureEffect, pts: readonly number[], fit: Fit, text: string, out: boolean): Dial {
  const lo = pts.length ? Math.min(...pts) : 0
  const hi = pts.length ? Math.max(...pts) : 0
  return {
    effect,
    column: NATURE_COLUMNS[effect],
    runs: pts.length && lo !== hi ? [{ from: lo, to: hi, fit }] : [],
    ties: [],
    needle: pts.length && lo === hi ? { at: lo, fit } : null,
    label: text,
    tie: null,
    out,
    aria: `${t(`speed.effect.${effect}`)}: ${text}`,
  }
}

/**
 * What a side needs, from every build it could have and how each goes: its Speed in short ("≤ 148", "≥ 154", "109–148",
 * "= 152"; "✕" when none do it), what's said after it ("(over 152)": a tie just past an end it can't step to the next
 * Speed of, a nature's bump being 2), or null when every Speed it could have does.
 */
export function needOf(candidates: readonly (DialCandidate & { speed: number })[]) {
  const all = candidates.map((c) => c.speed)
  if (!all.length) return null
  const [min, max] = [Math.min(...all), Math.max(...all)]
  const wins = candidates.filter((c) => c.fit === 'fits').map((c) => c.speed)
  const ties = [...new Set(candidates.filter((c) => c.fit === 'tie').map((c) => c.speed))].sort((x, y) => x - y)
  if (!wins.length && !ties.length) return { short: '✕', shortNote: null }
  const base = wins.length ? wins : ties
  const [lo, hi] = [Math.min(...base), Math.max(...base)]
  const tieOut = wins.length ? ties.filter((x) => x < lo || x > hi) : []
  if (lo === min && hi === max && !tieOut.length) return null
  const over = ties.find((x) => x < lo && lo - x > 1 && x === Math.max(...ties.filter((y) => y < lo)))
  const under = ties.find((x) => x > hi && x - hi > 1 && x === Math.min(...ties.filter((y) => y > hi)))
  const shortNote =
    wins.length && hi === max && over !== undefined
      ? t('reverse.speed.over', { n: over })
      : wins.length && lo === min && under !== undefined
        ? t('reverse.speed.under', { n: under })
        : null
  const short = lo === hi ? `= ${lo}` : lo === min ? `≤ ${hi}` : hi === max ? `≥ ${lo}` : `${lo}–${hi}`
  return { short, shortNote }
}
