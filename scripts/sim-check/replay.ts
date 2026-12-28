// A battle is its script: played again, undone and redone, or opened from a link, it comes out the same. Its random rolls
// come out at their odds, and one set by the reader leaves the others.

import { isDeepStrictEqual } from 'node:util'
import { readSteps, writeSteps } from '../../src/lib/sim/pack.ts'
import type { Script, Session } from '../../src/lib/sim/types.ts'
import { answer } from '../../src/lib/sim/engine.ts'
import { attempt, POKEMON, randomActions, randomTeams, start, type Check } from './lib.ts'

/** As a link or the worker's messages carry it. */
const plain = <T>(x: T) => JSON.parse(JSON.stringify(x)) as T

/** A step but for how its choices are written: no Mega Evolution said or not. */
const shown = (step: Session['steps'][number]) => ({ ...step, actions: null })

export const check: Check = {
  parts: 2,
  run({ rng, report, times }) {
    /** By a roll's kind and an outcome's odds: how often it could come out, and did. */
    const odds = new Map<string, { p: number; rolled: number; out: number }>()
    for (let b = 0; b < 45 * times; b++) {
      // From one Pokémon a side to four.
      const teams = randomTeams(rng, {}, 1 + (b % 4))
      const seed = rng.below(2 ** 30)
      const random = b % 5 > 0
      const luck = random ? 0 : undefined
      let battle = start(report, teams, seed, random)
      let last: Session | null = battle
      for (let t = 0; t < 15 && battle?.ask; t++) {
        const { actions } = randomActions(rng, battle.ask)
        battle = attempt(report, { do: 'play', actions, luck })
        if (!battle) break
        const k = battle.steps.length - 1
        const was = plain(battle.steps[k])
        report.count('steps')
        if (/:null|NaN/.test(JSON.stringify(was.events))) report.problem('An event with a number missing', was.events)
        for (const m of was.after.mons) if (!(m.species in POKEMON)) report.problem(`${m.species} isn't in the dex`, m)
        if (random)
          for (const r of was.rolls)
            for (const { value, p } of r.options) {
              const key = `${r.kind} ${p.toFixed(3)}`
              const x = odds.get(key) ?? { p, rolled: 0, out: 0 }
              odds.set(key, { p, rolled: x.rolled + 1, out: x.out + Number(value === r.value) })
            }

        attempt(report, { do: 'back', steps: k })
        battle = attempt(report, { do: 'play', actions, luck })
        if (battle && !isDeepStrictEqual(plain(battle.steps[k]), was))
          report.problem('A turn undone and played again differs', actions)

        if (battle && random && !rng.below(4) && was.rolls.length) {
          battle = attempt(report, { do: 'reroll' })
          report.count('rolled again')
          if (battle?.steps[k].luck !== 1) report.problem("Roll again didn't change the luck", actions)
        }
        const rolls = battle?.steps[k].rolls ?? []
        if (battle && rolls.length && !rng.below(3)) {
          const old = new Map(rolls.map((r) => [r.key, r.value]))
          const roll = rng.pick(rolls)
          const { value } = rng.pick(roll.options)
          battle = attempt(report, { do: 'roll', step: k, key: roll.key, value })
          report.count('rolls set')
          const now = battle?.steps[k]?.rolls ?? []
          const set = now.find((r) => r.key === roll.key)
          if (battle && (!set?.set || set.value !== value))
            report.problem(`A ${roll.kind} roll set, but not kept`, roll)
          for (const r of now)
            // Set, it can change what a later one has to pick from.
            if (
              r.key !== roll.key &&
              old.has(r.key) &&
              old.get(r.key) !== r.value &&
              isDeepStrictEqual(r.options, rolls.find((x) => x.key === r.key)!.options)
            )
              report.problem(
                `A roll set changed another (${r.kind})`,
                `${roll.key} to ${value}: ${r.key} from ${old.get(r.key)} to ${r.value}`,
              )
        }
        last = battle
      }
      if (!last) continue
      // A hit's damage calc: what it dealt is within it, or all that was left.
      for (const [step, { events, rolls }] of last.steps.entries())
        for (const r of rolls) {
          const e = events[r.line]
          if (r.kind !== 'damage' || r.own || e?.type !== '-damage' || r.move === 'futuresight' || !e.hp) continue
          const { hit } = answer({ do: 'hit', step, event: r.line })
          const dealt = e.before! - e.hp
          report.count('damage calcs')
          if (!hit) report.problem('A hit with no damage calc', `${r.key}, step ${step}`)
          // A Focus Sash or Sturdy holds it at 1, and a Disguise takes it.
          else if (hit.hits === 1 && dealt && (dealt > hit.max || (dealt < hit.min && e.hp > 1)))
            report.problem("A hit not within its damage calc's", `${r.key}: ${dealt}, not ${hit.min}-${hit.max}`)
        }
      const script: Script = {
        teams,
        begin: null,
        seed,
        steps: last.steps.map(({ actions, chosen, luck }) => ({ actions, chosen, luck })),
      }
      const again = attempt(report, { do: 'load', script: plain(script) })
      const moves = { p1: teams.p1.map((s) => s.moves), p2: teams.p2.map((s) => s.moves) }
      const read = readSteps(writeSteps(script, moves), moves)
      const link = attempt(report, { do: 'load', script: { ...script, ...plain(read), seed: read.seed ?? seed } })
      if (link && !isDeepStrictEqual(plain(link.steps).map(shown), plain(last.steps).map(shown)))
        report.problem('A battle opened from its link differs', script)
      report.count('battles')
      if (again && (again.dropped || !isDeepStrictEqual(plain(again.steps), plain(last.steps))))
        report.problem('A battle opened again differs', script)
    }
    for (const [key, { p, rolled, out }] of odds) {
      const spread = Math.sqrt(rolled * p * (1 - p))
      if (spread * spread < 10) continue
      report.count('odds')
      const off = (out - rolled * p) / spread
      if (Math.abs(off) > 4.5)
        report.problem(`Rolls not at their odds: ${key}`, `${out} of ${rolled}, ${off.toFixed(1)} deviations off`)
    }
  },
}
