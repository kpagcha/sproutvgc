// The part of a turn being played out, as its panel shows it: what opened it (a move, a switch, a Mega Evolution) and
// all that has come of it so far, by Pokémon: its HP from what it had to what it has, and tags for the rest.

import { t } from '@/i18n'
import { isEcho } from './lines'
import { boostTail, effectName, eventText, hitNote } from './words'
import type { BattleView, LogEvent, MonRef } from './types'

export interface PartRow {
  mon: MonRef
  /** Its HP before the part and now, in percent; none when it didn't change. */
  hp: { from: number; to: number } | null
  tags: string[]
  fainted: boolean
}
export interface Part {
  /** Where it starts: tells one part from the next. */
  key: number
  head: LogEvent | null
  rows: PartRow[]
  /** What isn't about a Pokémon's HP or a tag of its own, the latest last, Pokémon marked. */
  lines: string[]
}

/** Those that go under what caused them, though the log has them on their own. */
const UNDER = new Set(['faint', 'upkeep', 'win', 'tie'])
const opens = (e: LogEvent) => (!e.minor && !UNDER.has(e.type)) || e.type === '-mega'
const HEALTH = new Set(['-damage', '-heal', '-sethp'])
/** Whole percents, never 0 for one still standing. */
const pct = (hp: number, max: number) => Math.ceil((hp / max) * 100)

export function partOf(events: readonly LogEvent[], views: readonly BattleView[], i: number): Part {
  let start = i
  while (start >= 0 && !opens(events[start]!)) start--
  const rows = new Map<MonRef, PartRow>()
  const rowOf = (mon: MonRef) => {
    if (!rows.has(mon)) rows.set(mon, { mon, hp: null, tags: [], fainted: false })
    return rows.get(mon)!
  }
  const tag = (mon: MonRef, text: string) => {
    const { tags } = rowOf(mon)
    if (!tags.includes(text)) tags.push(text)
  }
  const lines: string[] = []
  for (let k = start + 1; k <= i; k++) {
    const e = events[k]!
    const view = views[k]!
    if (e.given || isEcho(events, k)) continue
    if (e.who && HEALTH.has(e.type)) {
      const max = e.maxhp ?? view.mons.find((m) => m.ref === e.who)!.maxhp
      const row = rowOf(e.who)
      row.hp = { from: row.hp?.from ?? pct(e.before ?? 0, max), to: pct(e.hp ?? 0, max) }
      if (e.from) tag(e.who, effectName(e.from))
    } else if (e.who && ['-crit', '-supereffective', '-resisted'].includes(e.type)) tag(e.who, hitNote(e))
    else if (e.who && e.type === 'faint') rowOf(e.who).fainted = true
    else if (e.who && (e.type === '-boost' || e.type === '-unboost') && e.n) tag(e.who, boostTail(e))
    else if (e.who && e.type === '-status') tag(e.who, effectName(e.id!))
    else if (e.who && e.type === '-immune') tag(e.who, t('sim.noEffect') + (e.from ? ` (${effectName(e.from)})` : ''))
    else if (e.type === '-miss' && e.target) tag(e.target, t('sim.roll.misses'))
    else {
      const next = events[k + 1]
      // A berry eaten: beside the HP it's about to give.
      if (e.who && e.type === '-enditem' && next?.type === '-heal' && next.who === e.who && next.from === e.id) {
        tag(e.who, effectName(e.id!))
        continue
      }
      const text = eventText(e, view)
      if (text) lines.push(text)
    }
  }
  return { key: start, head: events[start] ?? null, rows: [...rows.values()], lines }
}
