// When each regulation started, as the game announced it, kept by hand: the changelog's date for its entry, the
// regulation of an online event its format doesn't name (`scripts/limitlessOnline.ts`: every one since M-A's, Pokémon
// Champions' first, the earliest here, as nothing before it is Champions'), and the regulation the tournaments'
// timeline puts an event under (`regulationOn`). `gen-data` stops on the current regulation missing here. Read by the
// generator and the app alike: no imports.
export const STARTS: Record<string, string> = {
  'M-A': '2026-04-08',
  'M-B': '2026-06-17',
  'M-C': '2026-09-09',
  'M-D': '2026-12-02',
}

/** Regulations, each once, the latest started first (one with no date yet before them all). */
export const latestFirst = (regulations: Iterable<string>): string[] =>
  [...new Set(regulations)].sort((a, b) => (STARTS[b] ?? '9999').localeCompare(STARTS[a] ?? '9999'))

/** The regulation in force on a day (an ISO date): the one started last by then; none before the first. */
export function regulationOn(date: string): string | undefined {
  let found: [string, string] | undefined
  for (const [r, start] of Object.entries(STARTS)) if (start <= date && (!found || start > found[1])) found = [r, start]
  return found?.[0]
}
