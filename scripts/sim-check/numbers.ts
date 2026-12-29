// The accuracy and the priority on the moves to choose from, against those they're made at.

import { answer } from '../../src/lib/sim/engine.ts'
import { attempt, isTurn, MOVES, POKEMON, randomActions, randomTeams, start, type Check } from './lib.ts'
import type { MoveOption, MonRef } from '../../src/lib/sim/types.ts'

const ACCURACY = new Set([
  ...[
    'gravity',
    'hypnosis',
    'raindance',
    'sunnyday',
    'snowscape',
    'sandstorm',
    'doubleteam',
    'minimize',
    'coil',
    'toxic',
  ],
  ...['honeclaws', 'mudslap', 'thunder', 'hurricane', 'blizzard', 'fissure', 'sheercold', 'horndrill'],
  ...Object.keys(MOVES).filter((id) => (MOVES[id].accuracy ?? 100) < 100),
])
const PRIORITY = new Set([
  ...[
    'grassyterrain',
    'grassyglide',
    'taunt',
    'tailwind',
    'willowisp',
    'thunderwave',
    'roost',
    'recover',
    'drainpunch',
  ],
  ...Object.keys(MOVES).filter((id) => MOVES[id].priority),
])
const ITEMS = ['widelens', 'brightpowder', 'leftovers', 'choicescarf']

export const check: Check = {
  parts: 2,
  run({ rng, report, times }) {
    for (let b = 0; b < 80 * times; b++) {
      const want = b % 2 ? ACCURACY : PRIORITY
      let battle = start(report, randomTeams(rng, { want, items: ITEMS }), 1, false)
      for (let t = 0; t < 12 && battle?.ask; t++) {
        const { ask } = battle
        const { actions, chosen } = randomActions(rng, ask, { switches: 0 })
        const options = new Map<MonRef, MoveOption>()
        for (const slot of [...ask.sides.p1.slots, ...ask.sides.p2.slots])
          if (slot.kind === 'move') {
            const move = slot.moves.find((m) => m.id === chosen.get(slot.mon)?.move)
            if (move) options.set(slot.mon, move)
          }
        const before = new Map(battle.steps.at(-1)!.after.mons.map((m) => [m.ref, m]))
        const about = (mon: MonRef) => {
          const { species, ability, item } = before.get(mon)!
          return `${POKEMON[species] ? species : '?'} (${ability}, ${item}${chosen.get(mon)?.mega ? ', Mega Evolving' : ''})`
        }
        const priority = (mon: MonRef) => {
          const move = options.get(mon)!
          return (chosen.get(mon)!.mega ? move.megaPriority : move.priority) ?? 0
        }
        /** Grassy Glide's hangs on the terrain, which another can set or change before its time comes. */
        const changed = (mon: MonRef) =>
          chosen.get(mon)?.move === 'grassyglide' && [...chosen.values()].some((x) => x.move.endsWith('terrain'))
        // Encore changes the move one makes.
        const encored = [...chosen.values()].some((x) => x.move === 'encore')
        if (isTurn(ask) && !encored)
          for (const { mon, place, priority: acted } of answer({ do: 'order', actions, chosen: {} }).order!) {
            if (!options.has(mon) || place === null || changed(mon)) continue
            report.count('priorities')
            if (priority(mon) !== acted)
              report.problem(
                `${options.get(mon)!.id}'s priority isn't the one said`,
                `said ${priority(mon)}, acted at ${acted}: ${about(mon)}`,
              )
          }
        battle = attempt(report, { do: 'play', actions })
        if (!battle) break
        const { events, rolls } = battle.steps.at(-1)!
        if (!encored)
          for (const e of events) {
            if (e.type !== 'move' || e.from || options.get(e.who!)?.id !== e.id || changed(e.who!)) continue
            report.count('priorities')
            if ((e.priority ?? 0) !== priority(e.who!))
              report.problem(
                `${e.id}'s priority in the log isn't the one said`,
                `said ${priority(e.who!)}, logged ${e.priority ?? 0}: ${about(e.who!)}`,
              )
          }
        // Only the first move made: what came before the others changes the battle.
        const first = events.find((e) => e.type === 'move')
        const move = first && options.get(first.who!)
        if (!move || move.id !== first.id) continue
        for (const r of rolls) {
          if (r.kind !== 'hit' || r.source !== first.who || r.move !== first.id) continue
          const rolled = r.options.find((o) => o.value === 'yes')!.p * 100
          const said = (chosen.get(first.who!)!.mega ? move.megaAccuracy : move.accuracy)?.[r.target!] ?? 100
          report.count('accuracies')
          if (Math.abs(Math.floor(rolled + 1e-6) - said) >= 1)
            report.problem(
              `${move.id}'s accuracy isn't the one said`,
              `said ${said}%, rolled ${rolled.toFixed(1)}%: ${about(first.who!)} on ${about(r.target!)}`,
            )
        }
      }
    }
  },
}
