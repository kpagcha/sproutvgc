// Showdown's battle log (sim/SIM-PROTOCOL.md) as events the page can word. A line it doesn't know is left out.

import type { LogEvent, MonRef, Roll, SideId } from './types'

export const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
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
/** Abilities that keep others from making a move: their line is about their holder, not one that can't move. */
export const KEEPERS = new Set(['armortail', 'queenlymajesty', 'dazzling', 'damp'])
/** Their lines name a move, and for PP how much of it; Symbiosis's, the item it gives. */
const ABOUT_MOVE = new Set(['disable', 'spite', 'eeriespell', 'forewarn', 'leppaberry', 'symbiosis'])
/** What takes or gives an item with a line for who has it now alone, whose it was only named in it. */
const MOVES_ITEM = new Set(['covet', 'magician', 'bestow'])
const BOOSTS: Record<string, 1 | -1> = { '-boost': 1, '-unboost': -1 }

/**
 * `lines` as events. `refOf` finds a Pokémon by the log's name for it ("p1a: Garchomp"), and `hp` holds each one's HP
 * before the lines, kept up to date as they're read.
 */
export function readLog(
  lines: readonly string[],
  refOf: (ident: string) => MonRef,
  hp: Map<MonRef, number>,
): { events: LogEvent[]; at: number[] } {
  const events: LogEvent[] = []
  /** The line each was read from. */
  const at: number[] = []
  let now = 0
  const isMon = (s: string | undefined) => !!s && /^p[12][a-c]?: /.test(s)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    now = i
    // A line for one side with the exact HP, then everyone's: the first is read.
    if (line.startsWith('|split|')) {
      const own = lines[i + 1]!
      i += 2
      read(own)
      continue
    }
    read(line)
  }
  return { events, at }

  function read(line: string) {
    const [, kind = '', ...rest] = line.split('|')
    const type = kind === 'cant' && KEEPERS.has(effectId(rest[1]) ?? '') ? '-block' : kind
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
    const add = (e: Omit<LogEvent, 'type' | 'minor'>) => {
      events.push({ type, minor, ...(from && { from }), ...e })
      at.push(now)
    }
    /** "104/172 brn", "0 fnt". */
    const health = (s: string | undefined) => {
      const [now, max] = (s ?? '').split(' ')[0]!.split('/').map(Number)
      return { hp: now ?? 0, maxhp: max }
    }
    // One that hits several names just the first: who it hit is on the lines under it.
    if (type === 'move')
      add({ who: refOf(a!), id: toId(b!), ...(isMon(c) && !tags.has('spread') && { target: refOf(c!) }) })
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
    } else if (type === '-transform') add({ who: refOf(a!), target: refOf(b!) })
    else if (type === '-fail' && a && events.filter((e) => !e.minor).at(-1)?.who === refOf(a) && b !== 'unboost')
      add({ who: refOf(a), own: true, ...(isMon(tags.get('of')) && { target: refOf(tags.get('of')!) }) })
    // Kept from being lowered (Clear Body), not a move that failed.
    else if (type === '-fail' && b === 'unboost') add({ who: refOf(a!), id: 'unboost' })
    // Said again as the berry weakens the hit it was eaten for.
    else if (type === '-enditem' && tags.has('weaken')) {
      const eaten = events.filter((e) => e.type === '-enditem' && e.who === refOf(a!) && e.id === effectId(b)).at(-1)
      if (eaten) eaten.how = 'weaken'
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
      // An item taken is kept silent (Thief, a Trick for nothing), as whoever has it now is said to.
      if (!tags.has('silent') || (type === '-enditem' && from)) {
        const loser = tags.get('of')
        if (type === '-item' && MOVES_ITEM.has(from ?? '') && loser) {
          events.push({ type: '-enditem', minor, from, who: refOf(loser), id: effectId(b) })
          at.push(now)
        }
        // Its new or added type is named after it: "typechange|Water", or "Fire/Flying".
        // One it lost is "???" (Burn Up).
        const types = /^type(change|add)$/.test(b ?? '') && c ? c.split('/').map(toId).filter(Boolean) : undefined
        const id = effectId(b)
        add({
          who: refOf(a!),
          id,
          ...(types && { types }),
          ...(c && ABOUT_MOVE.has(id!) && { move: toId(c), ...(Number(args[3]) && { n: Number(args[3]) }) }),
          ...(type === '-enditem' && tags.has('eat') && { how: 'eat' as const }),
          ...(type === '-ability' && from && { now: true }),
        })
      }
    } else if (MON_ONLY.has(type) && isMon(a)) add({ who: refOf(a!) })
  }
}

/** A roll before it's placed: `at`, how many lines the log had when it was made. */
export type Rolled = Omit<Roll, 'line' | 'own'> & { at: number }

/** Events that say nothing of their own on the page. */
const SILENT = new Set(['upkeep', 'detailschange', 'win', 'tie'])

/** Each roll on the event it decided: a hit, a crit or a damage roll on what the move did to that target, an ability's
 * on what it did. One that came to nothing (a berry not found, a Static that didn't trigger) has a line of its own,
 * where it was made. */
export function placeRolls(rolls: readonly Rolled[], events: readonly LogEvent[], at: readonly number[]): Roll[] {
  return rolls.map(({ at: made, ...r }) => {
    const next = at.findIndex((x) => x >= made)
    const after = next < 0 ? events.length : next
    const own = { ...r, line: after, own: true }
    const on = (line: number): Roll => (line < 0 ? own : { ...r, line, own: false })
    /** The part of the turn it was made in: from the move (or the like) before it to the next. */
    let from = after - 1
    while (from >= 0 && events[from]!.minor) from--
    let to = after
    while (to < events.length && events[to]!.minor) to++
    const find = (test: (e: LogEvent) => boolean, start = after, end = to) => {
      for (let i = start; i < end; i++) if (!SILENT.has(events[i]!.type) && test(events[i]!)) return i
      return -1
    }
    const move = from >= 0 && events[from]!.type === 'move' ? from : -1
    const hurt = (e: LogEvent) => e.type === '-damage' && !e.from && e.who === r.target
    switch (r.kind) {
      case 'tie':
        return on(find((e) => e.type === 'move' && r.options.some((o) => o.value === e.who), 0, events.length))
      case 'comesIn':
      case 'gender':
        return own
      case 'hits':
        return on(move)
      case 'target':
        // Picked just before the move's said to be used.
        return on(find((e) => e.type === 'move' && e.who === r.source, Math.max(move, 0), events.length))
      case 'hit':
      case 'crit':
      case 'damage': {
        const what = find((e) => hurt(e) || (e.type === '-miss' && e.target === r.target))
        if (what >= 0) return on(what)
        const other = find((e) => e.who === r.target)
        return on(other >= 0 ? other : move)
      }
      case 'secondary': {
        // Rolled once the damage is done.
        for (let i = after - 1; i > move && move >= 0; i--) if (hurt(events[i]!)) return on(i)
        return on(move)
      }
      default: {
        const about = (e: LogEvent) => !!r.effect && (e.id === r.effect || e.from === r.effect)
        const then = events[after]
        // What it made happen, or stopped, comes right after it.
        if (then && (about(then) || (then.who === r.source && ['cant', '-fail', '-singleturn'].includes(then.type))))
          return on(after)
        // How long it lasts is rolled right after it starts.
        if (r.kind === 'pick' && after && about(events[after - 1]!)) return on(after - 1)
        return own
      }
    }
  })
}
