// What the page says of how the battle stands: the turns left of what lasts, against when it ends; what bad poison takes
// next; and what rules a move or a switch out, always named.

import type { Ask, BattleView, Lasting, LogEvent, MonRef } from '../../src/lib/sim/types.ts'
import { attempt, brief, isTurn, randomActions, randomTeams, start, type Check } from './lib.ts'
import { loadWords } from './words.ts'

const WANT = new Set([
  ...['tailwind', 'trickroom', 'reflect', 'lightscreen', 'auroraveil', 'safeguard', 'mist', 'sunnyday', 'raindance'],
  ...['sandstorm', 'snowscape', 'electricterrain', 'grassyterrain', 'psychicterrain', 'mistyterrain', 'gravity'],
  ...['magicroom', 'wonderroom', 'taunt', 'encore', 'disable', 'throatchop', 'healblock', 'embargo', 'imprison'],
  ...['torment', 'yawn', 'perishsong', 'magnetrise', 'telekinesis', 'toxic', 'firespin', 'whirlpool', 'wrap'],
  ...['infestation', 'sandtomb', 'block', 'meanlook', 'octolock', 'noretreat', 'ingrain', 'fairylock', 'uproar'],
  ...['outrage', 'rest', 'confuseray', 'hypnosis', 'spore', 'stuffcheeks', 'belch', 'hyperbeam'],
])
/** Moves that end what lasts before its time. */
const ENDERS = new Set([
  ...['courtchange', 'defog', 'rapidspin', 'steelroller', 'icespinner', 'brickbreak', 'psychicfangs', 'mortalspin'],
  ...[
    'tidyup',
    'haze',
    'ragingbull',
    'batonpass',
    'shedtail',
    'gravity',
    'smackdown',
    'thousandarrows',
    'throatchop',
    'substitute',
    'screencleaner',
  ],
])

/** Everything with turns left, by whose it is. */
function lasting(view: BattleView): Map<string, Lasting> {
  const all: [string, Lasting | null][] = [
    ['weather', view.weather],
    ['terrain', view.terrain],
    ...view.field.map((x): [string, Lasting] => [`field ${x.id}`, x]),
    ...(['p1', 'p2'] as const).flatMap((s) => view.sides[s].map((x): [string, Lasting] => [`${s} ${x.id}`, x])),
    ...view.mons.flatMap((m) =>
      m.fainted || m.slot === null ? [] : (m.effects ?? []).map((x): [string, Lasting] => [`${m.ref} ${x.id}`, x]),
    ),
  ]
  return new Map(all.filter((x): x is [string, Lasting] => !!x[1]?.turns))
}

export const check: Check = {
  parts: 2,
  async run({ rng, report, times }) {
    const { effectName } = await loadWords()
    /** What the page would show as an ID, for want of a name. */
    const nameless = (id: string) => id !== 'itself' && id !== 'pp' && effectName(id) === id
    for (let b = 0; b < 50 * times; b++) {
      let battle = start(report, randomTeams(rng, { want: WANT }), rng.below(1e9), true)
      let before: BattleView | null = null
      for (let t = 0; t < 40 && battle?.ask; t++) {
        for (const slot of [...battle.ask.sides.p1.slots, ...battle.ask.sides.p2.slots]) {
          if (slot.kind !== 'move') continue
          for (const { id, disabled, why } of slot.moves) {
            if (!disabled) continue
            report.count('moves ruled out')
            if (!why) report.problem(`${id} ruled out without a reason`, slot)
            else if (nameless(why)) report.problem(`${why} rules moves out, but has no name`, slot)
          }
          if (!slot.stuck) continue
          report.count('switches ruled out')
          if (!slot.stuck.by) report.problem('Kept from switching without a reason', slot)
          else if (nameless(slot.stuck.by))
            report.problem(`${slot.stuck.by} keeps from switching, but has no name`, slot)
        }
        if (isTurn(battle.ask)) {
          const now = battle.steps.at(-1)!.after
          if (before) {
            const { turn } = before
            compare(
              before,
              now,
              battle.steps.filter((x) => x.turn === turn).flatMap((x) => x.events),
              battle.ask,
            )
          }
          before = now
        }
        const { actions } = randomActions(rng, battle.ask)
        battle = attempt(report, { do: 'play', actions, luck: 0 })
      }
    }

    function compare(before: BattleView, now: BattleView, events: LogEvent[], ask: Ask) {
      /** Encore ends with its move's last PP, one with none left at all given Struggle alone. */
      const spent = (mon: MonRef | undefined, move: string | undefined) =>
        [...ask.sides.p1.slots, ...ask.sides.p2.slots].some(
          (x) => x.kind === 'move' && x.mon === mon && !x.moves.some((m) => m.id === move && m.pp),
        )
      const left = new Set(events.flatMap((e) => (['switch', 'drag', 'faint'].includes(e.type) ? [e.who] : [])))
      const next = lasting(now)
      const ended = events.some((e) => ENDERS.has(e.id ?? ''))
      for (const [whose, { id, turns = 0, move }] of lasting(before)) {
        const own = /^p\d:\d/.exec(whose)?.[0] as MonRef | undefined
        // Started again in the turn, or gone for a reason of its own: another weather or terrain, whoever trapped it leaving.
        const again = events.some(
          (e) => (e.id === id || e.from === id) && ['move', '-weather', '-fieldstart', '-start'].includes(e.type),
        )
        const replaced =
          (whose === 'weather' && events.some((e) => e.type === '-weather')) ||
          (whose === 'terrain' && events.some((e) => e.type === '-fieldstart'))
        if (
          ended ||
          again ||
          replaced ||
          (own && (left.size > 0 || now.mons.find((m) => m.ref === own)!.slot === null))
        )
          continue
        const after = next.get(whose)?.turns
        report.count('turns left')
        const example = `${whose}: ${turns} left, then ${after ?? 'gone'}. ${brief(events.filter((e) => !own || e.type === 'move' || e.who === own))}`
        if (turns > 1 && after === undefined && !(id === 'encore' && spent(own, move)))
          report.problem(`${id} ended before its turns ran out`, example)
        else if (turns === 1 && after !== undefined) report.problem(`${id} went on past its last turn`, example)
        else if (after !== undefined && after !== turns - 1)
          report.problem(`${id}'s turns didn't go down by one`, example)
      }
      for (const m of before.mons) {
        if (m.status !== 'tox' || !m.statusCount || left.has(m.ref)) continue
        // Cured and poisoned again, it starts over.
        if (events.some((e) => e.who === m.ref && ['-status', '-curestatus'].includes(e.type))) continue
        const taken = events.filter(
          (e) => e.who === m.ref && e.type === '-damage' && ['tox', 'psn'].includes(e.from ?? ''),
        )
        if (taken.length !== 1) continue
        report.count('bad poison')
        const said = Math.min(Math.max(1, Math.floor(m.maxhp / 16) * m.statusCount), taken[0].before!)
        const took = taken[0].before! - taken[0].hp!
        if (took !== said) report.problem("Bad poison didn't take what was said", `${m.ref}: ${took} HP, not ${said}`)
      }
    }
  },
}
