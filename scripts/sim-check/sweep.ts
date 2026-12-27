// Every move, ability and item of the regulation, each in a battle built around it: what Showdown's log and state have,
// against what the page's lines say.

import { readLog } from '../../src/lib/sim/log.ts'
import type { Ask, LogEvent, MonRef, Step } from '../../src/lib/sim/types.ts'
import { State, type Battle } from '../../vendor/showdown-sim/index.js'
import {
  attempt,
  isTurn,
  ITEMS,
  LEARNS,
  MOVE_NAMES,
  legal,
  POKEMON,
  randomActions,
  randomSet,
  SPECIES,
  start,
  type Check,
} from './lib.ts'
import { loadWords } from './words.ts'

/** Lines of Showdown's log that aren't of the battle, or that another line says. */
const NOT_SAID = [
  /^\|?$/,
  /^\|t:\|/,
  /^\|(split|turn|start|gametype|gen|tier|rule|player|teamsize|clearpoke|poke|teampreview|request|inactive|debug)\b/,
  /^\|(uhtml|uhtmlchange|-anim|-hint|-ohko)\b/,
  /\[silent\]|\[upkeep\]|\[weaken\]/,
  // Seen on the field: Ally Switch's places, Illusion's end (the log has it as itself from the start), an ability gone.
  /^\|(swap|replace|-endability)\|/,
  // Said by their move's own line.
  /^\|-fieldactivate\|/,
]
/** Effects in Showdown's state that aren't on the field by those names, each with why. */
const NOT_SHOWN = new Set([
  // Shown under another: the recharge, the move being made or locked into, the trapping move, the Choice item.
  ...['mustrecharge', 'twoturnmove', 'lockedmove', 'partiallytrapped', 'choicelock'],
  // Its own count, and who traps rather than who's trapped.
  ...['stall', 'metronome', 'trapper', 'allyswitch'],
])

interface MonState {
  species: string
  item: string
  ability: string
  types: string
  /** All but Speed, which the field always has. */
  stats: string
  /** Those a move changed, as the field has them. */
  shown: string
  boosts: Record<string, number>
  out: boolean
  effects: string[]
}
function stateOf(b: Battle): Map<MonRef, MonState> {
  return new Map(
    b.sides.flatMap((side) =>
      side.pokemon.map((p): [MonRef, MonState] => [
        `${side.id}:${Number(p.fullname.slice(4))}`,
        {
          species: p.species.id,
          item: p.item,
          ability: p.ability,
          types: p.getTypes().join('/'),
          stats: ['atk', 'def', 'spa', 'spd'].map((stat) => p.storedStats[stat]).join(),
          shown: '',
          boosts: { ...p.boosts },
          out: p.isActive && !p.fainted,
          effects: Object.keys(p.volatiles),
        },
      ]),
    ),
  )
}

export const check: Check = {
  parts: 6,
  async run({ rng, report, part, parts, times }) {
    const words = await loadWords()
    const nameless = (id: string | undefined) => !!id && words.effectName(id) === id

    // Showdown's own log and state, as the simulator saves each step.
    let log: string[] = []
    let state = new Map<MonRef, MonState>()
    const save = State.serializeBattle
    State.serializeBattle = function (b) {
      log = [...b.log]
      state = stateOf(b)
      return save.call(State, b)
    }

    const subjects = [
      ...legal('moves').map((id) => ['move', id] as const),
      ...legal('abilities').map((id) => ['ability', id] as const),
      ...legal('items').flatMap((id) => (ITEMS[id]?.megas ? [] : [['item', id] as const])),
    ].filter((_, i) => i % parts === part)
    for (let n = 0; n < times; n++) for (const [kind, id] of subjects) battleAround(kind, id)

    function setAround(kind: 'move' | 'ability' | 'item', id: string) {
      const set = randomSet(rng)
      if (kind === 'item') return { ...set, item: id }
      const holders = SPECIES.filter((s) => (kind === 'move' ? LEARNS[s] : POKEMON[s].abilities).includes(id))
      // A Mega's own ability.
      if (!holders.length) return null
      const species = rng.pick(holders)
      const moves = new Set(kind === 'move' ? [id] : [])
      for (let i = 0; i < 30 && moves.size < 4; i++) moves.add(rng.pick(LEARNS[species]))
      return {
        ...set,
        species,
        ability: kind === 'ability' ? id : rng.pick(POKEMON[species].abilities),
        moves: [...moves],
      }
    }

    function battleAround(kind: 'move' | 'ability' | 'item', id: string) {
      const focus = setAround(kind, id)
      if (!focus) return
      report.count(kind === 'ability' ? 'abilities' : `${kind}s`)
      const teams = {
        p1: [focus, randomSet(rng), randomSet(rng)],
        p2: [randomSet(rng), randomSet(rng), randomSet(rng)],
      }
      let read = 0
      let battle = start(report, teams, rng.below(1e9), true)
      let before: typeof state | null = null
      for (let t = 0; t < 9 && battle; t++) {
        const step = battle.steps.at(-1)!
        for (const m of step.after.mons) state.get(m.ref)!.shown = JSON.stringify(m.stats)
        report.count('steps')
        const lines = log.slice(read)
        read = log.length
        readable(lines)
        worded(step.events, step, battle.ask)
        if (before) told(before, state, step.events, lines)
        before = state
        if (!battle.ask) break
        const { actions } = randomActions(rng, battle.ask, { protects: 0.4 })
        battle = attempt(report, { do: 'play', actions, luck: 0 })
      }
    }

    /** Each line of the log makes an event. */
    function readable(lines: readonly string[]) {
      for (const line of lines) {
        if (NOT_SAID.some((x) => x.test(line))) continue
        const { events } = readLog([line], (who) => `${who.slice(0, 2)}:0` as MonRef, new Map())
        if (!events.length) report.problem(`A line left out: ${line.split('|').slice(1, 2)}`, line)
      }
    }

    /** Each event, roll and effect has words, and names for what's in them. */
    function worded(events: readonly LogEvent[], { after, rolls }: Step, ask: Ask | null) {
      for (const e of events) {
        const text = words.eventText(e, after)
        if (!text && !['upkeep', 'win', 'tie', 'detailschange'].includes(e.type))
          report.problem(`No words for ${e.type} ${e.id ?? ''}`, e)
        if (e.type === 'move' && MOVE_NAMES[e.id!] && !text.includes(MOVE_NAMES[e.id!]))
          report.problem(`${e.id} by another name`, text)
        if (/undefined|NaN|null/.test(text)) report.problem(`Broken words for ${e.type} ${e.id ?? ''}`, text)
        for (const id of [e.id, e.from])
          if (nameless(id) && text.includes(id!)) report.problem(`${id} has no name`, text)
      }
      for (const r of rolls)
        for (const o of r.options) {
          const text = `${words.rollName(r, after)}: ${words.outcomeName(r, o, after)}`
          if (/undefined|NaN|null/.test(text) || nameless(r.effect))
            report.problem(`Broken words for a ${r.kind} roll`, text)
        }
      const shown = [after.weather, after.terrain, ...after.field, ...after.sides.p1, ...after.sides.p2]
      for (const x of [...shown, ...after.mons.flatMap((m) => m.effects ?? [])])
        if (x && nameless(x.id)) report.problem(`${x.id} has no name, on the field`, x)
      // What's on one in Showdown's state is on the field. Partway through a turn, some are the turn's own (Protect).
      if (!ask || !isTurn(ask)) return
      for (const m of after.mons) {
        const now = state.get(m.ref)
        if (!now?.out) continue
        const said = new Set([...(m.effects ?? []).map((x) => x.id), ...m.on])
        for (const id of now.effects)
          if (!said.has(id) && !NOT_SHOWN.has(id)) report.problem(`${id} is on one, but not shown`, m)
      }
    }

    /** What changed on each Pokémon that stayed out has a line. */
    function told(was: typeof state, now: typeof state, events: readonly LogEvent[], lines: readonly string[]) {
      for (const [mon, a] of now) {
        const b = was.get(mon)
        if (!b?.out || !a.out || events.some((e) => ['switch', 'drag'].includes(e.type) && e.who === mon)) continue
        const own = events.filter((e) => e.who === mon || e.target === mon)
        const has = (...types: string[]) => own.some((e) => types.includes(e.type))
        const changedForme = own.some(
          (e) => e.who === mon && ['-mega', 'detailschange', '-formechange', '-transform'].includes(e.type),
        )
        const example = (what: string) =>
          `${mon} ${a.species}: ${what}. ${lines.filter((x) => x.startsWith('|move')).join(' ')}`

        // White Herb puts them back without a line of its own.
        const reset = events.some(
          (e) => /^-(clear|invert|copy|swap|set)\w*boost$/.test(e.type) || e.type === '-transform',
        )
        if (!reset && !lines.some((x) => x.startsWith('|-clearnegativeboost')))
          for (const stat of Object.keys(a.boosts)) {
            const said = own.reduce(
              (n, e) => n + (/^-(un)?boost$/.test(e.type) && e.who === mon && e.stat === stat ? e.n! : 0),
              0,
            )
            if (
              b.boosts[stat] + said !== a.boosts[stat] &&
              Math.max(-6, Math.min(6, b.boosts[stat] + said)) !== a.boosts[stat]
            )
              report.problem(
                'A stat change with no line',
                example(`${stat} ${b.boosts[stat]} to ${a.boosts[stat]}, said ${said}`),
              )
          }
        // Symbiosis's line names the item it gives, for the one giving it and the one it's given to.
        const given = events.some((e) => e.id === 'symbiosis' && e.move === (a.item || b.item))
        if (a.item !== b.item && !given && !has(a.item ? '-item' : '-enditem'))
          report.problem('An item change with no line', example(`${b.item} to ${a.item || 'nothing'}`))
        if (changedForme) continue
        if (a.ability !== b.ability && !has('-ability', '-endability'))
          report.problem('An ability change with no line', example(`${b.ability} to ${a.ability}`))
        const typed = ['mimicry', 'typechange', 'typeadd', 'reflecttype', 'burnup', 'doubleshock', 'roost']
        if (a.types !== b.types && !own.some((e) => typed.includes(e.id ?? '')))
          report.problem('A type change with no line', example(`${b.types} to ${a.types}`))
        if (a.stats !== b.stats && a.shown === b.shown)
          report.problem('Stats changed, but not on the field', example(`${b.stats} to ${a.stats}`))
      }
    }
  },
}
