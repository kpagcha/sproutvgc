// A step's events as the log's lines, those that belong together on one: a stat change on several Pokémon or after the
// ability behind it, Pokémon coming in, a hit with how it landed, a berry with what it gave.

import { boostTail, boostTexts, effectName, eventText, hitNote, hpPct, mark, signed } from './words'
import { t } from '@/i18n'
import type { BattleView, LogEvent, MonRef } from './types'

export interface LogLine {
  /** With its Pokémon marked (`mark`). */
  text: string
  minor: boolean
  /** The events it says. */
  events: number[]
  /** A move used, for its line to be drawn as one. */
  move?: { who: MonRef; id: string; target?: MonRef }
  /** One that fainted with no hit to say it on. */
  ko?: MonRef
  /** A change in HP: drawn as a bar, with what it was from or how it landed, and whether it was its last. */
  hp?: { who: MonRef; from: number; to: number; said: string; notes: string[]; ko: boolean }
}

/** An event's change in HP, in percent; in HP when it's too small to show. */
function hpOf(e: LogEvent, view: BattleView, notes: string[]): LogLine['hp'] {
  if (!e.who || !['-damage', '-heal', '-sethp'].includes(e.type)) return undefined
  const max = e.maxhp ?? view.mons.find((m) => m.ref === e.who)!.maxhp
  const [before, now] = [e.before ?? 0, e.hp ?? 0]
  const [from, to] = [hpPct(before, max), hpPct(now, max)]
  return {
    who: e.who,
    from,
    to,
    said: from === to ? `${signed(now - before)} HP` : `${from}% → ${to}%`,
    notes: [...(e.from ? [effectName(e.from)] : []), ...notes],
    ko: false,
  }
}

const NOTES = new Set(['-supereffective', '-resisted', '-crit'])
const sameFrom = (a: LogEvent, b: LogEvent) => a.from === b.from
const BOOSTS = new Set(['-boost', '-unboost'])

/** Whether an event only says again what the move over it did: "uses Protect", then its Protect. */
export function isEcho(events: readonly LogEvent[], i: number): boolean {
  const e = events[i]!
  if (!['-singleturn', '-singlemove', '-start'].includes(e.type)) return false
  for (let k = i - 1; k >= 0; k--)
    if (!events[k]!.minor) return events[k]!.type === 'move' && events[k]!.who === e.who && events[k]!.id === e.id
  return false
}

/** The lines of `events`, up to and with `upTo`; none joined across an event in `apart` (a roll's own line goes before it). */
export function linesOf(
  events: readonly LogEvent[],
  view: BattleView,
  upTo: number,
  apart: ReadonlySet<number>,
  /** The events a roll is shown on: said, whatever they say. */
  rolled: ReadonlySet<number> = new Set(),
): LogLine[] {
  const out: (LogLine & {
    kind?: 'boost' | 'ability' | 'switch' | 'given'
    who: string[]
    tail?: string
    changes?: LogEvent[]
  })[] = []
  /** How each Pokémon's next hit lands. */
  const notes = new Map<string, { text: string; at: number }[]>()
  const hurt = (e: LogEvent) => e.type === '-damage' && !e.from
  /** Whether the hit an event is about comes later in the same part of the turn. */
  const hitAfter = (i: number) => {
    for (let k = i + 1; k < events.length && events[k]!.minor; k++)
      if (hurt(events[k]!) && events[k]!.who === events[i]!.who) return true
    return false
  }
  for (const [i, e] of events.entries()) {
    if (i > upTo) break
    const who = e.who ?? ''
    if (NOTES.has(e.type) && hitAfter(i)) {
      notes.set(who, [...(notes.get(who) ?? []), { text: hitNote(e), at: i }])
      continue
    }
    // How it was set to start is on the field: a line for all of it.
    if (e.given) {
      const last = out.at(-1)
      if (last?.kind === 'given') last.events.push(i)
      else out.push({ text: t('sim.log.given'), minor: false, events: [i], kind: 'given', who: [] })
      continue
    }
    // Its last HP gone is said there, not on a line of its own.
    const lastHit = e.type === 'faint' && !apart.has(i) ? out.filter((l) => l.hp?.who === who).at(-1) : undefined
    if (lastHit?.hp?.to === 0) {
      lastHit.hp.ko = true
      lastHit.events.push(i)
      continue
    }
    const text = eventText(e, view)
    if (!text || (isEcho(events, i) && !rolled.has(i))) continue
    const next = events[i + 1]
    if (e.type === '-enditem' && next?.type === '-heal' && next.who === e.who && next.from === e.id) continue
    const last = apart.has(i) ? undefined : out.at(-1)
    if (e.who && BOOSTS.has(e.type) && e.n) {
      const tail = boostTail(e)
      if (last?.kind === 'boost' && last.tail === tail && !last.who.includes(who)) {
        last.who.push(who)
        last.changes = undefined
        last.text = `${last.who.map((x) => mark(x)).join(' ')} ${tail}`
        last.events.push(i)
        continue
      }
      if (
        last?.kind === 'boost' &&
        last.changes &&
        last.who.length === 1 &&
        last.who[0] === who &&
        sameFrom(last.changes[0]!, e)
      ) {
        last.changes.push(e)
        last.tail = undefined
        last.text = `${mark(who)} ${boostTexts(last.changes.map((x) => ({ stat: x.stat!, n: x.n! }))).join(', ')}${last.changes[0]!.from ? ` (${effectName(last.changes[0]!.from)})` : ''}`
        last.events.push(i)
        continue
      }
      if ((last?.kind === 'boost' || last?.kind === 'ability') && last.who.length === 1 && last.who[0] === who) {
        last.text += `, ${tail}`
        last.tail = undefined
        // An ability's own change is its last: what follows is something else's.
        if (last.kind === 'ability') last.kind = undefined
        last.events.push(i)
        continue
      }
      out.push({
        text: `${mark(who)} ${tail}`,
        minor: e.minor,
        events: [i],
        kind: 'boost',
        who: [who],
        tail,
        changes: [e],
      })
      continue
    }
    if (e.type === 'switch' && last?.kind === 'switch' && last.who[0]!.slice(0, 2) === who.slice(0, 2)) {
      last.who.push(who)
      last.text = eventText({ ...e, type: 'switch', n: last.who.length }, view).replace(
        mark(who),
        last.who.map((x) => mark(x)).join(' '),
      )
      last.events.push(i)
      continue
    }
    const landed = hurt(e) ? (notes.get(who) ?? []) : []
    if (landed.length) notes.delete(who)
    out.push({
      text: [text, ...landed.map((x) => x.text)].join(', '),
      minor: e.minor,
      events: [...landed.map((x) => x.at), i],
      move: e.type === 'move' && e.id && e.who ? { who: e.who, id: e.id, target: e.target } : undefined,
      ko: e.type === 'faint' ? e.who : undefined,
      hp: hpOf(
        e,
        view,
        landed.map((x) => x.text),
      ),
      kind: e.type === '-ability' ? 'ability' : e.type === 'switch' ? 'switch' : undefined,
      who: [who],
    })
  }
  return out
}
