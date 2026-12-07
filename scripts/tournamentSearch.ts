// Each regulation's events' teams in short, to search them all at once on the tournaments' timeline (by a player, or a
// team with a Pokémon, one narrowed to a build, an item, an ability or a move) without loading every event's standings:
// `tournaments/search/<regulation>.json` for the official events, `tournaments/online/search/<regulation>.json` for the
// online ones (`mc`). Each file: `$words`, every ID it names (Pokémon, items, abilities, moves), once; `$sets`, every set
// its teams run, once (nature left out, as no filter is of it): `[pokémon, item, ability, ...moves]`, each a word's
// index, 1-based, 0 none; then each event by its ID, its players by placing, each `[placing, player, wins, losses, how
// far they made it (0 Day 1 or the Swiss, 1 Day 2, 2 the top cut), ...their sets' indexes into `$sets`]`.

interface Placed {
  player: string
  wins: number
  losses: number
  day2?: true
  topCut?: true
  team: [string, string | null, string | null, string | null, string[]][]
}

interface Regulation {
  words: Map<string, number>
  sets: Map<string, number>
  setList: number[][]
  events: Record<string, (string | number)[][]>
}

export class SearchIndex {
  private readonly regulations = new Map<string, Regulation>()

  /** An event's standings, by placing, under its regulation. */
  add(regulation: string, id: string, standings: Record<string, Placed>) {
    let r = this.regulations.get(regulation)
    if (!r) this.regulations.set(regulation, (r = { words: new Map(), sets: new Map(), setList: [], events: {} }))
    const reg = r
    const word = (w: string | null) => {
      if (!w) return 0
      let i = reg.words.get(w)
      if (i === undefined) reg.words.set(w, (i = reg.words.size + 1))
      return i
    }
    const set = ([mon, item, ability, , moves]: Placed['team'][number]) => {
      const row = [word(mon), word(item), word(ability), ...moves.map(word)]
      const key = row.join(',')
      let i = reg.sets.get(key)
      if (i === undefined) {
        reg.sets.set(key, (i = reg.setList.length))
        reg.setList.push(row)
      }
      return i
    }
    reg.events[id] = Object.entries(standings)
      .map(([placing, s]) => [
        Number(placing),
        s.player,
        s.wins,
        s.losses,
        s.topCut ? 2 : s.day2 ? 1 : 0,
        ...s.team.map(set),
      ])
      .sort((a, b) => (a[0] as number) - (b[0] as number))
  }

  /** Each regulation's file, by its key (`mc`). */
  files(): [string, Record<string, unknown>][] {
    return [...this.regulations].map(([r, x]) => [
      r.toLowerCase().replace(/[^a-z0-9]/g, ''),
      { $words: [...x.words.keys()], $sets: x.setList, ...x.events },
    ])
  }
}
