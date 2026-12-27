// What the page says of a move before the turn, against what the turn's first move then did: past the first, the battle
// has changed since.

import { answer, BY_TURN } from '../../src/lib/sim/engine.ts'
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

/** Anything before the move that changes what it does. */
const CHANGES = new Set(['switch', 'cant', 'drag', '-activate', '-damage'])
/** Chosen in the turn itself, so not known before it. */
const SHIELDS = new Set([
  ...['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark'],
  ...['wideguard', 'quickguard', 'craftyshield', 'endure'],
])

export const check: Check = {
  parts: 3,
  run({ rng, report, times }) {
    for (let b = 0; b < 45 * times; b++) {
      let battle = start(report, randomTeams(rng, { attacks: 0.2 }), rng.below(1e9), true)
      for (let t = 0; t < 12 && battle?.ask; t++) {
        const steps = battle.steps.length
        const before = battle.steps.at(-1)!.after
        const turn = isTurn(battle.ask)
        const { actions, chosen } = randomActions(rng, battle.ask, { protects: 0.05 })
        battle = attempt(report, { do: 'play', actions, luck: 0 })
        if (!battle || !turn) continue
        const { events } = battle.steps.at(-1)!
        const at = events.findIndex((e) => e.type === 'move')
        const made = events[at]
        const plan = made && chosen.get(made.who!)
        if (!plan || plan.move !== made.id) continue
        if (events.slice(0, at).some((e) => CHANGES.has(e.type) || (e.type === '-mega' && e.who !== made.who))) continue

        attempt(report, { do: 'back', steps })
        const said = answer({ do: 'expected', mon: made.who!, mega: plan.mega }).expected?.[plan.move]
        battle = attempt(report, { do: 'play', actions, luck: 0 })
        report.count('moves')

        const came = under(events, at)
        const missed = came.some((e) => e.type === '-miss')
        const example = () => `${made.who} ${plan.move}: said ${JSON.stringify(said)}; did ${brief(came)}`
        if (said?.fails) {
          report.count('said to do nothing')
          if (came.some((e) => /^-(field|side)start$|^-weather$/.test(e.type)))
            report.problem(`${plan.move} said to fail, but worked`, example())
          continue
        }
        const nothing = cameToNothing(came, plan.move) && !came.some((e) => SHIELDS.has(e.id ?? ''))
        if (
          MOVES[plan.move].category === 'status' &&
          nothing &&
          !missed &&
          !BY_TURN.has(plan.move) &&
          !said?.on.some((x) => x.none) &&
          plan.target !== undefined
        )
          report.problem(`${plan.move} did nothing, which wasn't said`, example())

        const side = made.who!.slice(0, 2)
        const aimed =
          plan.target === undefined
            ? undefined
            : before.mons.find(
                (m) => m.ref.startsWith(side) === plan.target! < 0 && m.slot === Math.abs(plan.target!) - 1,
              )
        for (const on of said?.on ?? []) {
          if (plan.target !== undefined && on.target !== aimed?.ref) continue
          const its = came.filter((e) => e.who === on.target || e.target === on.target)
          if (missed || its.some((e) => SHIELDS.has(e.id ?? ''))) continue
          const hits = hitsOn(came, on.target)
          if (on.none) {
            report.count('said to do nothing')
            const affected = its.some(
              (e) =>
                e.who === on.target &&
                ['-status', '-start', '-boost', '-unboost'].includes(e.type) &&
                !e.from &&
                e.n !== 0,
            )
            // What stops it can do something of its own: Defiant, a Storm Drain.
            if (hits.length || (affected && !on.by))
              report.problem(`${plan.move} said to do nothing, but did`, example())
            continue
          }
          if (on.heals) continue
          if (!hits.length) {
            // Two turns to it, a foe that didn't attack (Sucker Punch), or another picked at random (Outrage).
            const later = came.some((e) => ['-prepare', '-start'].includes(e.type) || (e.type === '-fail' && e.own))
            if (!later && plan.target !== undefined) report.problem(`${plan.move} said to hit, but didn't`, example())
            continue
          }
          // How many times it hits is a roll, and so is a crit.
          if (hits.length > 1 || came.some((e) => e.type === '-crit' || e.type === '-hitcount')) continue
          const mon = before.mons.find((m) => m.ref === on.target)!
          const took = ((hits[0].before! - hits[0].hp!) / mon.maxhp) * 100
          const left = (mon.hp / mon.maxhp) * 100
          report.count('hits')
          if (took < Math.min(on.min, left) - 1e-6 || took > Math.min(on.max, left) + 1e-6)
            report.problem(`${plan.move} took more or less than said`, `${took.toFixed(1)}%: ${example()}`)
          const ko = hits[0].hp === 0
          if (ko) report.count('knockouts')
          if ((ko && on.ko === 0) || (!ko && on.ko === 1))
            report.problem(`${plan.move} ${ko ? 'knocked out' : "didn't knock out"}, against what was said`, example())
        }
      }
    }
  },
}
