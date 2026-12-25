// Showdown's battle log (sim/SIM-PROTOCOL.md) as events the page can word. A line it doesn't know is left out.

import type { LogEvent, MonRef, SideId } from './types'

const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
/** An effect's ID: "move: Light Screen", "item: Life Orb", "Sandstorm". */
const effectId = (s: string | undefined) => (s ? toId(s.replace(/^(move|ability|item|condition):/, '')) : undefined)

/** The lines that open a part of the turn; the rest go under them. */
const MAJOR = new Set(['move', 'switch', 'drag', 'cant', 'faint', 'win', 'tie', 'upkeep'])
/** Lines about a Pokémon and an effect alone: `|-status|POKEMON|EFFECT`. */
const EFFECTS = new Set([
  ...[
    'cant',
    '-status',
    '-curestatus',
    '-item',
    '-enditem',
    '-ability',
    '-start',
    '-end',
    '-singleturn',
    '-singlemove',
  ],
  ...['-activate', '-prepare', '-block'],
])
const MON_ONLY = new Set([
  'faint',
  '-crit',
  '-supereffective',
  '-resisted',
  '-immune',
  '-fail',
  '-mustrecharge',
  '-notarget',
])
const BOOSTS: Record<string, 1 | -1> = { '-boost': 1, '-unboost': -1 }

/**
 * `lines` as events. `refOf` finds a Pokémon by the log's name for it ("p1a: Garchomp"), and `hp` holds each one's HP
 * before the lines, kept up to date as they're read.
 */
export function readLog(
  lines: readonly string[],
  refOf: (ident: string) => MonRef,
  hp: Map<MonRef, number>,
): LogEvent[] {
  const events: LogEvent[] = []
  const isMon = (s: string | undefined) => !!s && /^p[12][a-c]?: /.test(s)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    // A line for one side with the exact HP, then everyone's: the first is read.
    if (line.startsWith('|split|')) {
      const own = lines[i + 1]!
      i += 2
      read(own)
      continue
    }
    read(line)
  }
  return events

  function read(line: string) {
    const [, type = '', ...rest] = line.split('|')
    const tags = new Map<string, string>()
    const args: string[] = []
    for (const a of rest) {
      const tag = /^\[(\w+)\] ?(.*)$/.exec(a)
      if (tag) tags.set(tag[1]!, tag[2]!)
      else args.push(a)
    }
    const [a, b, c] = args
    const minor = !MAJOR.has(type)
    const from = effectId(tags.get('from'))
    const add = (e: Omit<LogEvent, 'type' | 'minor'>) => events.push({ type, minor, ...(from && { from }), ...e })
    /** "104/172 brn", "0 fnt". */
    const health = (s: string | undefined) => {
      const [now, max] = (s ?? '').split(' ')[0]!.split('/').map(Number)
      return { hp: now ?? 0, maxhp: max }
    }
    if (type === 'move') add({ who: refOf(a!), id: toId(b!), ...(isMon(c) && { target: refOf(c!) }) })
    else if (type === 'switch' || type === 'drag') {
      const who = refOf(a!)
      const h = health(c)
      hp.set(who, h.hp)
      add({ who, species: toId(b!.split(',')[0]!), ...h })
    } else if (type === '-damage' || type === '-heal' || type === '-sethp') {
      const who = refOf(a!)
      const h = health(b)
      add({ who, before: hp.get(who), ...h })
      hp.set(who, h.hp)
    } else if (type in BOOSTS) add({ who: refOf(a!), stat: b, n: Number(c) * BOOSTS[type]! })
    else if (type === '-setboost') add({ who: refOf(a!), stat: b, n: Number(c) })
    else if (/^-(clear|invert|copy|swap)\w*boost$/.test(type)) {
      if (!tags.has('silent')) add({ ...(isMon(a) && { who: refOf(a!) }), ...(isMon(b) && { target: refOf(b!) }) })
    } else if (type === '-weather') {
      if (!tags.has('upkeep')) add({ id: toId(a!) })
    } else if (type === '-fieldstart' || type === '-fieldend') add({ id: effectId(a) })
    else if (type === '-sidestart' || type === '-sideend') add({ side: a!.slice(0, 2) as SideId, id: effectId(b) })
    else if (type === '-miss') add({ who: refOf(a!), ...(isMon(b) && { target: refOf(b!) }) })
    else if (type === '-hitcount') add({ who: refOf(a!), n: Number(b) })
    else if (type === '-mega') add({ who: refOf(a!) })
    else if (type === 'detailschange' || type === '-formechange')
      add({ who: refOf(a!), species: toId(b!.split(',')[0]!) })
    else if (type === 'upkeep' || type === 'win' || type === 'tie') add({})
    else if (EFFECTS.has(type) && isMon(a)) {
      if (!tags.has('silent')) {
        // Its new or added type is named after it: "typechange|Water", or "Fire/Flying".
        const types = /^type(change|add)$/.test(b ?? '') && c ? c.split('/').map(toId) : undefined
        add({ who: refOf(a!), id: effectId(b), ...(types && { types }) })
      }
    } else if (MON_ONLY.has(type) && isMon(a)) add({ who: refOf(a!) })
  }
}
