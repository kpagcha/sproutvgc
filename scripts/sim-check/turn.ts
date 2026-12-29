// Review turn against the turn then played, each roll at its likeliest in both: every Pokémon's move.

import { answer } from '../../src/lib/sim/engine.ts'
import type { Turn } from '../../src/lib/sim/types.ts'
import {
  attempt,
  brief,
  cameToNothing,
  hitsOn,
  isTurn,
  MOVES,
  randomActions,
  randomTeams,
  start,
  under,
  type Check,
} from './lib.ts'

/** Moves that change what others do. */
const WANT = new Set([
  ...[
    'protect',
    'followme',
    'ragepowder',
    'helpinghand',
    'fakeout',
    'wideguard',
    'quickguard',
    'counter',
    'mirrorcoat',
  ],
  ...['encore', 'taunt', 'feint', 'suckerpunch', 'allyswitch', 'uturn', 'partingshot', 'spore', 'yawn', 'sleeptalk'],
  ...['thunderwave', 'willowisp', 'substitute', 'instruct', 'futuresight'],
])

export const check: Check = {
  parts: 4,
  run({ rng, report, times }) {
    for (let b = 0; b < 60 * times; b++) {
      let battle = start(report, randomTeams(rng, { want: WANT, attacks: 0.7 }), 1, false)
      for (let t = 0; t < 10 && battle?.ask; t++) {
        const { actions } = randomActions(rng, battle.ask, { switches: 0.08, protects: 0.7 })
        const before = battle.steps.at(-1)!.after
        let order: Turn[] = []
        if (isTurn(battle.ask)) {
          order = answer({ do: 'order', actions, chosen: {} }).order!
          report.count('turns')
        }
        battle = attempt(report, { do: 'play', actions })
        if (!battle) break
        const { events, after, turn } = battle.steps.at(-1)!
        // Stopped partway, for one to come in (U-turn): those still to move haven't.
        const partway = !!battle.ask && after.turn === turn

        for (const { mon, does, place } of order) {
          // One sent back (Magic Bounce) isn't the Pokémon's own; asleep, Sleep Talk is still made.
          const at = events.findIndex(
            (e, i) =>
              e.who === mon &&
              ((e.type === 'move' && e.from !== 'magicbounce') ||
                (e.type === 'cant' &&
                  !(e.id === 'slp' && events[i + 1]?.type === 'move' && events[i + 1].who === mon))),
          )
          if (at < 0) {
            if (does && !partway) report.problem('Said to act, but never did', `${mon} ${JSON.stringify(does)}`)
            continue
          }
          const made = events[at]
          if (!does) {
            if (place !== null) report.problem('Acted, which was never said', `${mon} ${brief([made])}`)
            continue
          }
          report.count('moves')
          const came = under(events, at)
          const example = `${mon} said ${JSON.stringify(does)}; did ${made.type} ${made.id}: ${brief(came)}`
          if (made.type === 'cant' || does.cant) {
            if (made.type !== 'cant' || does.cant !== made.id)
              report.problem('Kept from moving, or not, against what was said', example)
            continue
          }
          const move = made.id!
          if (does.move !== move) {
            report.problem('Another move than said', example)
            continue
          }
          const missed = came.some((e) => e.type === '-miss')
          for (const target of new Set(came.flatMap((e) => (e.who && e.who !== mon ? [e.who] : [])))) {
            const hits = hitsOn(came, target)
            if (!hits.length) continue
            report.count('hits')
            const said = does.on.find((x) => x.target === target)
            if (!said || said.none) {
              report.problem(`${move} hit one it wasn't said to`, example)
              continue
            }
            const { maxhp } = after.mons.find((m) => m.ref === target)!
            const pct = (hp: number) => (hp / maxhp) * 100
            const took = pct(hits.reduce((sum, e) => sum + e.before! - e.hp!, 0))
            const left = hits.at(-1)!.hp ? Infinity : took
            if (took < Math.min(said.min, left) - 1e-6 || took > said.max + 1e-6)
              report.problem(`${move} took more or less than said`, `${took.toFixed(1)}%: ${example}`)
          }
          for (const said of does.on) {
            if (said.none) {
              report.count('said to do nothing')
              // Yawn, from the turn before, takes hold at the turn's end.
              const yawned = before.mons.find((m) => m.ref === said.target)?.effects?.some((x) => x.id === 'yawn')
              if (
                came.some(
                  (e) => e.who === said.target && e.type === '-status' && !e.from && !(e.id === 'slp' && yawned),
                )
              )
                report.problem(`${move} said to do nothing, but did`, example)
            } else if (said.min > 0 && !said.heals && !missed && !hitsOn(came, said.target).length)
              report.problem(`${move} said to hit, but didn't`, example)
          }
          if (
            MOVES[move]?.category === 'status' &&
            does.targets.length &&
            !does.on.some((x) => x.none) &&
            !missed &&
            cameToNothing(came, move)
          )
            report.problem(`${move} did nothing, which wasn't said`, example)
        }
      }
    }
  },
}
