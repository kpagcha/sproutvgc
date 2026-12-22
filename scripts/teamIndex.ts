// Every team of a regulation's events in one file (`tournaments/teams/<reg>.json`, and the online ones'
// `tournaments/online/teams/<reg>.json`), for the Teams page (`src/data/teams.ts`): its compositions, cores and finder
// need every team's whole sets across whichever events are picked, which their standings files would take megabytes to
// give. Each team is one line, a string, so the file stays a line per team once Prettier has it:
// `placing wins losses stage\tplayer\tcountry\tslot slot …`, its stage 0 Day 1 (Swiss), 1 Day 2, 2 the top cut, each
// slot its Pokémon, item, ability, nature and moves as numbers into `dict` (in base 36, from 1; empty for none) joined by
// dots. Where its matches won and lost aren't its record (a bye counts there as a win, though no match was played), they
// follow the stage: `placing wins losses stage won lost`. The events by their ID, their teams by placing. Teams with no Pokémon (no team list, nor the standings saying
// what they brought) are left out.

/** Each player's matches won and lost over an event, by placing: no byes, nor matches neither won. */
export function matchesOf(
  rounds: Record<string, { matches: readonly (readonly [number, number | null, number, ...number[]])[] }>,
): Map<number, [won: number, lost: number]> {
  const all = new Map<number, [number, number]>()
  const of = (placing: number) => {
    let m = all.get(placing)
    if (!m) all.set(placing, (m = [0, 0]))
    return m
  }
  for (const r of Object.values(rounds))
    for (const [a, b, won] of r.matches) {
      if (b === null || won === 0) continue
      of(won === 1 ? a : b)[0]++
      of(won === 1 ? b : a)[1]++
    }
  return all
}

/** A team as the standings files have it. */
interface Placed {
  player: string
  country: string
  wins: number
  losses: number
  day2?: true
  topCut?: true
  team: [string, string | null, string | null, string | null, string[]][]
}

/** The index of a regulation's events: `dict` the names its slots number, then each event's teams. */
export type TeamIndex = Record<string, string[]>

/** The index of the events given, each its ID, its standings by placing and its players' matches (`matchesOf`), in the
 * order given. */
export function teamIndexOf(
  events: readonly { id: string; standings: Record<string, Placed>; matches: ReturnType<typeof matchesOf> }[],
): TeamIndex {
  const dict: string[] = []
  const at = new Map<string, number>()
  const num = (s: string | null) => {
    if (!s) return ''
    let n = at.get(s)
    if (n === undefined) {
      dict.push(s)
      at.set(s, (n = dict.length))
    }
    return n.toString(36)
  }
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
  const out: TeamIndex = {}
  for (const { id, standings, matches } of events) {
    const rows: string[] = []
    for (const [placing, s] of Object.entries(standings).sort((a, b) => Number(a[0]) - Number(b[0]))) {
      if (!s.team.length) continue
      const stage = s.topCut ? 2 : s.day2 ? 1 : 0
      const slots = s.team.map(([p, item, ability, nature, moves]) =>
        [num(p), num(item), num(ability), num(nature), ...moves.map(num)].join('.'),
      )
      const [won, lost] = matches.get(Number(placing)) ?? [0, 0]
      const played = won === s.wins && lost === s.losses ? '' : ` ${won} ${lost}`
      rows.push(
        `${placing} ${s.wins} ${s.losses} ${stage}${played}\t${clean(s.player)}\t${s.country ?? ''}\t${slots.join(' ')}`,
      )
    }
    if (rows.length) out[id] = rows
  }
  return { dict, ...out }
}
