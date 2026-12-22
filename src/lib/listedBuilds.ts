// Which of a Pokémon's builds are listed (the same item, ability, nature and moves), wherever they're counted: its meta
// page's (generated, `gen-data.ts`), a tournament dataset's, its page at the tournaments' and an event's standings
// filtered by it. No imports, so the generator can read it.

/** The least share of its sets a build is on. */
const MIN_SHARE = 0.01
/** From here on, a build takes more than one team: of a Pokémon few brought, one player's is over the least share. */
const ONE_TEAM = 10

/** Of its builds, the most common first, those listed: every one on 1% of its sets, past the first 10 those that at
 * least 2 teams ran. `n` a build's teams, `sets` all of its sets; shares rounded to 0.01%, as they're kept. */
export const listedBuilds = <T extends { n: number }>(builds: readonly T[], sets: number): T[] =>
  builds.filter((b, i) => Math.round((b.n / sets) * 1e4) / 1e4 >= MIN_SHARE && (i < ONE_TEAM || Math.round(b.n) >= 2))
