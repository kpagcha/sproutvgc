# Pokémon comparison

Plan discussed 2026-10-25; built the same day on branch `feat/compare` (`CompareView`, `CompareSide`,
`CompareTogether`, `CompareHeadToHead`, `CompareRow`, `CompareTypes`, `src/lib/compare.ts`). What differs from the plan
is under **As built**, at the end. A meta tool, not a dex fact sheet: what helps a player decide, from what
players actually run, every number labeled with its snapshot as everywhere else.

## Where

The Meta area, `/meta/compare`, beside the speed comparison and laid out as it is: the heading's panel (title, the
data shown as `MetaDialog`'s button, the tour's toggle), `SetupStar`, a section of the area (`AREAS`), among the pages
meant to be found (`seoPages.ts`, the sitemap).

- URL: `?p=incineroar,amoonguss` (the Pokémon), `?view=` (the tab), `?meta=` as every page.
- Ways in: a "Compare with…" on a Pokémon's meta page (it first, the second picked); its other formes there (a Mega
  against its base, Rotom's formes); later, picking rows on the rankings.
- Two Pokémon to start. Side by side could take 3–4 later; Together and Head to head stay pairs.

## Three framings, three tabs

The same two Pokémon can be compared neutrally (which do I bring?), as teammates (do they work together?) or as
opponents (how does A do against B?). The questions differ, so one page answering all at once answers none well:
one page, a shared header, three folder tabs (`FolderTabs`, as the speed comparison's views), the Pokémon kept as the
tab changes. Each tab its own URL, so starred and shared; one outgrowing the page (Head to head, once the damage
calculator exists) can move out without breaking links.

| Tab              | The question                        | What it needs                 |
| ---------------- | ----------------------------------- | ----------------------------- |
| **Side by side** | How do they differ? Which to bring? | Each one's profile, symmetric |
| **Together**     | Do they work as a pair?             | Numbers of the pair as a unit |
| **Head to head** | How does A do against B?            | Matchup both ways, mirrored   |

### Shared header

Each Pokémon: icon, types, rank, usage with its change since the dataset before, tournament win rate. Under them one
line leading into the tab it points at: "On the same team on 9% of teams" (Together), "Their teams met 412 times"
(Head to head).

### Side by side (the default)

Symmetric measures, nothing assumed of their relation:

- **Results**: win rate at the regulation's official tournaments (`usage.json`, from `MIN_MATCHES`), top cut against
  usage (its share of the top cut's teams over its share of all teams).
- **Roles**: the share of each one's sets running what defines a slot in doubles: Fake Out, Tailwind, Trick Room,
  Follow Me / Rage Powder, Intimidate, Protect, spread attacks. A short curated list in `src/lib/` made of refs
  (`move()`, `ability()`). Then their top moves, items and abilities with shares.
- **Against the meta**, weighted by usage:
  - Speed: how often each moves first against the meta at its sets (`SpeedShare`, `useSpeedOptions`' logic), leading
    to the speed comparison of the two.
  - Defending: of the attacks the meta runs (each Pokémon's usage × the share of its sets running each damaging move,
    by the move's type), the share hitting each super effectively, neutral, resisted, immune. The type rows where they
    differ marked.
  - Attacking: the share of the meta (by usage) each one's common attacks hit super effectively.
- **Builds**: each one's top builds (`BuildCards`).
- **Trend**: their usage by month on one chart (`loadHistory`).

Base stats and typing only as header context.

### Together

- **How often paired**: from the snapshot's `teammates` and, exactly, from the tournaments' team lists. Teams with both
  against teams with one alone: their tournament win rates (is it a real core?).
- **Gaps against the meta**: the meta's attacking types, by usage, neither resists: the pair's shared weaknesses.
- **Who completes them**: the most common 3rd and 4th members of teams with both.
- **Their sets when paired**: how each one's builds change on teams with both (from tournament teams), against its
  sets overall.
- **Speed fit**: one setting Tailwind or Trick Room for the other (their sets' shares, and the other's Speeds).

### Head to head

Both ways, A against B and B against A, mirrored around a center line:

- **Speed**: who moves first and how often at their common Speeds (`SpeedShare`), leading to the speed comparison for
  the points.
- **Their attacks on each other**: each one's common damaging moves against the other's types, at their shares
  ("62% of Incineroar's sets have a super-effective hit on Amoonguss; 0% of Amoonguss's on Incineroar"). Damage
  numbers here once the calculator exists.
- **Set interactions**: what each one's common sets do to the other, weighted by the share of sets running each:
  Intimidate on a physical attacker, Spore on a Grass type or Overcoat / Safety Goggles, Prankster into a Dark type,
  redirection against Stalwart / Propeller Tail. The interactions themselves are in `src/data/typeinfo.ts` as refs.
- **Tournament record**: matches between teams with A and teams with B, from each event's rounds and standings
  ("Teams with A won 56% of 412"). The strongest evidence here; the UI says team lists show the team, not the four
  brought each game.

## Layout

A row per measure, A's bar growing left and B's right from a center line, so the gap reads at a glance and works on
phones as is (nothing left out on them). The header's Pokémon stuck to the top as the page scrolls, so the sides are
always known; each tab's sections a row of links under it (`SectionNav`).

```
┌ Compare ────────────────────────────── [Reg M-C ▾] ┐
│ Incineroar #1  48.2% ▲        Amoonguss #6  21.0% ▼│
│ ── On the same team on 9% of teams ── Met 412 times│
│ [Side by side] [Together] [Head to head]           │
├ Results ───────────────────────────────────────────┤
│ win rate   52.1% ████▌      ███▊ 49.8%             │
│ top cut    1.3× its usage   0.9×                   │
├ Roles ─────────────────────────────────────────────┤
│ Fake Out      94% ████████  ·                      │
│ Rage Powder    ·            ████████ 97%           │
│ Intimidate    98% ████████  ·                      │
├ Against the meta ──────────────────────────────────┤
│ moves first   41%           12%  → speed comparison│
│ hit SE by     18% of attacks 27%                   │
├ Builds │ Trend …                                   │
└────────────────────────────────────────────────────┘
```

## What's new to compute

Most of Side by side is the meta page's numbers. New:

- **Pairs over the tournaments' teams**: teams with both, and matches between teams with A and teams with B (each
  event's standings have the full sixes, its rounds the matches). Cheap; on demand in the app or added up by
  `gen-data` into a file of its own if it's slow over the regulation's events.
- **The meta's attacking types by usage**: each Pokémon's usage × its sets' damaging moves' shares, by type.
- **The role list**: curated refs in `src/lib/`.

## Order

1. Side by side.
2. Head to head (its tournament record and their attacks on each other are the most valuable new data).
3. Together.

## As built

- Two Pokémon, always (no 3–4 on Side by side for now). The pickers let a species' formes be compared (a Mega and its
  base).
- With no snapshot, the page says there's no meta data to compare them on.
- Roles: no curated list. Side by side's sets are the moves, items and abilities either runs on at least 5% of its sets
  (`sharedList`, `SHOWN_SHARE`), read across, the most run first; the support moves show up there by their shares.
- "Against the meta", defending: each attack weighted by the share of teams running it, the defender's abilities as its
  sets run them (their effect on each type from `typeinfo.ts`'s `target` entries with a multiplier: Levitate,
  Flash Fire, Thick Fat, Sap Sipper…). Attacking: the share of the meta, by usage, its moves on at least 20% of its sets
  (`COMMON_ATTACK`) hit super effectively, each target at its most common ability.
- Together: no speed fit row (left for later).
- Head to head, set interactions: a curated list in `compare.ts` (`COUNTERS`, and moves found by what they are: priority
  moves that hit a foe, powders, sleep moves, stat drops), each with what stops it or turns it against its user (types,
  abilities, items), those the regulation lacks left out. Intimidate also says how much of the other's attacks are
  physical.
- Head to head, "best hit" is the most run super-effective move's share, not the share of sets with any super-effective
  hit (per-move shares can't be added up).
- Tournament pairs are counted in the app (`pairStats`), from the regulation's events' standings and rounds, loaded
  once both are picked (about 5 MB of JSON for M-C's six events). If that's slow on phones, move it to `gen-data`.
- A team "has" a Pokémon by its exact ID, so a Mega's teams are its own, as `usage.json` counts them.
