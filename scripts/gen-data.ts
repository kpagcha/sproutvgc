// Generates `src/data/generated/` from Pokémon Showdown's Champions mod, at the commit pinned in `sources.json`, and
// names in every locale from PokéAPI's data (`languages.ts` says where) and `overrides.ts`, which fills in what
// PokéAPI lacks or has outdated. The regulation is `VITE_REGULATION` in `.env`. Run with `npm run gen-data`; `npm run gen-data -- --update` first moves every pin to
// the latest version, `-- --update-smogon` only Smogon's months (what the monthly refresh workflow runs), and
// `-- --update-tournaments` only the official tournaments (the weekly one), `-- --update-online` only the online ones
// (the six-hourly one); `-- --offline-tournaments` makes no requests for the official tournaments, leaving out any event
// not already generated or cached whole. The online ones are read anew only with `--update-online` (or `--update`),
// else kept as generated: `-- --online-max=N` reads at most N of them anew (300 by default; 0, no limit: the whole
// backfill in one run), the latest first, `-- --online-since=YYYY-MM-DD` none from before that date, and
// `-- --online-budget=MINUTES` none once that long has gone by, writing what's read (a run on a time limit).
//
// Showdown's own code loads the data (through jiti, which runs its TypeScript), so the Champions mod is merged over
// Gen 9 and the format's rules apply exactly as on Showdown. Availability comes from the regulation's legal Pokémon:
// an ability is available when one of them can have it, a move when one of them learns it.
//
// Sprites come from Showdown's server, trimmed to the regulation's entries (`sprites.ts`), the Pokémon HOME renders and
// Champions' menu icons from PokéAPI's sprites repo (`homeRenders.ts`), and the meta from Smogon's
// usage stats for each regulation's format, every month of them, past regulations' too (`smogon.ts`), and the official
// tournaments' teams from Limitless VGC (`limitlessVgc.ts`), and the online ones' from Limitless (`limitlessOnline.ts`).

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createJiti } from 'jiti'
import * as prettier from 'prettier'
import { descriptions as ABILITY_DESCRIPTIONS } from '../src/i18n/en/abilities.ts'
import { descriptions as ITEM_DESCRIPTIONS } from '../src/i18n/en/items.ts'
import { descriptions as MOVE_DESCRIPTIONS } from '../src/i18n/en/moves.ts'
import { notes as CHANGE_NOTES } from '../src/i18n/en/changes.ts'
import { LOCALES, type Locale } from '../src/i18n/locales.ts'
import { LANGUAGES, type Language } from './languages.ts'
import { MOVES_EVERYONE_USES, NAMES, type CategoryKey } from './overrides.ts'
import { ConditionScan } from './conditions.ts'
import { itemCategorizer } from './itemCategories.ts'
import { signatureAbilities, signatureMoves } from './signatures.ts'
import { MEGAS } from './teamRules.ts'
import { changesBattle } from './battleScan.ts'
import { CALC_REPO, ensureCalc } from './damageCalc.ts'
import { STARTS } from '../src/data/regulationDates.ts'
import { anyChanges, changesBetween, factsFrom, textChanged, type Changes, type Facts } from './regulationChanges.ts'
import { listedBuilds } from '../src/lib/listedBuilds.ts'
import { SPEED_ABILITIES, SPEED_ITEMS } from '../src/lib/speed.ts'
import { TYPES } from '../src/data/types.ts'
import {
  DAMAGE_HANDLED,
  DAMAGE_FIXED,
  POWER_HANDLED,
  POWER_UNAFFECTED,
  PRIORITY_HANDLED,
  PRIORITY_UNMODELLED,
  DUEL_HANDLED,
  DUEL_LEFT_OUT,
  DUEL_UNAFFECTED,
  ACCURACY_HANDLED,
  ACCURACY_UNMODELLED,
  SPECIES_AS,
  TARGET_HANDLED,
} from '../src/lib/battleRules.ts'
import {
  build,
  family,
  histories,
  monthEnd,
  RawTotal,
  slug,
  Smogon,
  withPrevious,
  type MetaEntry,
  type Snapshot,
} from './smogon.ts'
import { pastSpreads, type PastWanted } from './pastSpreads.ts'
import {
  FORMAT as TOURNAMENT_FORMAT,
  LimitlessVgc,
  type Round,
  type Standing,
  type TournamentEvent,
  type UpcomingEvent,
} from './limitlessVgc.ts'
import { playerNamesOf, playersByRegulation, playersOf } from './tournamentPlayers.ts'
import { matchesOf, teamIndexOf } from './teamIndex.ts'
import { SearchIndex } from './tournamentSearch.ts'
import {
  LimitlessOnline,
  ONLINE_FORMAT,
  onlinePlayersOf,
  type OnlineEvent,
  type OnlineStanding,
  type Skipped,
} from './limitlessOnline.ts'
import { ONLINE_OVERRIDES } from './onlineOverrides.ts'
import {
  ITEM_CELL,
  ITEM_ICONS,
  MENU_CELL,
  POKEMON_ICONS,
  SMOGON_SPRITES,
  SpriteSource,
  asGen5,
  iconIndexes,
  largeIcon,
  menuSheet,
  renderAsMenuIcon,
  sheetLayout,
  smogonSlug,
  trimSheet,
} from './sprites.ts'
import {
  addedItemArt,
  addedPokemonArt,
  HOME_RENDERS,
  HOME_REPO,
  homeFiles,
  itemArt,
  itemFile,
  menuIcons,
  RepoImages,
} from './homeRenders.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(ROOT, 'node_modules/.cache')
const SOURCES_FILE = join(ROOT, 'scripts/sources.json')
const OUT = join(ROOT, 'src/data/generated')
/** Sprites the app imports (hashed by Vite), and the ones it loads by URL, one per Pokémon. */
const SPRITES_OUT = join(ROOT, 'src/assets/sprites')
const PUBLIC_SPRITES = join(ROOT, 'public/sprites')

const SHOWDOWN_REPO = 'https://github.com/smogon/pokemon-showdown.git'
/** Who's asking, on the requests to the sites without an API of their own for us (Limitless VGC's): the site, to be
 * reached at. */
const USER_AGENT = 'sproutvgc (+https://kpagcha.github.io/sproutvgc/)'
const POKEAPI_RAW = 'https://raw.githubusercontent.com/PokeAPI/pokeapi'
const CLIENT_REPO = 'https://github.com/smogon/pokemon-showdown-client.git'
const CLIENT_RAW = 'https://raw.githubusercontent.com/smogon/pokemon-showdown-client'
/** The parts of Showdown's repo its `Dex` needs. */
const SHOWDOWN_PATHS = ['/data/', '/sim/', '/lib/', '/config/', '/package.json']

interface Sources {
  showdown: string
  pokeapi: string
  /** Showdown's client, for its table of where each Pokémon's icon is on the sheet. */
  client: string
  /** Smogon's damage calc (`damageCalc.ts`): the commit of its repo it's built from, into `vendor/`. */
  calc: string
  /** The day Showdown's sprites were fetched: they aren't versioned, so this keys their cache. */
  sprites: string
  /** PokéAPI's sprites repo, for its Pokémon HOME renders and Champions menu icons (`homeRenders.ts`). */
  home: string
  /**
   * The months of Smogon's usage stats, by regulation (`"M-C": ["2026-09"]`): every one its format has, oldest first.
   * Past regulations stay, as their history: each one listed is generated, current or not.
   */
  smogon: Record<string, string[]>
  /** The months of past games' VGC formats the new Pokémon's spreads are read from, by month: the format's ID
   * (`pastSpreads.ts`). By hand, a month of each set of rules. */
  past: Record<string, string>
  /**
   * The official tournaments on Limitless VGC, by regulation (`"M-C": [443, 444]`), by their number there, oldest
   * first: every one it lists. Past regulations stay, as Smogon's months do.
   */
  limitlessvgc: Record<string, number[]>
}

// The little of Showdown's API used here.
interface Species {
  id: string
  name: string
  num: number
  exists: boolean
  /** The item it evolves with into it. */
  evoItem?: string
  /** Its G-Max Move, if it can Gigantamax. */
  canGigantamax?: string
  isNonstandard: string | null
  /** The species a forme belongs to ("Garchomp" for Garchomp-Mega-Z), and the forme ("Mega-Z"; empty for the base). */
  baseSpecies: string
  forme: string
  abilities: Record<string, string>
  types: string[]
  baseStats: Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>
  weightkg: number
  /** The name of its sprites on Showdown's server: `garchomp-megaz`. */
  spriteid: string
  /** The item it needs: a Mega Stone, or Ogerpon's masks. */
  requiredItem?: string
  prevo: string
  evos: string[]
  isMega?: boolean
  /** Formes a battle changes it into (Megas, Aegislash-Blade): the forme it changes from. */
  battleOnly?: string | string[]
  /** Formes that only look different (Vivillon's patterns). */
  isCosmeticForme?: boolean
}
/** An ability, move or item. */
interface Entry {
  id: string
  name: string
  num: number
  isNonstandard: string | null
}
interface Move extends Entry {
  type: string
  category: 'Physical' | 'Special' | 'Status'
  basePower: number
  /** `true` for moves that never miss. */
  accuracy: number | true
  pp: number
  noPPBoosts?: boolean
  priority: number
  target: string
  flags: Record<string, 1>
  /** Its chances of side effects (from `secondary` too), which Sheer Force trades for power. */
  secondaries: unknown[] | null
  /** Boosted by Sheer Force with no side effects to lose. */
  hasSheerForceBoost?: boolean
  /** How many times it hits: a number, or the least and the most. */
  multihit?: number | number[]
  /** What it does to its user, always, and to its stats (Close Combat's, Scale Shot's). */
  self?: { boosts?: Record<string, number> } | null
  selfBoost?: { boosts?: Record<string, number> }
  /** Its user faints: always, or if it hits. */
  selfdestruct?: string | false
  /** A Z-Move's Z-Crystal, by ID. */
  isZ?: string | false
  /** A Max Move: true, or a G-Max Move's Pokémon ("Pikachu"). */
  isMax?: string | true
}
interface Item extends Entry {
  /** Its cell on Showdown's item sheet. */
  spritenum: number
  /** A Mega Stone's Pokémon and the Mega it becomes: `{ Garchomp: 'Garchomp-Mega-Z' }`. */
  megaStone?: Record<string, string>
  isBerry: boolean
  /** The Pokémon it only works for (Mega Stones, Ogerpon's masks). */
  itemUser?: string[]
  /** A Z-Crystal's Z-Move: its own name, or true for a type's. */
  zMove?: string | true
  /** A signature Z-Crystal's move, which it turns into its Z-Move. */
  zMoveFrom?: string
  isPokeball?: boolean
}

/** Items with no use in a battle nor to evolve: what they're worth, or what they were for outside battles. Kept by hand
 * (Showdown doesn't tell them apart). */
const NO_BATTLE_ITEMS = new Set(['bignugget', 'bottlecap', 'goldbottlecap', 'mail', 'prettyfeather', 'rarebone'])
/** Fossils, revived into Pokémon. */
const FOSSIL = /Fossil|^Old Amber$/
interface RuleTable {
  isBannedSpecies(species: Species): boolean
  isBanned(thing: string): boolean
  /** Whether the format has a rule, by ID ("speciesclause"). */
  has(rule: string): boolean
  /** The rules that take a value ("Item Clause = 1"), by ID. */
  valueRules: Map<string, string>
  maxTeamSize: number
  maxMoveCount: number
}
interface Format {
  name: string
  mod: string
}
interface ModdedDex {
  /** `getMovePool`: every move a species can learn, its pre-evolutions' and base forme's included (in Gen 9's, only
   * those with a Gen 9 source). `getFullLearnset`: its learnset's moves and their sources in every game ("8L30", level 30
   * in Gen 8), its own first, then its pre-evolutions' and base forme's. */
  species: {
    all(): readonly Species[]
    get(name: string): Species
    getMovePool(id: string): Set<string>
    getFullLearnset(id: string): { learnset: Record<string, string[]> }[]
  }
  abilities: { all(): readonly Entry[] }
  natures: { all(): readonly { id: string; name: string; plus?: string; minus?: string }[] }
  moves: { all(): readonly Move[] }
  items: { all(): readonly Item[]; get(name: string): Item }
  formats: { all(): readonly Format[]; getRuleTable(format: Format): RuleTable }
  forFormat(format: Format): ModdedDex
  /** A mod's dex: `gen1` … `gen9` for each generation's games, tagging what they lack as nonstandard. */
  mod(name: string): ModdedDex
  /**
   * Descriptions by ID, resolved for this dex: its mod's own text when it has one (Champions changes some abilities),
   * else its generation's, else the latest; a missing `desc` or `shortDesc` falls back to the other.
   */
  loadTextData(): Record<TextTable, Record<string, { desc: string; shortDesc: string }>>
}
type TextTable = 'Abilities' | 'Moves' | 'Items'

/**
 * The move flags the app shows, of Showdown's: what boosts or blocks a move (Iron Fist, Soundproof, Bulletproof,
 * Gravity), whether it makes contact, takes two turns (`charge`) or can't be used twice in a row, `protect` inverted:
 * damaging moves that go through Protect, and `sheerforce`, not a flag of Showdown's: moves Sheer Force boosts, as its
 * code decides them (side effects, or `hasSheerForceBoost`).
 */
/** A move's power: 0 where it varies, as for a type's Z-Move and a Max or G-Max Move, whose power comes from the move
 * they're made from (Showdown's 1 and 10 are placeholders). A signature Z-Move's is its own. */
const powerOf = (m: Move) => (m.isMax || (m.isZ && m.basePower <= 1) ? 0 : m.basePower)
/** The most times a move hits. */
const maxHits = (m: Move) => (Array.isArray(m.multihit) ? Math.max(...m.multihit) : (m.multihit ?? 1))

const MOVE_FLAGS = [
  'contact',
  'sound',
  'punch',
  'bite',
  'slicing',
  'pulse',
  'sheerforce',
  'bullet',
  'wind',
  'powder',
  'dance',
  'heal',
  'gravity',
  'bypasssub',
  'reflectable',
  'protect',
  'charge',
  'cantusetwice',
] as const

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
}

function latestCommit(repo: string): string {
  return git(ROOT, 'ls-remote', repo, 'refs/heads/master').split('\t')[0]!
}

/** Showdown's repo at `commit`, sparse-checked out into the cache on first use. */
function showdownCheckout(commit: string): string {
  const dir = join(CACHE, 'showdown', commit)
  if (existsSync(join(dir, 'sim/dex.ts'))) return dir
  console.log(`Fetching Pokémon Showdown ${commit.slice(0, 7)}…`)
  mkdirSync(dir, { recursive: true })
  git(dir, 'init', '-q')
  git(dir, 'remote', 'add', 'origin', SHOWDOWN_REPO)
  git(dir, 'sparse-checkout', 'set', '--no-cone', ...SHOWDOWN_PATHS)
  git(dir, 'fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', commit)
  git(dir, 'checkout', '-q', 'FETCH_HEAD')
  return dir
}

/** The body of a GET request. Server errors and dropped connections are usually brief: try a few times. */
async function get(url: string): Promise<string> {
  return (await getBinary(url, false))!.toString('utf8')
}

/** The body of a GET request as bytes, or null when `missingOk` and there's nothing there (404). */
async function getBinary(url: string, missingOk: boolean, headers?: Record<string, string>): Promise<Buffer | null> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers }).catch((error: Error) => error)
    if (res instanceof Response && res.ok) return Buffer.from(await res.arrayBuffer())
    if (missingOk && res instanceof Response && res.status === 404) return null
    const retry = !(res instanceof Response) || res.status >= 500
    if (!retry || attempt === 4)
      throw new Error(`${url}: ${res instanceof Response ? `HTTP ${res.status}` : res.message}`)
    await new Promise((wait) => setTimeout(wait, 2000 * attempt))
  }
}

/** A PokéAPI CSV at `commit`, cached, as rows of named columns. */
async function pokeapiCsv(commit: string, file: string): Promise<Record<string, string>[]> {
  const path = join(CACHE, 'pokeapi', commit, file)
  if (!existsSync(path)) {
    const csv = await get(`${POKEAPI_RAW}/${commit}/data/v2/csv/${file}`)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, csv)
  }
  const [head, ...rows] = parseCsv(readFileSync(path, 'utf8'))
  return rows.map((row) => Object.fromEntries(head!.map((col, i) => [col, row[i] ?? ''])))
}

/** Minimal RFC 4180 parsing: quoted fields may hold commas, newlines and doubled quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[i++]
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((f) => f)) rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

/** Showdown's IDs are names lowercased with everything but letters and digits removed. */
const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

function regulation(): string {
  const m = readFileSync(join(ROOT, '.env'), 'utf8').match(/^VITE_REGULATION=(.+)$/m)
  if (!m) throw new Error('VITE_REGULATION is missing from .env')
  return m[1]!.trim()
}

/** Names in `language` (PokéAPI's identifier) by Showdown ID, from a PokéAPI table (`abilities`) and its names table
 * (`ability_names`, keyed by `ability_id`). */
async function pokeapiNames(
  commit: string,
  language: string,
  table: string,
  namesTable: string,
  key: string,
): Promise<Map<string, string>> {
  const languageId = (await pokeapiCsv(commit, 'languages.csv')).find((l) => l.identifier === language)?.id
  if (!languageId) throw new Error(`PokéAPI has no language "${language}"`)
  const ids = new Map((await pokeapiCsv(commit, `${table}.csv`)).map((r) => [r.id, toId(r.identifier!)]))
  const names = new Map<string, string>()
  for (const r of await pokeapiCsv(commit, `${namesTable}.csv`)) {
    if (r.local_language_id === languageId) names.set(ids.get(r[key]!)!, r.name!)
  }
  return names
}

/** The categories whose entries are new to a regulation or gone from it (`news.json`). */
const NEWS_CATEGORIES: readonly string[] = ['pokemon', 'moves', 'abilities', 'items']

/** What's new to the current regulation and gone since the one before, by category, with the gone ones' names. */
interface News {
  regulation: string
  previous: string | null
  new: Record<string, string[]>
  gone: Record<string, string[]>
  names: Record<string, Record<string, Record<string, string>>>
  /** The gone Pokémon's and items' cells on the icon sheets, drawn after the regulation's own. */
  icons: { pokemon: Record<string, number>; items: Record<string, number> }
}

/** A regulation's entry in the changelog (`changelog/<reg>.json`, written while it's the current one and kept after):
 * what's new to it and gone since the one before, what changed for what both have, and the names of every entry it
 * mentions in every locale (the dex may no longer have them by the time it's read). */
interface Changelog {
  regulation: string
  previous: string
  /** When it started (`regulationDates.ts`), which orders the changelog. */
  date: string
  new: Record<string, string[]>
  gone: Record<string, string[]>
  changed?: Changes
  names: Record<string, Record<string, Record<string, string>>>
}

/** A regulation's available entries, by category, and since when it's been the current one (the first generation of
 * it), which orders them: the regulation before the current one is the latest before it. */
interface Archive {
  regulation: string
  since: string
  available: Record<string, string[]>
  /** Its entries' facts (`regulations/<reg>.facts.json`), for what changed in the regulation after it. */
  facts?: Facts
}

const ARCHIVES = join(OUT, 'regulations')

/** Every regulation's archive, by regulation. */
function readArchives(): Record<string, Archive> {
  const all: Record<string, Archive> = {}
  if (!existsSync(ARCHIVES)) return all
  for (const file of readdirSync(ARCHIVES).filter((f) => f.endsWith('.json') && !f.endsWith('.facts.json'))) {
    const a = JSON.parse(readFileSync(join(ARCHIVES, file), 'utf8')) as Archive
    const facts = join(ARCHIVES, file.replace(/\.json$/, '.facts.json'))
    if (existsSync(facts)) a.facts = JSON.parse(readFileSync(facts, 'utf8')) as Facts
    all[a.regulation] = a
  }
  return all
}

/** The current regulation's archive, rewritten each generation (what it has can change with a repin). */
async function writeArchive(regulation: string, since: string, available: Record<string, string[]>) {
  await writeJson(`regulations/${regulation}.json`, { regulation, since, available })
}

/** An event's teams for the Teams page's index, with its regulation. */
type TeamEvent = Parameters<typeof teamIndexOf>[0][number] & { regulation: string }

/** Each regulation's teams index, `<folder>/<reg>.json` (`mc`), the files of regulations no longer listed removed. */
async function writeTeamIndexes(folder: string, events: readonly TeamEvent[]) {
  const regs = [...new Set(events.map((e) => e.regulation))]
  rmSync(join(OUT, folder), { recursive: true, force: true })
  for (const r of regs)
    await writeJson(
      `${folder}/${r.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`,
      teamIndexOf(events.filter((e) => e.regulation === r)),
    )
}

/** What damaging moves do every time to the turns and to their user's stats, for the damage calculator's one on one
 * (`src/lib/duel.ts`), the ones that do something alone: `boosts`, its user's stages it changes; `turn`, when it can be
 * used, `first` on its user's first turn alone (Fake Out), `alternate` not twice in a row (Gigaton Hammer), `recharge` its
 * user missing the next one (Hyper Beam), `charge` the one before (Solar Beam), but in the weather `skips`; `flinch`, always;
 * `faints`, its user. */
function moveEffects(moves: Move[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const code = (m: Move, key: string) => String((m as unknown as Record<string, unknown>)[key] ?? '')
  for (const m of moves.filter((x) => x.category !== 'Status')) {
    const always = ((m.secondaries ?? []) as Secondary[]).filter((x) => (x.chance ?? 100) >= 100)
    const boosts: Record<string, number> = {}
    // Meteor Beam's and Electro Shot's, as they charge.
    const charging = m.flags.charge && /boost\(\{\s*(\w+):\s*(-?\d+)/.exec(code(m, 'onTryMove'))
    const all = [m.self?.boosts, m.selfBoost?.boosts, ...always.map((x) => x.self?.boosts)]
    if (charging) all.push({ [charging[1]!]: Number(charging[2]) })
    for (const b of all) for (const [stat, n] of Object.entries(b ?? {})) boosts[stat] = (boosts[stat] ?? 0) + n
    const turn = code(m, 'onTry').includes('activeMoveActions')
      ? 'first'
      : m.flags.cantusetwice
        ? 'alternate'
        : m.flags.recharge
          ? 'recharge'
          : m.flags.charge
            ? 'charge'
            : null
    const skips = /sunnyday/.test(code(m, 'onTryMove')) ? 'Sun' : /raindance/.test(code(m, 'onTryMove')) ? 'Rain' : null
    const effects = {
      ...(Object.keys(boosts).length && { boosts }),
      ...(turn && { turn }),
      ...(turn === 'charge' && skips && { skips }),
      ...(always.some((x) => x.volatileStatus === 'flinch') && { flinch: true }),
      ...(m.selfdestruct && { faints: true }),
    }
    if (Object.keys(effects).length) out[m.id] = effects
  }
  return out
}
interface Secondary {
  chance?: number
  volatileStatus?: string
  self?: { boosts?: Record<string, number> }
}

/** A JSON object with one entry per line (so diffs are one line per change), formatted with the project's Prettier
 * settings. */
async function writeJson(file: string, data: Record<string, unknown>) {
  const path = join(OUT, file)
  const lines = Object.entries(data).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
  const options = await prettier.resolveConfig(path)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, await prettier.format(`{\n${lines.join(',\n')}\n}`, { ...options, filepath: path }))
  console.log(`Wrote ${file}`)
}

/** A short fingerprint of a source description, recorded by the curated text written from it. */
function hashText(short: string, long: string): string {
  return createHash('sha256')
    .update(
      `${short}
${long}`,
    )
    .digest('hex')
    .slice(0, 8)
}

/** A curated description: our own English, or its translation. */
interface Curated {
  short: string
  long?: string
  /** The text it was written from: Showdown's for English, ours in English for a translation (`hashText` of both). */
  source: string
}

/**
 * Compares curated descriptions with the source they were written from: entries whose source changed since (to
 * revise), entries the regulation has with no curated text yet, and curated entries it no longer has. `source` names
 * the text they're written from, `hash` fingerprints it for an entry (`undefined` for one with nothing to write from).
 */
function reportDrift(
  key: string,
  locale: Locale,
  available: Entry[],
  curated: Record<string, Curated>,
  source: string,
  hash: (e: Entry) => string | undefined,
) {
  const file = `src/i18n/${locale}/${key}.ts`
  const changed = available.filter((e) => curated[e.id] && hash(e) && curated[e.id]!.source !== hash(e))
  const writable = available.filter((e) => hash(e))
  const unwritten = writable.filter((e) => !curated[e.id])
  const gone = Object.keys(curated).filter((id) => !writable.some((e) => e.id === id))
  if (changed.length) {
    console.warn(`${source} changed for these ${key}; revise their descriptions in ${file}:`)
    for (const e of changed) console.warn(`  ${e.id}: source ${curated[e.id]!.source} -> ${hash(e)}`)
  }
  if (gone.length) console.warn(`${file} describes ${key} with nothing to write from: ${gone.join(', ')}`)
  console.log(`${key} descriptions (${locale}): ${writable.length - unwritten.length} of ${writable.length} written`)
  if (unwritten.length) {
    console.warn(`Not described yet; write them in ${file}, each with its source:`)
    for (const e of unwritten) console.warn(`  ${e.id}: source ${hash(e)}`)
  }
}

/** A dex category the script generates. */
interface Category {
  /** Output files (`<key>.json`, `<key>.names.<locale>.json`) and the `overrides.ts` key. */
  key: CategoryKey
  /** Every entry, with whether the regulation has it. */
  entries: () => (Entry & { available: boolean })[]
  /** PokéAPI's table, its names table and the names table's key column. */
  pokeapi: [table: string, names: string, key: string]
  /** Showdown's text table, for categories whose descriptions go in `<key>.json`. */
  text?: TextTable
  /** Our curated descriptions written from Showdown's, checked for drift (`src/i18n/en/<key>.ts`). */
  curated?: Record<string, Curated>
  /** The Pokémon with each entry, for categories whose pages list them (`<key>.holders.json`). */
  holders?: (id: string, scope: Scope) => string[]
  /** What the category's pages show of each entry (`<key>.data.json`). */
  details?: (id: string, scope: Scope) => Record<string, unknown>
  /**
   * Builds a locale's names of some Pokémon from the names its sources give (by ID), for categories whose entries the
   * sources don't name one by one: Pokémon formes.
   */
  compose?: (names: Map<string, string>, species: readonly Species[]) => Map<string, string>
}

/** What an entry's data draws on: the legal Pokémon and the regulation's moves for the regulation's entries, those and
 * the Not legal ones for the dex's Not legal entries (`outside/`). */
interface Scope {
  /** The Pokémon that count, by ID. */
  has: ReadonlySet<string>
  /** A Pokémon's moves that count, by ID. */
  learnset: (id: string) => string[]
  /** The Pokémon that can have an ability, in Pokédex order. */
  holders: (ability: string) => string[]
  fewHolders: (ability: string) => string[] | undefined
  fewLearners: (move: string) => string[] | undefined
  /** Each Pokémon's and item's cell on its icon sheet. */
  pokemonCell: ReadonlyMap<string, number>
  itemCell: ReadonlyMap<string, number>
}

/** A format's legal Pokémon, Mega Evolutions included. A forme battles change it into is legal when one it changes from
 * is: the format bans Ogerpon, not its Tera formes, which no team can bring anyway. */
function legalSpecies(dex: ModdedDex, rules: RuleTable): Species[] {
  const allowed = dex.species.all().filter((s) => s.exists && !rules.isBannedSpecies(s))
  const allowedIds = new Set(allowed.map((s) => s.id))
  return allowed.filter(
    (s) => !s.battleOnly || [s.battleOnly].flat().some((from) => allowedIds.has(dex.species.get(from).id)),
  )
}

/** A Pokémon's abilities in slot order, once each. Whether one is the hidden ability makes no difference in competitive
 * play, so it isn't kept. */
const abilitiesOf = (s: Species) => [
  ...new Set(
    (['0', '1', 'H', 'S'] as const).flatMap((slot) => {
      const a = (s.abilities as Record<string, string | undefined>)[slot]
      return a ? [toId(a)] : []
    }),
  ),
]
/** A move's PP as Champions has it: capped at 20, then PP Ups always applied (`calculatePP` in its scripts). */
const championsPp = (m: Move) => (m.noPPBoosts ? m.pp : (m.pp / 5 + 1) * 4)
const TYPE_IDS = new Set<string>(TYPES)

/**
 * Each generation's own data, for the dex's pages per generation (`/dex/gen4/pokemon/garchomp`) and its lists' tabs:
 * what that generation's games had (Showdown's `gen1` … `gen9` mods), as the differences from the Champions dex's data
 * the app already has for every entry it shows, legal or Not legal (`outside/gen<N>.json`), and every Pokémon's moves
 * in those games (`outside/gen<N>.learnsets.json`). The differences: a Pokémon's types, base stats (Gen 1's Special both
 * Special Attack and Special Defense) and abilities (none before Gen 3); a move's type, category, power, accuracy,
 * PP (the game's, before PP Ups), priority and target; and Showdown's text of a move, ability or item where that
 * generation's differs. A generation's moves are each Pokémon's with a source in that generation's games (Showdown tags them
 * by generation: "4L10"), its pre-evolutions' and base forme's too, but not Virtual Console's transfers ("7V"); kept as
 * positions in the generation's sorted list of moves, which takes a third of the room the IDs would.
 */
async function writeGenerations(
  dex: ModdedDex,
  genDexes: readonly ModdedDex[],
  masks: Record<string, Record<string, number>>,
  movesById: ReadonlyMap<string, Move>,
) {
  const baseText = dex.loadTextData()
  for (const [i, genDex] of genDexes.entries()) {
    const g = i + 1
    const inGen = (key: string) =>
      Object.keys(masks[key]!)
        .filter((id) => masks[key]![id]! & (1 << i))
        .sort()
    const abilities = new Set(inGen('abilities'))
    const moves = inGen('moves')
    const moveSet = new Set(moves)
    /** The fields of `now` that differ from `then`. */
    const diff = (now: Record<string, unknown>, then: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(then[k])))
    const pokemonOf = (s: Species, gen: number | null, has: (a: string) => boolean) => {
      const st = s.baseStats
      return {
        types: s.types.map(toId),
        stats: [st.hp, st.atk, st.def, st.spa, st.spd, st.spe],
        abilities: gen !== null && gen < 3 ? [] : abilitiesOf(s).filter(has),
      }
    }
    const genMoves = new Map(genDex.moves.all().map((m) => [m.id, m]))
    const moveOf = (m: Move, pp: number) => ({
      // Curse's "???" (Gens 2 to 4) isn't a type the app draws: it keeps its later one.
      ...(TYPE_IDS.has(toId(m.type)) && { type: toId(m.type) }),
      category: toId(m.category),
      power: powerOf(m),
      accuracy: m.accuracy,
      pp,
      priority: m.priority,
      target: m.target,
    })
    const pokemon: Record<string, Record<string, unknown>> = {}
    for (const id of inGen('pokemon')) {
      const d = diff(
        pokemonOf(genDex.species.get(id), g, (a) => abilities.has(a)),
        pokemonOf(dex.species.get(id), null, () => true),
      )
      if (Object.keys(d).length) pokemon[id] = d
    }
    const moveDiffs: Record<string, Record<string, unknown>> = {}
    for (const id of moves) {
      const m = genMoves.get(id)
      const then = movesById.get(id)
      if (!m || !then) continue
      const d = diff(moveOf(m, m.pp), moveOf(then, championsPp(then)))
      if (Object.keys(d).length) moveDiffs[id] = d
    }
    const genText = genDex.loadTextData()
    const text: Record<string, Record<string, { short: string; long: string }>> = {}
    for (const [key, table] of [
      ['moves', 'Moves'],
      ['abilities', 'Abilities'],
      ['items', 'Items'],
    ] as const) {
      text[key] = {}
      for (const id of inGen(key)) {
        const now = genText[table][id]
        const then = baseText[table][id]
        if (!now?.shortDesc) continue
        if (then && now.shortDesc === then.shortDesc && now.desc === then.desc) continue
        text[key][id] = { short: now.shortDesc, long: now.desc }
      }
    }
    await writeJson(`outside/gen${g}.json`, { pokemon, moves: moveDiffs, text })

    const learnsets: Record<string, number[]> = {}
    const position = new Map(moves.map((m, at) => [m, at]))
    for (const id of inGen('pokemon')) {
      const learned = new Set(
        genDex.species
          .getFullLearnset(id)
          .flatMap((l) => Object.entries(l.learnset))
          .filter(([move, from]) => moveSet.has(move) && from.some((x) => x[0] === String(g) && !x.includes('V')))
          .map(([move]) => move),
      )
      if (learned.size) learnsets[id] = [...learned].map((m) => position.get(m)!).sort((a, b) => a - b)
    }
    await writeJson(`outside/gen${g}.learnsets.json`, { moves, pokemon: learnsets })
  }
}

async function main() {
  const saved = readFileSync(SOURCES_FILE, 'utf8')
  const parsed = JSON.parse(saved) as Partial<Sources>
  const today = new Date().toISOString().slice(0, 10)
  const sources: Sources = {
    showdown: parsed.showdown!,
    pokeapi: parsed.pokeapi!,
    client: parsed.client ?? latestCommit(CLIENT_REPO),
    calc: parsed.calc ?? latestCommit(CALC_REPO),
    sprites: parsed.sprites ?? today,
    home: parsed.home ?? latestCommit(HOME_REPO),
    smogon: typeof parsed.smogon === 'object' ? parsed.smogon : {},
    past: parsed.past ?? {},
    limitlessvgc: typeof parsed.limitlessvgc === 'object' ? parsed.limitlessvgc : {},
  }
  if (process.argv.includes('--update')) {
    sources.showdown = latestCommit(SHOWDOWN_REPO)
    sources.pokeapi = latestCommit('https://github.com/PokeAPI/pokeapi.git')
    sources.client = latestCommit(CLIENT_REPO)
    sources.calc = latestCommit(CALC_REPO)
    sources.sprites = today
    sources.home = latestCommit(HOME_REPO)
    console.log(
      `Pinned Showdown ${sources.showdown.slice(0, 7)}, PokéAPI ${sources.pokeapi.slice(0, 7)}, ` +
        `Showdown's client ${sources.client.slice(0, 7)}, the damage calc ${sources.calc.slice(0, 7)}, ` +
        `sprites of ${sources.sprites}, HOME renders ${sources.home.slice(0, 7)}`,
    )
  } else if (process.argv.includes('--update-showdown')) {
    // Showdown alone, for the upstream check's pull request: its data changes, nothing else moves.
    sources.showdown = latestCommit(SHOWDOWN_REPO)
    console.log(`Pinned Showdown ${sources.showdown.slice(0, 7)}`)
  }
  if (process.argv.includes('--update-calc')) {
    sources.calc = latestCommit(CALC_REPO)
    console.log(`Pinned the damage calc ${sources.calc.slice(0, 7)}`)
  }
  // The damage calc at its pin, built and installed if it isn't: what it covers is checked against the regulation below.
  ensureCalc(ROOT, CACHE, sources.calc)

  const reg = regulation()
  const languages = Object.entries(LANGUAGES) as [Exclude<Locale, 'en'>, Language][]
  const dir = showdownCheckout(sources.showdown)
  const jiti = createJiti(import.meta.url, { moduleCache: true })
  const { Dex } = (await jiti.import(join(dir, 'sim/dex.ts'))) as { Dex: ModdedDex }

  // The regulation's VGC format, e.g. "[Gen 9 Champions] VGC 2026 Reg M-C". Its mod is the data that regulation
  // uses: `champions` for the current one, a frozen snapshot like `championsregmb` for past ones.
  /** A regulation's VGC format on Showdown, if it still has it. */
  const formatOf = (r: string) => {
    const pattern = new RegExp(`^\\[Gen 9 Champions\\] VGC \\d+ Reg ${r.replace(/[^\w]/g, '\\$&')}$`)
    return Dex.formats.all().find((f) => pattern.test(f.name))
  }
  const format = formatOf(reg)
  if (!format) throw new Error(`Showdown ${sources.showdown.slice(0, 7)} has no VGC format for Regulation ${reg}`)
  const dex = Dex.forFormat(format)
  const rules = dex.formats.getRuleTable(format)
  console.log(`${format.name} (mod: ${format.mod})`)

  // The regulation's legal Pokémon.
  const roster = legalSpecies(dex, rules)
  console.log(`${roster.length} legal Pokémon`)
  const legal = new Set(roster.map((s) => s.id))
  const abilitiesHeld = new Set(roster.flatMap((s) => Object.values(s.abilities).map(toId)))
  // Abilities only battle-only formes have (Megas'), which team validation never checks: Showdown still tags some new
  // ones as not in the game yet (Mega Lucario Z's Aura Guard) though the formes that have them are legal.
  const battleOnlyAbilities = new Set(
    roster.filter((s) => s.battleOnly).flatMap((s) => Object.values(s.abilities).map(toId)),
  )
  const movesLearned = new Set([...roster.flatMap((s) => [...dex.species.getMovePool(s.id)]), ...MOVES_EVERYONE_USES])
  const moveAvailable = (m: Move) => movesLearned.has(m.id) && !m.isNonstandard && !rules.isBanned(`move:${m.id}`)
  const itemAvailable = (i: Item) => !i.isNonstandard && !rules.isBanned(`item:${i.id}`)
  const movesById = new Map(dex.moves.all().map((m) => [m.id, m]))
  const availableMoves = new Set([...movesById.values()].filter((m) => m.num > 0 && moveAvailable(m)).map((m) => m.id))

  // What the dex shows besides the regulation's entries, tagged Not legal (`outside/`, read by the dex alone): every
  // generation's that the regulation doesn't have, their gimmicks too (Z-Moves, Gigantamax, Primal, Totems, the Megas
  // Champions lacks), but Showdown's own (`CAP`, its fan-made Pokémon, and `Custom`, Xerneas-Neutral). Their data is
  // the Champions dex's, which keeps every entry it drops.
  /** Whether the dex shows an entry as Not legal. */
  const notLegal = (_key: CategoryKey, e: Entry & { available: boolean }) =>
    !e.available && e.isNonstandard !== 'CAP' && e.isNonstandard !== 'Custom'
  const outsidePokemon = dex.species
    .all()
    .filter((s) => s.exists && s.num > 0 && notLegal('pokemon', { ...s, available: legal.has(s.id) }))
  const outsideMoves = new Set(
    [...movesById.values()]
      .filter((m) => m.num > 0 && notLegal('moves', { ...m, available: moveAvailable(m) }))
      .map((m) => m.id),
  )

  // Each sprite sheet holds the regulation's entries in ID order, the order of the generated files: an entry's cell
  // is its position in that order.
  const byId = <T extends { id: string }>(list: readonly T[]) => [...list].sort((a, b) => a.id.localeCompare(b.id))
  const legalItems = byId(dex.items.all().filter((i) => i.num > 0 && itemAvailable(i)))
  const pokemonCell = new Map(byId(roster).map((s, i) => [s.id, i]))
  const itemCell = new Map(legalItems.map((it, i) => [it.id, i]))
  // What the regulation before had and this one doesn't (`news.json`'s gone) is drawn too, dimmed, so its Pokémon
  // and items go on the sheets after the regulation's own, their cells in `news.json`'s `icons`.
  const archives = readArchives()
  const lastReg = Object.values(archives)
    .filter((a) => a.regulation !== reg)
    .sort((a, b) => b.since.localeCompare(a.since))[0]
  const gonePokemon = byId(
    (lastReg?.available.pokemon ?? []).filter((id) => !legal.has(id)).map((id) => dex.species.get(id)),
  ).filter((s) => s.exists)
  const legalItemIds = new Set(legalItems.map((it) => it.id))
  const goneItems = byId(
    (lastReg?.available.items ?? []).filter((id) => !legalItemIds.has(id)).map((id) => dex.items.get(id)),
  ).filter((it) => it.num > 0)
  const goneIcons = {
    pokemon: Object.fromEntries(gonePokemon.map((s, i) => [s.id, roster.length + i])),
    items: Object.fromEntries(goneItems.map((it, i) => [it.id, legalItems.length + i])),
  }
  // Each item's category, for the item rankings to filter by (`itemCategories.ts`): every one the regulation has
  // gets one, or the generator stops, to place it there.
  const categoryOf = itemCategorizer(dex as unknown as Parameters<typeof itemCategorizer>[0])
  const uncategorized = legalItems.filter((it) => !categoryOf(it.id)).map((it) => it.id)
  if (uncategorized.length)
    throw new Error(`Items with no category; place them in scripts/itemCategories.ts:\n  ${uncategorized.join('\n  ')}`)
  const speciesId = (name: string) => dex.species.get(name).id
  /** Each Z-Crystal's Z-Move. */
  const zMoveOf = new Map(dex.moves.all().flatMap((m) => (m.isZ ? [[m.isZ, m.id] as const] : [])))
  // What evolves a Pokémon, from Showdown's evolution data, and Milcery's Sweets (cosmetic formes there).
  const evolutionItems = new Set(dex.species.all().flatMap((sp) => (sp.evoItem ? [toId(sp.evoItem)] : [])))
  /** An item's kind: a Mega Stone, a berry, a Z-Crystal, a Poké Ball, a TR, an item that evolves a Pokémon and does
   * nothing in a battle (Metal Coat, King's Rock, Deep Sea Tooth do, so they're held items), a fossil, an item of no
   * use in a battle, or else a held item. */
  const itemKind = (it: Item): string => {
    // Its effects in a battle: its event handlers.
    const battle = Object.entries(it).some(([k, v]) => /^on[A-Z]/.test(k) && typeof v === 'function')
    if (it.megaStone) return 'mega'
    if (it.isBerry) return 'berry'
    if (it.zMove) return 'zcrystal'
    if (it.isPokeball) return 'pokeball'
    if (/^TR\d\d$/.test(it.name)) return 'tr'
    if (!battle && (evolutionItems.has(it.id) || / Sweet$/.test(it.name))) return 'evolution'
    if (FOSSIL.test(it.name)) return 'fossil'
    if (NO_BATTLE_ITEMS.has(it.id)) return 'other'
    return 'held'
  }
  const FEW_LEARNERS = 3
  /** The scope of some Pokémon (in Pokédex order), each one's moves (`movePool`), and the moves their learnsets keep. */
  const scope = (
    pokemon: readonly Species[],
    movePool: (id: string) => Iterable<string>,
    moves: ReadonlySet<string>,
    cells: Pick<Scope, 'pokemonCell' | 'itemCell'>,
  ): Scope => {
    const has = new Set(pokemon.map((s) => s.id))
    const learnset = (id: string) => [...movePool(id)].filter((m) => moves.has(m)).sort()
    const holders = (ability: string) =>
      pokemon.filter((s) => Object.values(s.abilities).some((a) => toId(a) === ability)).map((s) => s.id)
    // The Pokémon that learn each move, one per species (a Mega learns what its base forme does, a cosmetic forme what
    // its species does, and formes of one species count as one: Population Bomb is Maushold's whatever its family),
    // kept when they're few (`FEW_LEARNERS`): the moves few Pokémon can bring, Rage Fist or Follow Me. A species stands
    // for its forme that learns it when only one does (Bitter Malice, Hisuian Zoroark's), else for its base forme.
    let learnersOf: Map<string, Map<string, string[]>> | undefined
    const learners = () => {
      if (learnersOf) return learnersOf
      learnersOf = new Map()
      for (const s of pokemon) {
        if (s.battleOnly || s.isCosmeticForme) continue
        const species = speciesId(s.baseSpecies)
        for (const m of learnset(s.id)) {
          const bySpecies = learnersOf.get(m) ?? new Map<string, string[]>()
          learnersOf.set(m, bySpecies)
          bySpecies.set(species, [...(bySpecies.get(species) ?? []), s.id])
        }
      }
      return learnersOf
    }
    // And the Pokémon that have an ability when they're few, by species: a species' Megas count as it, but a Mega's
    // own ability is shown as its (Mega Sol, Meganium's Mega).
    const fewHolders = (ability: string) => {
      const bySpecies = Map.groupBy(holders(ability), (id) => speciesId(dex.species.get(id).baseSpecies))
      if (!bySpecies.size || bySpecies.size > FEW_LEARNERS) return undefined
      return [...bySpecies].map(([species, formes]) => (formes.includes(species) ? species : formes[0]!))
    }
    const fewLearners = (move: string) => {
      const bySpecies = learners().get(move)
      if (!bySpecies || bySpecies.size > FEW_LEARNERS) return undefined
      return [...bySpecies].map(([species, formes]) =>
        formes.length === 1 ? formes[0]! : has.has(species) ? species : formes[0]!,
      )
    }
    return { has, learnset, holders, fewHolders, fewLearners, ...cells }
  }
  const legalScope = scope(roster, (id) => dex.species.getMovePool(id), availableMoves, { pokemonCell, itemCell })
  /** Each legal Pokémon's moves the regulation has, by ID. */
  const learnset = legalScope.learnset
  // A Not legal Pokémon's moves as of the last game it was in (Zubat's Sword and Shield ones): Gen 9's move pool keeps
  // only moves with a Gen 9 source, which a Pokémon from an older game has none of. Its sources and its pre-evolutions'
  // and base forme's, those of its latest generation; not Virtual Console's nor Let's Go's transfers ("7V", "8V"),
  // which aren't a game it was in. From Gen 9's dex, which links every Pokémon to its pre-evolutions: the Champions
  // dex leaves out those it doesn't have, and with them their moves (Togepi's egg moves, which Togekiss passes on).
  // Its latest generation is the last whose games have it (a forme's own: Gigantamax's Sword and Shield, though its
  // species is in Scarlet and Violet), as the dex's tabs per generation have it, not the latest of its sources, which an
  // event of a game it isn't in can give (Meltan's Gen 9 one); else, for one no generation's games have, the latest of
  // its own sources.
  const gen9 = Dex.mod('gen9')
  const gameDexes = Array.from({ length: 9 }, (_, i) => Dex.mod(`gen${i + 1}`))
  const lastGameMoves = (id: string) => {
    const chain = gen9.species.getFullLearnset(id)
    const learnsets = chain.length ? chain : dex.species.getFullLearnset(id)
    const sources = learnsets
      .flatMap((l) => Object.entries(l.learnset))
      .map(([move, from]) => [move, from.filter((x) => !x.includes('V'))] as const)
    const inGame = gameDexes.flatMap((d, i) => {
      const s = d.species.get(id)
      return s.exists !== false && s.num > 0 && !s.isNonstandard ? [i + 1] : []
    })
    const own = learnsets[0]
    const gens = Object.values(own?.learnset ?? {}).flatMap((from) => from.filter((x) => !x.includes('V')))
    const last = inGame.length
      ? Math.max(...inGame)
      : Math.max(0, ...gens.map((x) => Number(x[0])).filter(Number.isFinite))
    return new Set(sources.filter(([, from]) => from.some((x) => Number(x[0]) === last)).map(([move]) => move))
  }
  // The Not legal entries' scope: the legal Pokémon and the Not legal ones (the legal ones' moves Champions', the Not
  // legal ones' their last game's), their moves legal or Not legal, their icons on the Not legal sheets
  // (`public/sprites/outside-*.webp`).
  const outsideItems = byId(
    dex.items.all().filter((i) => i.num > 0 && notLegal('items', { ...i, available: itemAvailable(i) })),
  )
  const outsideScope = scope(
    dex.species.all().filter((s) => legal.has(s.id) || outsidePokemon.some((o) => o.id === s.id)),
    (id) => (legal.has(id) ? dex.species.getMovePool(id) : lastGameMoves(id)),
    new Set([...availableMoves, ...outsideMoves]),
    {
      pokemonCell: new Map(byId(outsidePokemon).map((s, i) => [s.id, i])),
      itemCell: new Map(outsideItems.map((it, i) => [it.id, i])),
    },
  )
  // The series' signature moves (`signatures.ts`), from every generation's learnsets.
  const signatures = signatureMoves(
    Dex,
    ((await jiti.import(join(dir, 'data/learnsets.ts'))) as { Learnsets: Parameters<typeof signatureMoves>[1] })
      .Learnsets,
  )
  // And abilities, from every Pokémon's (`signatures.ts`).
  const signatureAbilityIds = signatureAbilities(Dex)

  // Each legal and Not legal Pokémon's gen5 sprite. Showdown hasn't drawn some new Megas yet: Smogon's dex's xy sprite
  // stands in, centered as gen5's are; with neither, their pages show their icon instead.
  const sprites = new SpriteSource(join(CACHE, 'sprites', sources.sprites), (url) => getBinary(url, true))
  const smogonSprites = new SpriteSource(
    join(CACHE, 'sprites', sources.sprites, 'smogon'),
    (url) => getBinary(url, true),
    SMOGON_SPRITES,
  )
  const ownSprites = new Map<string, Buffer>()
  const fromSmogon: string[] = []
  for (const s of [...roster, ...outsidePokemon]) {
    // A cosmetic forme (Vivillon's patterns) is its species' entry over again in Showdown's dex, `spriteid` and all, so
    // its own sprite's name is worked out here, as the others' are there; its species' if it has none.
    const own = s.isCosmeticForme && (await sprites.file(`gen5/${toId(s.baseSpecies)}-${toId(s.forme)}.png`))
    const sprite = own || (await sprites.file(`gen5/${s.spriteid}.png`))
    if (sprite) ownSprites.set(s.id, sprite)
    else {
      const xy = await smogonSprites.file(`xy/${smogonSlug(s.name)}.gif`)
      if (!xy) continue
      ownSprites.set(s.id, await asGen5(xy))
      fromSmogon.push(s.id)
    }
  }
  if (fromSmogon.length) console.log(`No gen5 sprite yet, Smogon's dex's xy one instead: ${fromSmogon.join(', ')}`)
  const unsprited = roster.filter((s) => !ownSprites.has(s.id)).map((s) => s.id)
  if (unsprited.length) console.warn(`No sprite yet, so their pages show their icon: ${unsprited.join(', ')}`)
  const outsideUnsprited = outsidePokemon.filter((s) => !ownSprites.has(s.id)).map((s) => s.id)
  if (outsideUnsprited.length)
    console.log(`Not legal Pokémon with no sprite, their pages showing their icon: ${outsideUnsprited.join(', ')}`)

  // And its Pokémon HOME render, the image shown large if the reader picks it; with none, its sprite is.
  const homeFile = homeFiles(await pokeapiCsv(sources.pokeapi, 'pokemon.csv'))
  const homeNames = new Map<string, string>()
  const homeUnknown = new Set<string>()
  for (const s of [...roster, ...outsidePokemon]) {
    const file = homeFile(s, toId(s.baseSpecies))
    if (file) homeNames.set(s.id, file)
    else if (file === undefined) homeUnknown.add(s.id)
  }
  const homeRenders = await new RepoImages(CACHE, sources.home, HOME_RENDERS, (url) => getBinary(url, true)).files(
    homeNames,
  )
  for (const { id } of outsidePokemon) {
    const art = homeRenders.has(id) ? undefined : await addedPokemonArt(id)
    if (art) homeRenders.set(id, art)
  }
  for (const [list, whose, log] of [
    [roster, 'legal', console.warn],
    [outsidePokemon, 'Not legal', console.log],
  ] as const) {
    const unmapped = list.filter((s) => homeUnknown.has(s.id)).map((s) => s.id)
    if (unmapped.length)
      log(
        `No HOME render known for these ${whose} Pokémon; place them in scripts/homeRenders.ts: ${unmapped.join(', ')}`,
      )
    const missing = list.filter((s) => !homeUnknown.has(s.id) && !homeRenders.has(s.id)).map((s) => s.id)
    if (missing.length)
      log(`No HOME render for these ${whose} Pokémon, their pages showing their sprite: ${missing.join(', ')}`)
  }

  // `num <= 0` leaves out Showdown's placeholders ("No Ability") and its fan-made CAP entries (negative numbers).
  const categories: Category[] = [
    {
      // Available when a legal Pokémon can have it.
      key: 'abilities',
      // Showdown's split ones stay split, like "Embody Aspect (Teal)", one per Ogerpon mask, though the games show
      // one name: their names in other languages are in `overrides.ts`.
      entries: () =>
        dex.abilities
          .all()
          .filter((a) => a.num > 0)
          .map((a) => ({
            ...a,
            available:
              abilitiesHeld.has(a.id) &&
              (!a.isNonstandard || battleOnlyAbilities.has(a.id)) &&
              !rules.isBanned(`ability:${a.id}`),
          })),
      pokeapi: ['abilities', 'ability_names', 'ability_id'],
      text: 'Abilities',
      curated: ABILITY_DESCRIPTIONS,
      holders: (id, s) => s.holders(id),
      details: (id, s) => ({
        ...(s.fewHolders(id) && { holders: s.fewHolders(id) }),
        ...(signatureAbilityIds.has(id) && { signature: true }),
      }),
    },
    {
      // Available when a legal Pokémon learns it, and the game has it: the Champions mod drops some moves Pokémon
      // still learn in Scarlet and Violet (Tackle, Swift).
      key: 'moves',
      entries: () =>
        dex.moves
          .all()
          .filter((m) => m.num > 0)
          .map((m) => ({
            ...m,
            available: moveAvailable(m),
          })),
      pokeapi: ['moves', 'move_names', 'move_id'],
      text: 'Moves',
      curated: MOVE_DESCRIPTIONS,
      details: (id, s) => {
        const m = movesById.get(id)!
        // How a Z-Move or Max Move is had, as nobody learns it: a Z-Move by its Z-Crystal (a signature one's from a move,
        // by the Pokémon it's for), a G-Max Move by the Gigantamax Pokémon it's theirs.
        const crystal = m.isZ ? dex.items.get(m.isZ) : null
        const zUsers = (crystal?.itemUser ?? []).map(speciesId).filter((u) => s.has.has(u))
        const gmax =
          typeof m.isMax === 'string'
            ? dex.species
                .all()
                .filter((sp) => sp.canGigantamax === m.name)
                .map((sp) => dex.species.get(`${sp.name}-Gmax`))
                .filter((sp) => sp.exists && s.has.has(sp.id))
                .map((sp) => sp.id)
            : []
        return {
          type: toId(m.type),
          category: toId(m.category),
          // 0 for status moves, and for moves whose power varies (Low Kick, Gyro Ball, Max Moves): their text says how.
          power: powerOf(m),
          accuracy: m.accuracy,
          pp: championsPp(m),
          priority: m.priority,
          target: m.target,
          flags: MOVE_FLAGS.filter((f) =>
            f === 'protect'
              ? !m.flags.protect && m.category !== 'Status'
              : f === 'sheerforce'
                ? !!(m.secondaries || m.hasSheerForceBoost)
                : m.flags[f],
          ),
          // The most times it hits, when more than once (Bullet Seed 5, Dragon Darts 2).
          ...(maxHits(m) > 1 && { hits: maxHits(m) }),
          ...(s.fewLearners(id) && { learners: s.fewLearners(id) }),
          ...(signatures.has(id) && { signature: true }),
          ...(crystal && { zCrystal: crystal.id }),
          ...(crystal?.zMoveFrom && { zFrom: toId(crystal.zMoveFrom) }),
          ...(zUsers.length && { zUsers }),
          ...(m.isMax === true && { max: true }),
          ...(typeof m.isMax === 'string' && { gmax }),
        }
      },
    },
    {
      // Available when the game has it.
      key: 'items',
      entries: () =>
        dex.items
          .all()
          .filter((i) => i.num > 0)
          .map((i) => ({ ...i, available: itemAvailable(i) })),
      pokeapi: ['items', 'item_names', 'item_id'],
      text: 'Items',
      curated: ITEM_DESCRIPTIONS,
      details: (id, s) => {
        const it = dex.items.get(id)
        const megas = Object.entries(it.megaStone ?? {}).map(([from, to]) => [speciesId(from), speciesId(to)] as const)
        return {
          icon: s.itemCell.get(id),
          kind: itemKind(it),
          category: categoryOf(id),
          // The Megas it brings out that count, by the Pokémon holding it.
          ...(megas.length && { megas: Object.fromEntries(megas.filter(([, to]) => s.has.has(to))) }),
          // The Pokémon it only works for, besides Mega Stones (Ogerpon's masks).
          ...(it.itemUser && !megas.length && { users: it.itemUser.map(speciesId).filter((u) => s.has.has(u)) }),
          // A Z-Crystal's Z-Move.
          ...(zMoveOf.has(id) && { zMove: zMoveOf.get(id) }),
        }
      },
    },
    {
      // Available when the regulation allows it (the roster). Named by species, official in every locale, plus the
      // forme as Showdown labels it: "Garchomp (Mega-Z)", "Raichu (Alola)". Provisional: PokéAPI's official forme names
      // are patchy (no Spanish for most new Megas), so proper forme names wait for the Pokémon category.
      key: 'pokemon',
      entries: () =>
        dex.species
          .all()
          .filter((s) => s.exists && s.num > 0)
          .map((s) => ({ ...s, available: legal.has(s.id) })),
      pokeapi: ['pokemon_species', 'pokemon_species_names', 'pokemon_species_id'],
      details: (id, scope) => {
        const s = dex.species.get(id)
        const battleOnly = Array.isArray(s.battleOnly) ? s.battleOnly[0] : s.battleOnly
        const st = s.baseStats
        return {
          num: s.num,
          types: s.types.map(toId),
          stats: [st.hp, st.atk, st.def, st.spa, st.spd, st.spe],
          abilities: abilitiesOf(s),
          weight: s.weightkg,
          icon: scope.pokemonCell.get(id),
          ...(!ownSprites.has(id) && { noSprite: true }),
          ...(!homeRenders.has(id) && { noHome: true }),
          ...(s.forme && { base: toId(s.baseSpecies), forme: s.forme }),
          ...(s.isMega && { mega: true }),
          ...(battleOnly && { battleOnly: speciesId(battleOnly) }),
          ...(s.isCosmeticForme && { cosmetic: true }),
          ...(s.requiredItem && { item: toId(s.requiredItem) }),
          // The ones that count only: the legal Pokémon's pages know of no other.
          ...(s.prevo && scope.has.has(speciesId(s.prevo)) && { prevo: speciesId(s.prevo) }),
          ...(s.evos.some((e) => scope.has.has(speciesId(e))) && {
            evos: s.evos.map(speciesId).filter((e) => scope.has.has(e)),
          }),
        }
      },
      compose: (names, species) => {
        const named = new Map<string, string>()
        for (const s of species) {
          const species = names.get(toId(s.baseSpecies))
          if (species) named.set(s.id, s.forme ? `${species} (${s.forme})` : species)
        }
        return named
      },
    },
  ]

  const availableIds: Record<string, string[]> = {}
  // The generations whose games have each entry the dex shows, legal or Not legal, for its tabs per generation: those
  // whose dex (Showdown's `gen1` … `gen9`) has it as standard, and Sword and Shield's G-Max moves, which Gen 8's tags
  // apart (`Gmax`). A bit per generation, Gen 1's the lowest; none for an entry no generation's games have (the
  // Megas new to Champions, Let's Go's partners).
  const GENERATION_COUNT = 9
  const genDexes = Array.from({ length: GENERATION_COUNT }, (_, i) => Dex.mod(`gen${i + 1}`))
  const genLists: Record<CategoryKey, (d: ModdedDex) => readonly (Entry & { exists?: boolean })[]> = {
    pokemon: (d) => d.species.all(),
    moves: (d) => d.moves.all(),
    abilities: (d) => d.abilities.all(),
    items: (d) => d.items.all(),
  }
  const genMasks = (key: CategoryKey) => {
    const masks = new Map<string, number>()
    genDexes.forEach((d, i) => {
      for (const e of genLists[key](d)) {
        const standard = !e.isNonstandard || (i === 7 && e.isNonstandard === 'Gmax')
        if (e.num > 0 && e.exists !== false && standard) masks.set(e.id, (masks.get(e.id) ?? 0) | (1 << i))
      }
    })
    return masks
  }
  const generations: Record<string, Record<string, number>> = {}
  /** The Not legal Pokémon's English names, for their families (`outside/families.json`). */
  let outsidePokemonNames = new Map<string, string>()
  const outsideIds: Record<string, string[]> = {}
  /** Each category's names, by locale, for the changelog to keep those it mentions. */
  const namesOf: Record<string, Record<string, Map<string, string>>> = {}
  // What the regulation before had (`regulations/<reg>.json`, each regulation's available entries, written while it's
  // the current one and kept after), for what's new to this one and what it no longer has (`news.json`).
  const news: News = {
    regulation: reg,
    previous: lastReg?.regulation ?? null,
    new: {},
    gone: {},
    names: {},
    icons: goneIcons,
  }
  for (const c of categories) {
    const entries = c.entries().sort((a, b) => a.id.localeCompare(b.id))
    const available = entries.filter((e) => e.available)

    // Each locale's names: English is Showdown's; the others come from PokéAPI, then the overrides.
    const english = new Map(entries.map((e) => [e.id, e.name]))
    const names: Record<string, Map<string, string>> = { en: c.compose ? c.compose(english, roster) : english }
    namesOf[c.key] = names
    for (const [locale, language] of languages) {
      names[locale] = await pokeapiNames(sources.pokeapi, language.pokeapi, ...c.pokeapi)
      if (c.compose) names[locale] = c.compose(names[locale], roster)
      const overrides: Record<string, string> = NAMES[locale]?.[c.key] ?? {}
      const redundant = Object.keys(overrides).filter((id) => overrides[id] === names[locale].get(id))
      if (redundant.length)
        console.warn(`The sources agree with the ${locale} ${c.key} overrides for ${redundant.join(', ')}`)
      for (const [id, name] of Object.entries(overrides)) names[locale].set(id, name)
    }

    // Every entry the regulation has needs a name in every locale: when PokéAPI has none yet, the override does.
    const missing = languages.flatMap(([locale]) =>
      available.filter((e) => !names[locale].has(e.id)).map((e) => `NAMES.${locale}.${c.key}.${e.id} (${e.name})`),
    )
    if (missing.length) throw new Error(`Names missing; add them to scripts/overrides.ts:\n  ${missing.join('\n  ')}`)

    // `<key>.json`: every entry by Showdown ID and whether the regulation has it, plus, for the entries it has,
    // Showdown's descriptions: a short one and a long one (the short one again when there's nothing more to say).
    // They're the source our own, curated descriptions are written from. Names only for the entries the regulation
    // has, the only ones the app shows.
    const text = c.text && dex.loadTextData()[c.text]
    if (text) {
      const missing = available.filter((e) => !text[e.id]?.shortDesc)
      if (missing.length) throw new Error(`Showdown has no description for ${missing.map((e) => e.name).join(', ')}`)
    }
    const data = (e: Entry & { available: boolean }) =>
      text && e.available
        ? { available: true, short: text[e.id]!.shortDesc, long: text[e.id]!.desc }
        : { available: e.available }
    await writeJson(`${c.key}.json`, Object.fromEntries(entries.map((e) => [e.id, data(e)])))
    if (text && c.curated) {
      const en = c.curated
      reportDrift(c.key, 'en', available, en, "Showdown's text", (e) =>
        hashText(text[e.id]!.shortDesc, text[e.id]!.desc),
      )
      // Every other locale's, translated from ours, when it has a file of them.
      for (const locale of Object.keys(LOCALES) as Locale[]) {
        const file = join(ROOT, `src/i18n/${locale}/${c.key}.ts`)
        if (locale === 'en' || !existsSync(file)) continue
        const { descriptions } = (await import(pathToFileURL(file).href)) as { descriptions: Record<string, Curated> }
        reportDrift(c.key, locale, available, descriptions, 'Our English', (e) =>
          en[e.id] ? hashText(en[e.id]!.short, en[e.id]!.long ?? '') : undefined,
        )
      }
    }
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      await writeJson(
        `${c.key}.names.${locale}.json`,
        Object.fromEntries(available.map((e) => [e.id, names[locale].get(e.id)!])),
      )
    }
    if (c.holders) {
      await writeJson(
        `${c.key}.holders.json`,
        Object.fromEntries(available.map((e) => [e.id, c.holders!(e.id, legalScope)])),
      )
    }
    if (c.details) {
      await writeJson(
        `${c.key}.data.json`,
        Object.fromEntries(available.map((e) => [e.id, c.details!(e.id, legalScope)])),
      )
    }
    availableIds[c.key] = available.map((e) => e.id)
    // The same files for the dex's Not legal entries, in `outside/`: their data across the legal and Not legal
    // Pokémon, Showdown's English names, and its text as it is, which isn't curated.
    const outside = entries.filter((e) => notLegal(c.key, e))
    outsideIds[c.key] = outside.map((e) => e.id)
    const outsideNames = c.compose ? c.compose(english, outsidePokemon) : english
    if (c.key === 'pokemon') outsidePokemonNames = outsideNames
    await writeJson(
      `outside/${c.key}.names.en.json`,
      Object.fromEntries(outside.map((e) => [e.id, outsideNames.get(e.id) ?? e.name])),
    )
    if (text)
      await writeJson(
        `outside/${c.key}.text.json`,
        Object.fromEntries(
          outside.flatMap((e) => {
            const t = text[e.id]
            return t?.shortDesc ? [[e.id, { short: t.shortDesc, long: t.desc }]] : []
          }),
        ),
      )
    if (c.holders)
      await writeJson(
        `outside/${c.key}.holders.json`,
        Object.fromEntries(outside.map((e) => [e.id, c.holders!(e.id, outsideScope)])),
      )
    if (c.details)
      await writeJson(
        `outside/${c.key}.data.json`,
        Object.fromEntries(outside.map((e) => [e.id, c.details!(e.id, outsideScope)])),
      )
    const masks = genMasks(c.key)
    generations[c.key] = Object.fromEntries(
      [...available, ...outside].flatMap((e) => (masks.get(e.id) ? [[e.id, masks.get(e.id)!]] : [])),
    )
    console.log(
      `${available.length} of ${entries.length} ${c.key} available, ${outsideIds[c.key]!.length} more in the dex as Not legal`,
    )
    const then = lastReg?.available[c.key]
    if (then && NEWS_CATEGORIES.includes(c.key)) {
      const had = new Set(then)
      const has = new Set(availableIds[c.key])
      news.new[c.key] = availableIds[c.key].filter((id) => !had.has(id))
      news.gone[c.key] = then.filter((id) => !has.has(id))
      // Names for what's gone, which the names files no longer have: the dex shows them as plain text.
      for (const locale of Object.keys(LOCALES) as Locale[]) {
        const named = names[locale] ?? names.en!
        ;(news.names[locale] ??= {})[c.key] = Object.fromEntries(
          news.gone[c.key].map((id) => [id, named.get(id) ?? names.en!.get(id) ?? id]),
        )
      }
    }
  }
  await writeArchive(reg, archives[reg]?.since ?? new Date().toISOString().slice(0, 10), {
    pokemon: availableIds.pokemon!,
    moves: availableIds.moves!,
    abilities: availableIds.abilities!,
    items: availableIds.items!,
  })
  // Conditions: the ones the regulation's moves, abilities and items cause, with those sources (by Showdown's
  // condition IDs: `sunnyday` for sun). A condition no source causes isn't in the game.
  const scan = new ConditionScan(toId)
  for (const id of availableIds.moves!) {
    scan.declared(id, movesById.get(id)!)
    scan.code('move', id, movesById.get(id)!)
  }
  const abilitiesById = new Map(dex.abilities.all().map((a) => [a.id, a]))
  for (const id of availableIds.abilities!) scan.code('ability', id, abilitiesById.get(id)!)
  for (const id of availableIds.items!) scan.code('item', id, dex.items.get(id))
  const conditions = scan.result()
  await writeJson('conditions.json', conditions)

  // The abilities and items the regulation has whose code changes Speed (`onModifySpe`), and those the speed tiers'
  // table of them (`src/lib/speed.ts`) lacks: their multiplier and condition are to fill in there by hand.
  const changesSpeed = (e: object) => typeof (e as { onModifySpe?: unknown }).onModifySpe === 'function'
  const speedGaps = [
    ...availableIds
      .abilities!.filter((id) => changesSpeed(abilitiesById.get(id)!) && !SPEED_ABILITIES[id])
      .map((id) => `ability ${id}`),
    ...availableIds
      .items!.filter((id) => changesSpeed(dex.items.get(id)) && !SPEED_ITEMS[id])
      .map((id) => `item ${id}`),
  ]
  if (speedGaps.length)
    console.warn(`What changes Speed in the regulation, missing from src/lib/speed.ts: ${speedGaps.join(', ')}`)

  // The same for what the damage calculator adds by hand to Smogon's calc (`src/lib/battleRules.ts`): what changes a
  // move's priority or target, and the damaging moves whose power or type hangs on the battle that the calc's own code
  // doesn't name (its Champions mechanics, where it works them out).
  /** The handlers that change a hit's damage: its power, type, the stats it reads, the damage itself, the
   * effectiveness and immunities (an ability's or item's `onTryHit`: Storm Drain), critical hits, weight, STAB. */
  const DAMAGE_KEYS =
    /^(basePowerCallback|damageCallback|on(Any|Ally|Source|Foe)?(BasePower|ModifyAtk|ModifySpA|ModifyDef|ModifySpD|ModifyDamage|ModifyType|Effectiveness|Immunity|CriticalHit|ModifyWeight|TryHit|ModifySTAB))$/
  const handlers = (e: object) =>
    Object.entries(e).flatMap(([k, v]) => (typeof v === 'function' ? [[k, String(v)] as const] : []))
  const has = (e: object, ...keys: string[]) => handlers(e).some(([k]) => keys.includes(k))
  const battleSources = [
    ...availableIds.moves!.map((id) => ['move', id, movesById.get(id)!] as const),
    ...availableIds.abilities!.map((id) => ['ability', id, abilitiesById.get(id)!] as const),
    ...availableIds.items!.map((id) => ['item', id, dex.items.get(id)] as const),
  ]
  const priorityKnown = new Set([...PRIORITY_HANDLED, ...PRIORITY_UNMODELLED])
  const priorityGaps = battleSources
    .filter(([, id, e]) => has(e, 'onModifyPriority', 'onFractionalPriority') && !priorityKnown.has(id))
    .map(([kind, id]) => `${kind} ${id}`)
  if (priorityGaps.length)
    console.warn(
      `What changes priority in the regulation, missing from src/lib/battleRules.ts: ${priorityGaps.join(', ')}`,
    )
  // And a move's accuracy, which the calculator says beside it (`accuracyOf`).
  const accuracyKnown = new Set([...ACCURACY_HANDLED, ...ACCURACY_UNMODELLED])
  const accuracyGaps = battleSources
    .filter(
      ([, id, e]) =>
        handlers(e).some(([k, code]) => /Accuracy$/.test(k) || /\bmove\.accuracy\s*=[^=]/.test(code)) &&
        !accuracyKnown.has(id),
    )
    .map(([kind, id]) => `${kind} ${id}`)
  if (accuracyGaps.length)
    console.warn(
      `What changes accuracy in the regulation, missing from src/lib/battleRules.ts: ${accuracyGaps.join(', ')}`,
    )
  // And what changes a battle past the damage, which the calculator's one on one plays out by its own code; charging moves
  // by what `moves.battle.json` has of them.
  const duelKnown = new Set([...DUEL_HANDLED, ...DUEL_LEFT_OUT, ...DUEL_UNAFFECTED])
  const duelGaps = battleSources
    .filter(([kind, id, e]) => {
      const m = kind === 'move' ? (e as Move) : null
      if (m && (m.category === 'Status' || m.flags.charge)) return false
      return changesBattle(e) && !duelKnown.has(id)
    })
    .map(([kind, id]) => `${kind} ${id}`)
  if (duelGaps.length)
    console.warn(
      `What changes a one on one in the regulation, missing from src/lib/battleRules.ts: ${duelGaps.join(', ')}`,
    )
  const targetGaps = battleSources
    .filter(
      ([, id, e]) =>
        handlers(e).some(([, code]) => /\bmove\.target\s*=[^=]/.test(code)) && !TARGET_HANDLED.includes(id),
    )
    .map(([kind, id]) => `${kind} ${id}`)
  if (targetGaps.length)
    console.warn(
      `What changes a move's target in the regulation, missing from src/lib/battleRules.ts: ${targetGaps.join(', ')}`,
    )
  // What the damage calc works out, checked against the regulation (the calc built from its pin, `damageCalc.ts`): it
  // stops on anything the regulation has whose code changes a hit's damage (`DAMAGE_KEYS`) and that the calc's code
  // doesn't name, where it works them out, nor `src/lib/battleRules.ts`, ours or checked by hand; and on a legal
  // Pokémon the calc has no species for (its weight, which some moves' power hangs on, is its data's). The calc names
  // them in its Champions mechanics and the code they share with its other generations. A new regulation, or Showdown
  // or the calc repinned, can't leave the calc silently ignoring one: it's for the calc's next commit (`--update-calc`)
  // or for us to work out and list there.
  const calcDist = join(ROOT, 'node_modules/@smogon/calc/dist')
  const calcCode = ['mechanics/champions.js', 'mechanics/util.js', 'items.js', 'move.js', 'pokemon.js', 'field.js']
    .map((f) => readFileSync(join(calcDist, f), 'utf8'))
    .join('\n')
  const calcNames = (name: string) =>
    calcCode.includes(`'${name.replace(/'/g, "\\'")}'`) || calcCode.includes(`"${name}"`)
  const calcKnown = new Set([...POWER_HANDLED, ...POWER_UNAFFECTED, ...DAMAGE_FIXED, ...DAMAGE_HANDLED])
  const damageGaps = battleSources
    .filter(([kind, id, e]) => {
      if (kind === 'move' && (e as { category: string }).category === 'Status') return false
      const keys = handlers(e)
        .map(([k]) => k)
        .filter((k) => DAMAGE_KEYS.test(k) && !(kind === 'move' && k === 'onTryHit'))
      return keys.length > 0 && !calcNames((e as { name: string }).name) && !calcKnown.has(id)
    })
    .map(([kind, id]) => `${kind} ${id}`)
  const { Generations } = (await import('@smogon/calc')) as typeof import('@smogon/calc')
  const calcGen = Generations.get(0)
  const speciesGaps = roster
    .filter(
      (sp) => ![sp.id, toId(sp.baseSpecies), SPECIES_AS[sp.id]].some((id) => id && calcGen.species.get(id as never)),
    )
    .map((sp) => sp.id)
  if (damageGaps.length || speciesGaps.length)
    throw new Error(
      [
        damageGaps.length &&
          `What changes damage in the regulation, worked out neither by the damage calc (${sources.calc.slice(0, 7)}) ` +
            `nor in src/lib/battleRules.ts: ${damageGaps.join(', ')}`,
        speciesGaps.length && `Legal Pokémon the damage calc has no species for: ${speciesGaps.join(', ')}`,
        'Repin the calc (--update-calc) if its latest commit has them, else work them out in src/lib/damage.ts or, ' +
          'checked to change no damage it shows, list them in src/lib/battleRules.ts.',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  // What the regulation's damaging moves do to the turns and to their user's stats: the calculator's one on one's.
  await writeJson('moves.battle.json', moveEffects([...availableMoves].map((id) => movesById.get(id)!)))

  availableIds.conditions = Object.keys(conditions)
  console.log(`${availableIds.conditions.length} conditions caused by what the regulation has`)

  // The IDs the regulation has, per category: all the app needs to know at run time to hide the rest (the files
  // above give it the types, and the category pages their data).
  await writeJson('available.json', availableIds)
  // The entries the dex shows as Not legal, per category, and the generations each entry it shows is in: for the dex
  // alone.
  await writeJson('outside/outside.json', outsideIds)
  await writeJson('outside/generations.json', generations)
  // Every evolutionary family across both sets, for a Pokémon's whole family on its dex page, legal or Not legal, with no
  // need to load the Not legal records: what each Pokémon in one evolves from, and for a Not legal one its name and
  // its icon's cell on the Not legal sheet.
  const shown = outsideScope.has
  const prevoOf = (s: Species) => (s.prevo && shown.has(speciesId(s.prevo)) ? speciesId(s.prevo) : undefined)
  const evolving = dex.species.all().filter((s) => shown.has(s.id) && prevoOf(s))
  const inFamily = new Set(evolving.flatMap((s) => [s.id, prevoOf(s)!]))
  await writeJson(
    'outside/families.json',
    Object.fromEntries(
      [...inFamily].sort().map((id) => {
        const s = dex.species.get(id)
        const prevo = prevoOf(s)
        const outside = !legal.has(id)
        return [
          id,
          {
            ...(prevo && { prevo }),
            ...(outside && { name: outsidePokemonNames.get(id) ?? s.name, icon: outsideScope.pokemonCell.get(id) }),
          },
        ]
      }),
    ),
  )

  await writeGenerations(dex, genDexes, generations, movesById)

  // The team rules, for the team builder: the format's (its size, its moves a set, Species Clause, how many of each item
  // Item Clause allows, none without it) and the regulation's we keep by hand (`teamRules.ts`).
  const megas = MEGAS[reg]
  if (megas === undefined) throw new Error(`No Mega limit for Regulation ${reg}: add it to scripts/teamRules.ts`)
  if (!STARTS[reg]) throw new Error(`No start date for Regulation ${reg}: add it to src/data/regulationDates.ts`)
  await writeJson('rules.json', {
    teamSize: rules.maxTeamSize,
    moves: rules.maxMoveCount,
    speciesClause: rules.has('speciesclause'),
    itemClause: rules.has('itemclause') ? Number(rules.valueRules.get('itemclause')) || 1 : null,
    megas,
  })

  // The natures, by Showdown ID: the stat each raises and lowers (none for the neutral ones), and their names, every
  // locale's (English Showdown's, the others PokéAPI's). Few enough for one small file.
  const natures = [...dex.natures.all()].sort((a, b) => a.id.localeCompare(b.id))
  const natureNames: Record<string, Record<string, string>> = Object.fromEntries(
    natures.map((n) => [n.id, { ...(n.plus && { plus: n.plus, minus: n.minus! }), en: n.name }]),
  )
  for (const [locale, language] of languages) {
    const names = await pokeapiNames(sources.pokeapi, language.pokeapi, 'natures', 'nature_names', 'nature_id')
    for (const n of natures) {
      const name = names.get(n.id)
      if (!name) throw new Error(`PokéAPI has no ${locale} name for the nature ${n.name}`)
      natureNames[n.id]![locale] = name
    }
  }
  await writeJson('natures.json', natureNames)
  // Each legal Pokémon's moves, for its page (and the other way round, for a move's).
  await writeJson('pokemon.learnsets.json', Object.fromEntries(byId(roster).map((s) => [s.id, learnset(s.id)])))
  // And for the dex's Not legal entries: each Not legal Pokémon's moves, legal and Not legal, for its page, and each
  // legal Pokémon's Not legal moves, for a Not legal move's page to list it (its own page shows only its legal ones).
  await writeJson(
    'outside/pokemon.learnsets.json',
    Object.fromEntries(
      [...byId(roster), ...byId(outsidePokemon)]
        .sort((a, b) => a.id.localeCompare(b.id))
        .flatMap((s) => {
          const moves = outsideScope.learnset(s.id).filter((m) => !legal.has(s.id) || outsideMoves.has(m))
          return legal.has(s.id) && !moves.length ? [] : [[s.id, moves]]
        }),
    ),
  )

  // The regulation's facts, from what's just been written, archived with it (`regulations/<reg>.facts.json`) for the
  // regulation after it to say what changed; and what changed since the one before, if its facts are archived.
  const facts = factsFrom((file) => JSON.parse(readFileSync(join(OUT, file), 'utf8')))
  await writeJson(`regulations/${reg}.facts.json`, facts as unknown as Record<string, unknown>)
  let changed: Changes | undefined
  if (lastReg?.facts) {
    const now = changesBetween(lastReg.facts, facts)
    changed = now
    const noted = CHANGE_NOTES[reg] ?? {}
    const unnoted = textChanged(now).filter((k) => !noted[k])
    if (unnoted.length)
      console.warn(
        `Showdown's text changed since Regulation ${lastReg.regulation}; say how in src/i18n/en/changes.ts: ${unnoted.join(', ')}`,
      )
    const stale = Object.keys(noted).filter((k) => !textChanged(now).includes(k))
    if (stale.length) console.warn(`src/i18n/en/changes.ts notes what didn't change: ${stale.join(', ')}`)
  }
  // `news.json`: what's new to the regulation and what's gone since the one before, the app's "New in M-D"; none when
  // there's no regulation before to tell (the first archived). And the regulation's entry in the changelog
  // (`changelog/<reg>.json`): the same, with what changed, and the names of all it mentions.
  if (lastReg) {
    const counts = NEWS_CATEGORIES.map(
      (k) => `${news.new[k]?.length ?? 0} new and ${news.gone[k]?.length ?? 0} gone ${k}`,
    )
    const changedCount = changed ? Object.values(changed).reduce((n, c) => n + Object.keys(c).length, 0) : 0
    console.log(`Since Regulation ${lastReg.regulation}: ${counts.join(', ')}, ${changedCount} changed`)
    await writeJson('news.json', news as unknown as Record<string, unknown>)
    const mentioned: Record<string, Set<string>> = Object.fromEntries(
      NEWS_CATEGORIES.map((k) => [k, new Set([...(news.new[k] ?? []), ...(news.gone[k] ?? [])])]),
    )
    if (changed) {
      for (const k of ['pokemon', 'moves', 'abilities', 'items'] as const)
        for (const id of Object.keys(changed[k])) mentioned[k]!.add(id)
      for (const c of Object.values(changed.items))
        for (const m of c.megas ?? []) for (const to of Object.values(m)) mentioned.pokemon!.add(to)
      for (const [move, c] of Object.entries(changed.learnsets)) {
        mentioned.moves!.add(move)
        for (const id of [...(c.gained ?? []), ...(c.lost ?? [])]) mentioned.pokemon!.add(id)
      }
    }
    const changelog: Changelog = {
      regulation: reg,
      previous: lastReg.regulation,
      date: STARTS[reg]!,
      new: news.new,
      gone: news.gone,
      ...(changed && anyChanges(changed) && { changed }),
      names: Object.fromEntries(
        Object.keys(LOCALES).map((locale) => [
          locale,
          Object.fromEntries(
            NEWS_CATEGORIES.map((k) => {
              const named = namesOf[k]?.[locale] ?? namesOf[k]?.en
              return [k, Object.fromEntries([...mentioned[k]!].sort().map((id) => [id, named?.get(id) ?? id]))]
            }),
          ),
        ]),
      ),
    }
    await writeJson(`changelog/${reg}.json`, changelog as unknown as Record<string, unknown>)
  } else rmSync(join(OUT, 'news.json'), { force: true })

  // The meta: Smogon's usage stats for every regulation in `sources.json` (the current one always), every month of
  // its format, a snapshot per month and rating cutoff (`meta/<id>.json`, listed in `meta/index.json`, by regulation
  // and month: `smogon-mc-2026-09-1760`), the current regulation's first, each regulation's latest month first. Which
  // of them the app shows is `VITE_META_SETS` in `.env`. A past regulation's stats aren't held to the dex, which may
  // no longer have what they name: that's left out. Each past regulation's legal Pokémon go in `meta/rosters.json`,
  // for the pages showing "every Pokémon" of it: its format's, when Showdown still has it, else those its stats name.
  // Once all are in, each snapshot is given the one before it in its series (`previous`) and each Pokémon its rank and
  // usage there (`prev`), for the trends (`withPrevious`), and each series of more than one its history, every
  // Pokémon's rank and usage in each (`meta/history/<key>.json`, `histories`), for its page.
  const updateSmogon = process.argv.includes('--update') || process.argv.includes('--update-smogon')
  /** Smogon's ID for a regulation's format: Showdown's name for it as an ID, or, when Showdown no longer has it, the
   * current one's with the regulation swapped ("gen9championsvgc2026regma"). */
  const smogonFormat = (r: string) => toId(formatOf(r)?.name ?? format.name.replace(/Reg \S+$/, `Reg ${r}`))
  const known = {
    pokemon: (name: string) => (legal.has(speciesId(name)) ? speciesId(name) : undefined),
    moves: new Set(availableIds.moves),
    items: new Set(availableIds.items),
    abilities: new Set(availableIds.abilities),
  }
  rmSync(join(OUT, 'meta'), { recursive: true, force: true })
  const index: Record<string, Snapshot> = {}
  const metaData: Record<string, Record<string, MetaEntry>> = {}
  const rosters: Record<string, string[]> = {}
  // Besides each month, each regulation's months added up (`smogon-mc-all-<cutoff>`, "All of M-C") and each family's
  // of more than one regulation with months (`smogon-m-all-<cutoff>`, "All of Regulation M": M-A's, M-B's and
  // M-C's), from the months' raw weights (`RawTotal`), so their shares are exact, not the months' shares averaged.
  // A family's Pokémon not legal in all its regulations say which they were (`legalIn`): its usage is over all of
  // their battles. A family's roster, for the speed tiers' "every Pokémon", is its regulations' together.
  const families = new Map<string, { total: RawTotal; regulations: { r: string; from: string; to: string }[] }>()
  const added: { r: string; total: RawTotal; from: string; to: string }[] = []
  for (const r of [reg, ...Object.keys(sources.smogon).filter((r) => r !== reg)]) {
    const smogon = new Smogon(join(CACHE, 'smogon'), (url) => getBinary(url, true), smogonFormat(r))
    if (!sources.smogon[r] || updateSmogon) {
      sources.smogon[r] = await smogon.months()
      console.log(`Pinned Smogon's stats of Regulation ${r}: ${sources.smogon[r].join(', ') || 'none yet'}`)
    }
    const named = new Set<string>()
    const months = [...sources.smogon[r]]
    const total = new RawTotal()
    let fam = families.get(family(r))
    if (!fam && months.length) families.set(family(r), (fam = { total: new RawTotal(), regulations: [] }))
    for (const month of [...months].reverse()) {
      const raw = await smogon.raw(month)
      total.add(raw)
      fam!.total.add(raw)
      for (const { snapshot, data } of smogon.build(month, raw, r, known, r === reg)) {
        metaData[snapshot.id] = data
        index[snapshot.id] = snapshot
        for (const id of Object.keys(data)) named.add(id)
      }
    }
    if (months.length) {
      const from = `${months[0]}-01`
      const to = monthEnd(months.at(-1)!)
      added.push({ r, total, from, to })
      fam!.regulations.push({ r, from, to })
    }
    if (r === reg) continue
    const past = formatOf(r)
    const ids = past ? legalSpecies(Dex.forFormat(past), Dex.formats.getRuleTable(past)).map((s) => s.id) : [...named]
    rosters[r] = ids.filter((id) => legal.has(id)).sort()
  }
  for (const { r, total, from, to } of added) {
    const what = `Smogon's stats of Regulation ${r}, every month`
    const id = `smogon-${slug(r)}-all`
    for (const { snapshot, data } of build(total.raw(), known, r === reg, {
      id,
      regulation: r,
      from,
      to,
      period: 'regulation',
      what,
    })) {
      metaData[snapshot.id] = data
      index[snapshot.id] = snapshot
    }
  }
  for (const [name, { total, regulations }] of families) {
    if (regulations.length < 2) continue
    const list = regulations.sort((a, b) => a.from.localeCompare(b.from) || a.r.localeCompare(b.r)).map((x) => x.r)
    const rosterOf = (r: string) => new Set(r === reg ? legal : rosters[r])
    const legalIn = new Map(list.map((r) => [r, rosterOf(r)]))
    const p = {
      id: `smogon-${slug(name)}-all`,
      regulation: name,
      regulations: list,
      from: regulations.map((x) => x.from).sort()[0]!,
      to: regulations
        .map((x) => x.to)
        .sort()
        .at(-1)!,
      period: 'family' as const,
      what: `Smogon's stats of Regulation ${name}, every regulation of it`,
    }
    for (const { snapshot, data } of build(total.raw(), known, false, p)) {
      for (const [id, m] of Object.entries(data)) {
        const where = list.filter((r) => legalIn.get(r)!.has(id))
        if (where.length < list.length) m.legalIn = where
      }
      metaData[snapshot.id] = data
      index[snapshot.id] = snapshot
    }
    rosters[name] = [...new Set(list.flatMap((r) => [...legalIn.get(r)!]))].sort()
  }
  withPrevious(index, metaData)
  for (const [key, history] of Object.entries(histories(index, metaData)))
    await writeJson(`meta/history/${key}.json`, history)
  for (const [id, data] of Object.entries(metaData)) await writeJson(`meta/${id}.json`, data)
  await writeJson('meta/index.json', index)
  await writeJson('meta/rosters.json', rosters)

  // Tournaments: every official event of each regulation on Limitless VGC (the current one and those Smogon's months
  // or earlier runs pinned), once it's over, as listed there (`tournaments/index.json`, by ID, its name as a slug:
  // `regional-nice-2026`; the oldest of two of one name and year keeps it, the other gets its month too), each one's
  // standings, its whole field by placing with the sets each player brought (`tournaments/<id>.json`), and its rounds'
  // matches (`tournaments/<id>.rounds.json`), and those still to come (`tournaments/upcoming.json`). An event generated before, in the same shape, is kept from its committed
  // files rather than requested again: about a thousand requests a Regional, made once. A past regulation's teams
  // aren't held to the dex: what it no longer has is left out.
  const updateTournaments = process.argv.includes('--update') || process.argv.includes('--update-tournaments')
  const limitless = new LimitlessVgc(
    join(CACHE, 'limitlessvgc'),
    (url) => getBinary(url, true, { 'User-Agent': USER_AGENT }),
    { update: updateTournaments, offline: process.argv.includes('--offline-tournaments') },
  )
  // Each Mega's own stone, of the items the regulation has.
  const stones = new Map<string, string>()
  for (const item of known.items)
    for (const to of Object.values(dex.items.get(item).megaStone ?? {})) stones.set(speciesId(to), item)
  const knownSets = {
    ...known,
    natures: new Set(Object.keys(natureNames)),
    // A Pokémon holding its own Mega Stone, counted as the Mega, as Smogon's stats count it: the stone's Megas, by the
    // species they're of (the lists give Floette Eternal as "floette").
    mega: (pokemon: string, item: string) => {
      const base = dex.species.get(pokemon).baseSpecies
      const to = Object.entries(dex.items.get(item).megaStone ?? {}).find(
        ([from]) => dex.species.get(from).baseSpecies === base,
      )?.[1]
      return to && legal.has(speciesId(to)) ? speciesId(to) : undefined
    },
    stone: (pokemon: string) => stones.get(pokemon),
  }
  // The events generated before, in this shape, by their number, with their files as they are.
  const before = new Map<number, { event: TournamentEvent; files: Record<string, string> }>()
  const tournamentsOut = join(OUT, 'tournaments')
  if (existsSync(join(tournamentsOut, 'index.json'))) {
    const index = JSON.parse(readFileSync(join(tournamentsOut, 'index.json'), 'utf8')) as Record<
      string,
      TournamentEvent
    >
    for (const e of Object.values(index)) {
      const names = [`${e.id}.json`, `${e.id}.rounds.json`]
      if (e.format !== TOURNAMENT_FORMAT || !names.every((f) => existsSync(join(tournamentsOut, f)))) continue
      before.set(e.n, {
        event: e,
        files: Object.fromEntries(names.map((f) => [f, readFileSync(join(tournamentsOut, f), 'utf8')])),
      })
    }
  }
  // The online events generated before, in this shape, by their Limitless ID, with their files as they are, and those
  // left out (`tournaments/online/skipped.json`), read again while they may yet pass.
  const onlineOut = join(tournamentsOut, 'online')
  const onlineBefore = new Map<string, { event: OnlineEvent; files: Record<string, string> }>()
  if (existsSync(join(onlineOut, 'index.json'))) {
    const index = JSON.parse(readFileSync(join(onlineOut, 'index.json'), 'utf8')) as Record<string, OnlineEvent>
    for (const e of Object.values(index)) {
      const names = [`${e.id}.json`, `${e.id}.rounds.json`]
      if (e.format !== ONLINE_FORMAT || !names.every((f) => existsSync(join(onlineOut, f)))) continue
      onlineBefore.set(e.key, {
        event: e,
        files: Object.fromEntries(names.map((f) => [f, readFileSync(join(onlineOut, f), 'utf8')])),
      })
    }
  }
  const skippedBefore = existsSync(join(onlineOut, 'skipped.json'))
    ? (JSON.parse(readFileSync(join(onlineOut, 'skipped.json'), 'utf8')) as Record<string, Skipped>)
    : {}
  // The events to come, as generated before: kept when offline with Limitless VGC's list of them not cached.
  const upcomingBefore = existsSync(join(tournamentsOut, 'upcoming.json'))
    ? Object.values(
        JSON.parse(readFileSync(join(tournamentsOut, 'upcoming.json'), 'utf8')) as Record<string, UpcomingEvent>,
      )
    : []
  rmSync(tournamentsOut, { recursive: true, force: true })
  const events: Record<string, TournamentEvent> = {}
  // Each event's Pokémon in a few numbers (`tournaments/usage.json`), for an event's Pokémon to be set against the
  // events before it without loading their whole standings: the teams of the whole field, Day 2 and the top cut (those
  // with a Pokémon known), and for each Pokémon how many of each had it, its best placing, and its teams' matches won and
  // lost over the whole event (as its Pokémon tab counts them: no byes, nor matches neither won).
  type Usage = Record<string, { teams: number[]; pokemon: Record<string, number[]> }>
  const usage: Usage = {}
  const addUsage = (
    into: Usage,
    id: string,
    standings: Record<string, Pick<Standing, 'day2' | 'topCut' | 'team'>>,
    rounds: Record<string, Round>,
  ) => {
    const teams = [0, 0, 0]
    const pokemon: Record<string, number[]> = {}
    for (const [placing, s] of Object.entries(standings)) {
      if (!s.team.length) continue
      const counts = [true, !!s.day2, !!s.topCut]
      counts.forEach((c, i) => c && teams[i]!++)
      for (const p of new Set(s.team.map(([mon]) => mon))) {
        const n = (pokemon[p] ??= [0, 0, 0, Number(placing), 0, 0])
        counts.forEach((c, i) => c && n[i]!++)
        n[3] = Math.min(n[3]!, Number(placing))
      }
    }
    for (const [placing, [won, lost]] of matchesOf(rounds))
      for (const p of new Set((standings[placing]?.team ?? []).map(([mon]) => mon))) {
        if (!pokemon[p]) continue
        pokemon[p][4]! += won
        pokemon[p][5]! += lost
      }
    into[id] = { teams, pokemon }
  }
  // Each regulation's builds (`tournaments/builds/<regulation>.json`, `mc`), every event's teams of it added up: for
  // each Pokémon its sets from team lists and its most common whole builds (item, ability, nature and moves together),
  // each with its share of those sets, for its meta page whatever data it shows, without loading every standings.
  type Builds = Map<string, Map<string, { sets: number; builds: Map<string, number> }>>
  const builds: Builds = new Map()
  const addBuilds = (into: Builds, r: string, standings: Record<string, Pick<Standing, 'team'>>) => {
    let byMon = into.get(r)
    if (!byMon) into.set(r, (byMon = new Map()))
    for (const s of Object.values(standings)) {
      for (const [mon, item, ability, nature, moves] of s.team) {
        if (!item && !ability && !nature && !moves.length) continue
        let c = byMon.get(mon)
        if (!c) byMon.set(mon, (c = { sets: 0, builds: new Map() }))
        c.sets++
        const key = JSON.stringify([item, ability, nature, [...moves].sort()])
        c.builds.set(key, (c.builds.get(key) ?? 0) + 1)
      }
    }
  }
  // Each regulation's sets in parts (`tournaments/sets/<regulation>.json`, `md`, the online events' under `online/`): its
  // events and teams (`$`), and for each Pokémon the teams with it, its sets from team lists and how many of them run each
  // item, ability, move and nature, and how many of its teams have each teammate (its `MATES` most common). For what's
  // new in play at a new regulation's online events while it has had no official one (the app's `newcomers.ts`), set
  // against the data shown entry by entry, which whole builds alone can't be, and for the meta page of a Pokémon with no
  // usage data yet (`loadTournamentData`), without loading every standings.
  type Parts = Map<
    string,
    {
      events: number
      teams: number
      mons: Map<string, { teams: number; sets: number; parts: Map<string, number>[]; mates: Map<string, number> }>
    }
  >
  const MATES = 20
  const parts: Parts = new Map()
  const addParts = (into: Parts, r: string, standings: Record<string, Pick<Standing, 'team'>>) => {
    let of = into.get(r)
    if (!of) into.set(r, (of = { events: 0, teams: 0, mons: new Map() }))
    of.events++
    const add = (m: Map<string, number>, id: string | null) => id && m.set(id, (m.get(id) ?? 0) + 1)
    for (const s of Object.values(standings)) {
      if (!s.team.length) continue
      of.teams++
      for (const [mon, item, ability, nature, moves] of s.team) {
        let c = of.mons.get(mon)
        if (!c)
          of.mons.set(
            mon,
            (c = { teams: 0, sets: 0, parts: [new Map(), new Map(), new Map(), new Map()], mates: new Map() }),
          )
        c.teams++
        for (const [other] of s.team) if (other !== mon) add(c.mates, other)
        if (!item && !ability && !nature && !moves.length) continue
        c.sets++
        add(c.parts[0]!, item)
        add(c.parts[1]!, ability)
        for (const x of new Set(moves)) add(c.parts[2]!, x)
        add(c.parts[3]!, nature)
      }
    }
  }
  // `[teams, sets, items, abilities, moves, natures, teammates]`, each part's entries by how many sets run them, the
  // Pokémon by their teams.
  const byCount = (m: Map<string, number>, top = Infinity) =>
    Object.fromEntries([...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top))
  const writeParts = async (dir: string, from: Parts) => {
    for (const [r, of] of from)
      await writeJson(`${dir}/${r.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`, {
        $: [of.teams, of.events],
        ...Object.fromEntries(
          [...of.mons]
            .sort((a, b) => b[1].teams - a[1].teams || a[0].localeCompare(b[0]))
            .map(([mon, c]) => [mon, [c.teams, c.sets, ...c.parts.map((m) => byCount(m)), byCount(c.mates, MATES)]]),
        ),
      })
  }
  // Every event's teams in short, to search them all at once (`tournaments/search/<regulation>.json`,
  // `tournamentSearch.ts`).
  // The new Pokémon's spreads in past games (`past.json`, `pastSpreads.ts`), kept as generated while the regulation's new
  // Pokémon and the months pinned are the same (`$`): past months never change, and are big.
  const pastFile = join(OUT, 'past.json')
  const pastMonths = Object.entries(sources.past).sort()
  const pastWanted = (news.new.pokemon ?? []).flatMap((id): PastWanted[] => {
    const s = Dex.species.get(id)
    if (s.isMega) return []
    const base = Dex.species.get(s.baseSpecies)
    const same = base.id !== s.id && JSON.stringify(base.baseStats) === JSON.stringify(s.baseStats)
    return [{ id, ...(same && { same: base.id }) }]
  })
  const pastKey = { months: pastMonths, pokemon: pastWanted.map((x) => x.id) }
  const pastBefore = existsSync(pastFile)
    ? (JSON.parse(readFileSync(pastFile, 'utf8')) as { $?: unknown }).$
    : undefined
  if (!pastWanted.length) rmSync(pastFile, { force: true })
  else if (JSON.stringify(pastBefore) !== JSON.stringify(pastKey)) {
    const past = await pastSpreads(
      pastMonths,
      pastWanted,
      (f) => new Smogon(join(CACHE, 'smogon'), (url) => getBinary(url, true), f),
      toId,
    )
    await writeJson('past.json', { $: pastKey, ...past })
    const without = pastWanted.filter((x) => !past[x.id]).map((x) => x.id)
    if (without.length) console.log(`New Pokémon with no spreads in past games: ${without.join(', ')}`)
  }

  const search = new SearchIndex()
  // Every event's standings, for its players across them (`tournaments/players/`, `tournamentPlayers.ts`).
  const playerEvents: Parameters<typeof playersOf>[0][number][] = []
  // Every team of each regulation's events, for the Teams page (`teamIndex.ts`), the oldest event first.
  const teamEvents: TeamEvent[] = []
  const regulations = new Set([reg, ...Object.keys(sources.smogon), ...Object.keys(sources.limitlessvgc)])
  for (const r of regulations) {
    if (!sources.limitlessvgc[r] || updateTournaments) {
      sources.limitlessvgc[r] = await limitless.events(
        r,
        [...regulations],
        new Map([...before].map(([n, { event }]) => [n, event.t])),
      )
      console.log(
        `Pinned Limitless VGC's events of Regulation ${r}: ${sources.limitlessvgc[r].join(', ') || 'none yet'}`,
      )
    }
    // Oldest first, so that an event's address stays the same when a later one shares its name.
    for (const n of sources.limitlessvgc[r]) {
      const kept = before.get(n)
      if (kept) {
        events[kept.event.id] = kept.event
        mkdirSync(tournamentsOut, { recursive: true })
        for (const [file, text] of Object.entries(kept.files)) writeFileSync(join(tournamentsOut, file), text)
        const standings = JSON.parse(kept.files[`${kept.event.id}.json`]!) as Record<string, Standing>
        const rounds = JSON.parse(kept.files[`${kept.event.id}.rounds.json`]!) as Record<string, Round>
        addUsage(usage, kept.event.id, standings, rounds)
        addBuilds(builds, r, standings)
        addParts(parts, r, standings)
        search.add(r, kept.event.id, standings)
        playerEvents.push({ n: kept.event.n, date: kept.event.date, standings })
        teamEvents.push({ id: kept.event.id, regulation: r, standings, matches: matchesOf(rounds) })
        continue
      }
      const found = await limitless.event(n, r, knownSets, r === reg)
      if (!found) continue
      const { event, standings, rounds } = found
      if (events[event.id]) event.id = `${event.id}-${event.date.slice(5, 7)}`
      if (events[event.id]) throw new Error(`Two tournaments would be ${event.id}: tell them apart in slugOf`)
      events[event.id] = event
      await writeJson(
        `tournaments/${event.id}.json`,
        Object.fromEntries(standings.map(({ placing, ...s }) => [placing, s])),
      )
      await writeJson(`tournaments/${event.id}.rounds.json`, rounds)
      addUsage(usage, event.id, Object.fromEntries(standings.map((s) => [s.placing, s])), rounds)
      addBuilds(builds, r, Object.fromEntries(standings.map((s) => [s.placing, s])))
      addParts(parts, r, Object.fromEntries(standings.map((s) => [s.placing, s])))
      search.add(r, event.id, Object.fromEntries(standings.map((s) => [s.placing, s])))
      playerEvents.push({
        n: event.n,
        date: event.date,
        standings: Object.fromEntries(standings.map(({ placing, ...s }) => [placing, s])),
      })
      teamEvents.push({
        id: event.id,
        regulation: r,
        standings: Object.fromEntries(standings.map(({ placing, ...s }) => [placing, s])),
        matches: matchesOf(rounds),
      })
    }
  }
  await writeJson('tournaments/index.json', events)
  await writeJson('tournaments/usage.json', usage)
  const players = playersOf(playerEvents)
  const regulationsOf = (index: Record<string, { n: number; regulation: string }>) =>
    new Map(Object.values(index).map((e) => [e.n, e.regulation]))
  for (const [key, part] of playersByRegulation(players, regulationsOf(events)))
    await writeJson(`tournaments/players/${key}.json`, part)
  await writeJson('tournaments/playerNames.json', playerNamesOf(players))
  await writeParts('tournaments/sets', parts)
  await writeTeamIndexes('tournaments/teams', teamEvents)
  for (const [key, file] of search.files()) await writeJson(`tournaments/search/${key}.json`, file)
  // Its most common builds, those listed (`listedBuilds`: on 1% of its sets, past the first 10 run by 2 teams): `[sets, [[item, ability, nature, moves, share], …]]`, the Pokémon by their sets.
  const buildRows = (byMon: Map<string, { sets: number; builds: Map<string, number> }>) =>
    [...byMon]
      .sort((a, b) => b[1].sets - a[1].sets || a[0].localeCompare(b[0]))
      .map(([mon, c]) => {
        const sorted = [...c.builds]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([key, n]) => ({ key, n }))
        const top = listedBuilds(sorted, c.sets).map(({ key, n }) => [
          ...(JSON.parse(key) as unknown[]),
          Math.round((n / c.sets) * 1e4) / 1e4,
        ])
        return [mon, [c.sets, top]]
      })
  for (const [r, byMon] of builds)
    await writeJson(
      `tournaments/builds/${r.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`,
      Object.fromEntries(buildRows(byMon)),
    )
  // The official events still to come (`tournaments/upcoming.json`, by their number), those generated already left
  // out (over, though the list may not have caught up).
  const generated = new Set(Object.values(events).map((e) => e.n))
  const upcoming = ((await limitless.upcoming()) ?? upcomingBefore).filter((e) => !generated.has(e.n))
  await writeJson('tournaments/upcoming.json', Object.fromEntries(upcoming.map((e) => [e.n, e])))
  if (limitless.requests) console.log(`Made ${limitless.requests} requests to Limitless VGC`)

  // Online tournaments (`limitlessOnline.ts`): every Pokémon Champions event on play.limitlesstcg.com, apart from the
  // official ones (`tournaments/online/`, the same files but `skipped.json`, and its players by their Limitless handle),
  // none of which the app adds to the official events'. Read anew only with `--update-online` (or `--update`), else
  // kept as generated, no request made. At most `--online-max` (300 by default; 0, no limit) read anew a run, the latest
  // first, the backfill going back over runs; none from before `--online-since`, nor once `--online-budget` minutes
  // have gone by.
  const maxArg = process.argv.find((a) => a.startsWith('--online-max='))
  // `--online-since=2026-11-07`: no event before it read anew (those kept stay), for a backfill of the latest alone.
  const onlineSince = process.argv.find((a) => a.startsWith('--online-since='))?.split('=')[1]
  if (onlineSince !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(onlineSince))
    throw new Error(`--online-since takes a date, YYYY-MM-DD: ${onlineSince}`)
  const updateOnline = process.argv.includes('--update') || process.argv.includes('--update-online')
  const budgetArg = process.argv.find((a) => a.startsWith('--online-budget='))?.split('=')[1]
  const budget = budgetArg === undefined ? undefined : Number(budgetArg)
  if (budget !== undefined && !(budget > 0)) throw new Error(`--online-budget takes minutes: ${budgetArg}`)
  const online = new LimitlessOnline(join(CACHE, 'limitless-online'), {
    update: updateOnline,
    offline: !updateOnline,
    userAgent: USER_AGENT,
    key: process.env.LIMITLESS_API_KEY || undefined,
  })
  const onlineRun = await online.run({
    starts: STARTS,
    overrides: ONLINE_OVERRIDES,
    before: onlineBefore,
    skippedBefore,
    taken: new Set(Object.keys(events)),
    known: knownSets,
    rosterOf: (r) => (r === reg ? legal : rosters[r] ? new Set(rosters[r]) : undefined),
    max: maxArg && Number.isFinite(Number(maxArg.split('=')[1])) ? Number(maxArg.split('=')[1]) : 300,
    since: onlineSince,
    budget: budget && budget * 60_000,
  })
  const onlineEvents: Record<string, OnlineEvent> = {}
  const onlineUsage: Usage = {}
  const onlineBuilds: Builds = new Map()
  const onlineParts: Parts = new Map()
  const onlineSearch = new SearchIndex()
  const onlinePlayers: { n: number; date: string; standings: Record<string, OnlineStanding> }[] = []
  const onlineTeamEvents: TeamEvent[] = []
  for (const got of onlineRun.events) {
    let event: OnlineEvent
    let standings: Record<string, OnlineStanding>
    let rounds: Record<string, Round>
    if ('kept' in got) {
      event = got.kept
      mkdirSync(onlineOut, { recursive: true })
      for (const [file, text] of Object.entries(got.files)) writeFileSync(join(onlineOut, file), text)
      standings = JSON.parse(got.files[`${event.id}.json`]!) as Record<string, OnlineStanding>
      rounds = JSON.parse(got.files[`${event.id}.rounds.json`]!) as Record<string, Round>
    } else {
      ;({ event, standings, rounds } = got)
      await writeJson(`tournaments/online/${event.id}.json`, standings)
      await writeJson(`tournaments/online/${event.id}.rounds.json`, rounds)
    }
    onlineEvents[event.id] = event
    addUsage(onlineUsage, event.id, standings, rounds)
    addBuilds(onlineBuilds, event.regulation, standings)
    onlineSearch.add(event.regulation, event.id, standings)
    addParts(onlineParts, event.regulation, standings)
    onlinePlayers.push({ n: event.n, date: event.date, standings })
    onlineTeamEvents.push({ id: event.id, regulation: event.regulation, standings, matches: matchesOf(rounds) })
  }
  // An event's files no longer in the index (a run stopped midway, an event since left out) go.
  if (existsSync(onlineOut)) {
    const own = new Set(Object.keys(onlineEvents).flatMap((id) => [`${id}.json`, `${id}.rounds.json`]))
    const fixed = new Set(['index.json', 'usage.json', 'playerNames.json', 'skipped.json'])
    for (const f of readdirSync(onlineOut))
      if (f.endsWith('.json') && !fixed.has(f) && !own.has(f)) rmSync(join(onlineOut, f))
  }
  await writeJson('tournaments/online/index.json', onlineEvents)
  await writeJson('tournaments/online/usage.json', onlineUsage)
  const handles = onlinePlayersOf(onlinePlayers)
  for (const [key, part] of playersByRegulation(handles, regulationsOf(onlineEvents)))
    await writeJson(`tournaments/online/players/${key}.json`, part)
  await writeJson('tournaments/online/playerNames.json', playerNamesOf(handles))
  await writeTeamIndexes('tournaments/online/teams', onlineTeamEvents)
  for (const [key, file] of onlineSearch.files()) await writeJson(`tournaments/online/search/${key}.json`, file)
  await writeJson(
    'tournaments/online/skipped.json',
    Object.fromEntries(Object.entries(onlineRun.skipped).sort((a, b) => a[0].localeCompare(b[0]))),
  )
  for (const [r, byMon] of onlineBuilds)
    await writeJson(
      `tournaments/online/builds/${r.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`,
      Object.fromEntries(buildRows(byMon)),
    )
  await writeParts('tournaments/online/sets', onlineParts)
  console.log(
    `${Object.keys(onlineEvents).length} online events, ${Object.keys(onlineRun.skipped).length} left out (no team lists, too few, or not their regulation's)` +
      (online.requests ? `; made ${online.requests} requests to Limitless` : ''),
  )

  // Sprites: the icon sheets cut down to the regulation's entries, in ID order, and each legal Pokémon's own sprite.
  const clientData = await get(`${CLIENT_RAW}/${sources.client}/play.pokemonshowdown.com/src/battle-dex-data.ts`)
  const iconIndex = iconIndexes(clientData)
  // As Showdown's client finds it (`getPokemonIconNum`): its own index for formes, else the National Dex number.
  const pokemonIcon = (s: Species) => iconIndex.get(s.id) ?? (s.num > 0 && s.num <= 1025 ? s.num : 0)
  mkdirSync(SPRITES_OUT, { recursive: true })
  const sheetMons = [...byId(roster), ...gonePokemon]
  const pokemonSheet = await trimSheet(sprites, POKEMON_ICONS, sheetMons.map(pokemonIcon))
  writeFileSync(join(SPRITES_OUT, 'pokemon.webp'), pokemonSheet)
  // And the sheet's Champions menu icons, laid out the same, for readers who pick the modern artwork.
  const menuNames = [...sheetMons, ...outsidePokemon].map((s) => [s.id, homeFile(s, toId(s.baseSpecies))] as const)
  const monIcons = await new RepoImages(CACHE, sources.home, menuIcons(), (url) => getBinary(url, true)).files(
    new Map(menuNames.flatMap(([id, file]) => (file ? [[id, file] as const] : []))),
  )
  const noMenuIcon = roster.filter((s) => !monIcons.has(s.id)).map((s) => s.id)
  if (noMenuIcon.length)
    console.warn(`No Champions menu icon for these legal Pokémon, their pixel icon instead: ${noMenuIcon.join(', ')}`)
  const monMenuSheet = await menuSheet(
    sheetMons.map((s) => monIcons.get(s.id)),
    pokemonSheet,
  )
  writeFileSync(join(SPRITES_OUT, 'pokemon-menu.webp'), monMenuSheet)
  console.log(`Wrote the Champions menu icons' sheet (${(monMenuSheet.length / 1e6).toFixed(1)} MB)`)
  const sheetItems = [...legalItems, ...goneItems]
  const itemSheet = await trimSheet(
    sprites,
    ITEM_ICONS,
    sheetItems.map((i) => i.spritenum),
  )
  writeFileSync(join(SPRITES_OUT, 'items.webp'), itemSheet)
  // And in smooth art for the modern artwork: the art added by hand first, then PokéAPI's.
  const itemIcons = async (items: readonly { id: string; name: string }[], scale = 1) => {
    const icons = new Map<string, Buffer>()
    for (const { id } of items) {
      const art = await addedItemArt(id, scale)
      if (art) icons.set(id, art)
    }
    for (const kind of itemArt(scale)) {
      const left = new Map(
        items.filter(({ id }) => !icons.has(id)).map(({ id, name }) => [id, itemFile(name)] as const),
      )
      const found = await new RepoImages(CACHE, sources.home, kind, (url) => getBinary(url, true)).files(left)
      for (const [id, art] of found) icons.set(id, art)
    }
    return icons
  }
  const smoothItems = await itemIcons(sheetItems)
  const itemMenuSheet = await menuSheet(
    sheetItems.map((i) => smoothItems.get(i.id)),
    itemSheet,
    ITEM_CELL,
  )
  writeFileSync(join(SPRITES_OUT, 'items-menu.webp'), itemMenuSheet)
  const noItemArt = sheetItems.filter(({ id }) => !smoothItems.has(id)).map(({ id }) => id)
  console.log(
    `Wrote the smooth items' sheet (${(itemMenuSheet.length / 1e6).toFixed(1)} MB)` +
      (noItemArt.length ? `; with no smooth art, their pixel icon instead: ${noItemArt.join(', ')}` : ''),
  )
  // Each legal one's modern icon on its own too, larger, for the few places that draw it so (the sheets' would blur): a
  // folder a sheet, by ID.
  const largeMons = await new RepoImages(CACHE, sources.home, menuIcons(2), (url) => getBinary(url, true)).files(
    new Map(menuNames.flatMap(([id, file]) => (file && legal.has(id) ? [[id, file] as const] : []))),
  )
  const largeItems = await itemIcons(legalItems, 2)
  rmSync(join(PUBLIC_SPRITES, 'large'), { recursive: true, force: true })
  for (const [folder, entries, icons, pixels, cell] of [
    ['pokemon', byId(roster), largeMons, pokemonSheet, MENU_CELL],
    ['items', legalItems, largeItems, itemSheet, ITEM_CELL],
  ] as const) {
    mkdirSync(join(PUBLIC_SPRITES, 'large', folder), { recursive: true })
    await Promise.all(
      entries.map(async ({ id }, i) =>
        writeFileSync(
          join(PUBLIC_SPRITES, 'large', folder, `${id}.webp`),
          await largeIcon(icons.get(id), pixels, i, cell),
        ),
      ),
    )
  }
  await writeJson('sprites.json', { pokemon: sheetLayout(POKEMON_ICONS), items: sheetLayout(ITEM_ICONS) })
  // The dex's Not legal entries' own sheets, the same layout, loaded by URL so they're never in the app's bundle.
  mkdirSync(PUBLIC_SPRITES, { recursive: true })
  const outsideMons = byId(outsidePokemon)
  const outsideSheet = await trimSheet(sprites, POKEMON_ICONS, outsideMons.map(pokemonIcon))
  writeFileSync(join(PUBLIC_SPRITES, 'outside-pokemon.webp'), outsideSheet)
  // Theirs for the modern artwork: the Champions menu icon of one it has, else its HOME render made small.
  const outsideIcons = await Promise.all(
    outsideMons.map((s) => {
      const render = homeRenders.get(s.id)
      return monIcons.get(s.id) ?? (render && renderAsMenuIcon(render))
    }),
  )
  const outsideMenuSheet = await menuSheet(outsideIcons, outsideSheet)
  writeFileSync(join(PUBLIC_SPRITES, 'outside-pokemon-menu.webp'), outsideMenuSheet)
  console.log(
    `Wrote the Not legal Pokémon's (${(outsideMenuSheet.length / 1e6).toFixed(1)} MB): ` +
      `${outsideMons.filter((s) => monIcons.has(s.id)).length} Champions icons, ` +
      `${outsideIcons.filter((icon) => !icon).length} pixel ones, the rest HOME renders`,
  )
  const outsideItemSheet = await trimSheet(
    sprites,
    ITEM_ICONS,
    outsideItems.map((i) => i.spritenum),
  )
  writeFileSync(join(PUBLIC_SPRITES, 'outside-items.webp'), outsideItemSheet)
  const outsideSmooth = await itemIcons(outsideItems)
  const outsideItemMenuSheet = await menuSheet(
    outsideItems.map((i) => outsideSmooth.get(i.id)),
    outsideItemSheet,
    ITEM_CELL,
  )
  writeFileSync(join(PUBLIC_SPRITES, 'outside-items-menu.webp'), outsideItemMenuSheet)
  console.log(
    `Wrote the Not legal items' smooth sheet (${(outsideItemMenuSheet.length / 1e6).toFixed(1)} MB): ` +
      `${outsideSmooth.size} smooth, the rest pixel icons`,
  )
  // Larger too, for their dex pages.
  const outsideLarge = await itemIcons(outsideItems, 2)
  mkdirSync(join(PUBLIC_SPRITES, 'large/outside-items'), { recursive: true })
  await Promise.all(
    outsideItems.map(async ({ id }, i) =>
      writeFileSync(
        join(PUBLIC_SPRITES, 'large/outside-items', `${id}.webp`),
        await largeIcon(outsideLarge.get(id), outsideItemSheet, i, ITEM_CELL),
      ),
    ),
  )
  // Each legal and Not legal Pokémon's own sprite, by its ID; the folder only ever holds the current regulation's.
  rmSync(join(PUBLIC_SPRITES, 'pokemon'), { recursive: true, force: true })
  mkdirSync(join(PUBLIC_SPRITES, 'pokemon'), { recursive: true })
  for (const [id, sprite] of ownSprites) writeFileSync(join(PUBLIC_SPRITES, 'pokemon', `${id}.png`), sprite)
  // And its HOME render, the same way.
  rmSync(join(PUBLIC_SPRITES, 'home'), { recursive: true, force: true })
  mkdirSync(join(PUBLIC_SPRITES, 'home'), { recursive: true })
  for (const [id, render] of homeRenders) writeFileSync(join(PUBLIC_SPRITES, 'home', `${id}.webp`), render)
  const homeSize = (list: readonly Species[]) =>
    `${list.filter((s) => homeRenders.has(s.id)).length} (${(list.reduce((sum, s) => sum + (homeRenders.get(s.id)?.length ?? 0), 0) / 1e6).toFixed(1)} MB)`
  console.log(`Wrote the HOME renders of ${homeSize(roster)} Pokémon, and ${homeSize(outsidePokemon)} Not legal`)
  console.log(
    `Wrote the sprites of ${roster.length} Pokémon and ${legalItems.length} items, and ${outsidePokemon.length} and ${outsideItems.length} Not legal`,
  )

  // Where all of the above came from.
  await writeJson('source.json', {
    note: "Generated by `npm run gen-data` (scripts/gen-data.ts): don't edit anything in this folder by hand.",
    regulation: reg,
    format: format.name,
    showdown: sources.showdown,
    pokeapi: sources.pokeapi,
    client: sources.client,
    sprites: sources.sprites,
    home: sources.home,
    smogon: sources.smogon,
    past: sources.past,
    limitlessvgc: sources.limitlessvgc,
  })
  // Formatted as Prettier formats it, so the file is only rewritten when a pin changes.
  const pinned = await prettier.format(JSON.stringify(sources), {
    ...(await prettier.resolveConfig(SOURCES_FILE)),
    filepath: SOURCES_FILE,
  })
  if (pinned !== saved) {
    writeFileSync(SOURCES_FILE, pinned)
    console.log('Updated scripts/sources.json')
  }
}

await main()
