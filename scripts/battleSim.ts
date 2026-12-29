// Pokémon Showdown's battle simulator, built for the browser from its GitHub repo at the commit pinned in
// `sources.json` (`showdown`) into `vendor/showdown-sim/index.js`, for the battle simulator's worker
// (`src/lib/sim/`). Showdown reads its data from disk; here the parts the regulation's battles need (its base data,
// the format's mod, the one format) are put in the bundle instead, and what they don't (the learnsets, texts, random
// teams) is left out.
//
// Each of its random rolls goes through `hook`, which the app sets, so an outcome can be named and chosen. Those that
// matter most (a move hitting, a crit, the damage, a secondary effect) are told apart by `PATCHES`, edits to its source
// as it's bundled: each must match exactly as often as it says, so a repin that moves one stops here rather than
// leaving a roll unnamed.
//
//   npm run battle-sim

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import { build, loadEnv, type Plugin } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = 'https://github.com/smogon/pokemon-showdown.git'
const OUT = join(ROOT, 'vendor/showdown-sim')

const commit = (JSON.parse(readFileSync(join(ROOT, 'scripts/sources.json'), 'utf8')) as { showdown: string }).showdown
const regulation = loadEnv('production', ROOT, 'VITE_').VITE_REGULATION!

/** The repo at the pin: the generator's checkout, or the same one made here. */
function checkout(): string {
  const dir = join(ROOT, 'node_modules/.cache/showdown', commit)
  if (existsSync(join(dir, 'sim/dex.ts'))) return dir
  console.log(`Fetching Pokémon Showdown ${commit.slice(0, 7)}…`)
  mkdirSync(dir, { recursive: true })
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir })
  git('init', '-q')
  git('remote', 'add', 'origin', REPO)
  git('sparse-checkout', 'set', '--no-cone', '/data/', '/sim/', '/lib/', '/config/', '/package.json')
  git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', commit)
  git('checkout', '-q', 'FETCH_HEAD')
  return dir
}

const DIR = checkout().replace(/\\/g, '/')

/** The regulation's VGC format, plain data: its functions are its ruleset's, which come with the data. */
async function format() {
  const jiti = createJiti(import.meta.url)
  const { Formats } = (await jiti.import(join(DIR, 'config/formats.ts'))) as {
    Formats: { name?: string; mod?: string }[]
  }
  const pattern = new RegExp(`^\\[Gen 9 Champions\\] VGC \\d+ Reg ${regulation}$`)
  const found = Formats.find((f) => f.name && pattern.test(f.name))
  if (!found) throw new Error(`Showdown ${commit.slice(0, 7)} has no VGC format for Regulation ${regulation}`)
  if (Object.values(found).some((v) => typeof v === 'function'))
    throw new Error(`${found.name} has code of its own: bundle it`)
  return found
}

/** Edits to a file: what it has, how many times, and what goes in its place. */
type Patch = [find: string, times: number, replace: string]
const HIT_ROLL: Patch = [
  '!this.battle.randomChance(accuracy, 100)',
  1,
  "!this.battle.randomChance(accuracy, 100, { kind: 'hit', source: pokemon, target, move })",
]
const HITS_ROLLS: Patch[] = [
  ['3, 4, 4, 4, 5, 5, 5])', 1, "3, 4, 4, 4, 5, 5, 5], { kind: 'hits', source: pokemon, move })"],
  ['sample([2, 2, 2, 3, 3, 3, 4, 5])', 1, "sample([2, 2, 2, 3, 3, 3, 4, 5], { kind: 'hits', source: pokemon, move })"],
  [
    'random(targetHits[0], targetHits[1] + 1)',
    1,
    "random(targetHits[0], targetHits[1] + 1, { kind: 'hits', source: pokemon, move })",
  ],
]
const DAMAGE_ROLL: Patch = [
  'this.battle.randomizer(baseDamage)',
  1,
  "this.battle.randomizer(baseDamage, { kind: 'damage', source: pokemon, target, move })",
]
const targetRoll = (list: string, times = 1): Patch => [
  `this.sample(${list})`,
  times,
  `this.sample(${list}, { kind: 'target', source: pokemon, move })`,
]
const patches = (mod: string): Record<string, Patch[]> => ({
  'sim/battle.ts': [
    ['return this.prng.random(m, n);', 1, 'return hook.random(this, m, n, arguments[2]);'],
    [
      'return this.prng.randomChance(numerator, denominator);',
      1,
      'return hook.chance(this, numerator / denominator, arguments[2]);',
    ],
    ['return this.prng.sample(items);', 1, 'return hook.sample(this, items, arguments[1]);'],
    [
      'this.prng.shuffle(list, sorted, sorted + nextIndexes.length);',
      1,
      'hook.tie(this, list, sorted, sorted + nextIndexes.length);',
    ],
    ['(100 - this.random(16))', 1, '(100 - this.random(16, undefined, arguments[1]))'],
    targetRoll('adjacentAllies'),
    targetRoll('adjacentFoes'),
    [
      "import { Utils } from '../lib/utils';",
      1,
      "import { Utils } from '../lib/utils';\nimport { hook } from 'sim:hook';\nimport { handled } from 'sim:handled';",
    ],
    // Every event asks each Pokémon out for what it has for it, its allies' and its foes' too, and mostly nothing in the
    // game has any: not looked for then. A switch in's can be an ability's or an item's `onStart`.
    [
      "findPokemonEventHandlers(pokemon: Pokemon, callbackName: string, getKey?: 'duration') {\n\t\tconst handlers: EventListener[] = [];",
      1,
      "findPokemonEventHandlers(pokemon: Pokemon, callbackName: string, getKey?: 'duration') {\n\t\tconst handlers: EventListener[] = [];\n\t\tif (!getKey && callbackName !== 'onSwitchIn' && !handled(callbackName)) return handlers;",
    ],
  ],
  // What keeps one that isn't a Flying type off the ground, said as its ability is: Showdown says "immune" alone.
  'sim/pokemon.ts': [
    [
      "\t\t} else {\n\t\t\tthis.battle.add('-immune', this);",
      1,
      `\t\t} else if (type === 'Ground' && (negateImmunity || !this.hasType('Flying'))) {
\t\t\tconst by = this.volatiles['magnetrise'] ? 'move: Magnet Rise' :
\t\t\t\tthis.volatiles['telekinesis'] ? 'move: Telekinesis' : 'item: Air Balloon';
\t\t\tthis.battle.add('-immune', this, '[from] ' + by);
\t\t} else {
\t\t\tthis.battle.add('-immune', this);`,
    ],
  ],
  // A status move a substitute stops: Showdown says it fails, and no more.
  'data/moves.ts': [
    [
      "if (!damage && damage !== 0) {\n\t\t\t\t\tthis.add('-fail', source);",
      1,
      "if (!damage && damage !== 0) {\n\t\t\t\t\tthis.add('-fail', source, '[from] move: Substitute', `[of] ${target}`);",
    ],
  ],
  // A saved battle names its parts by their class, which the app's minifying renames.
  'sim/state.ts': [
    [
      'return `[${obj.constructor.name}${id',
      1,
      `const name = Object.entries({
\t\t\tBattle, Field, Side, Pokemon, Condition: Dex.Condition,
\t\t\tAbility: Dex.Ability, Item: Dex.Item, Move: Dex.Move, Species: Dex.Species,
\t\t}).find(([, type]) => type === (obj.constructor as unknown))![0];
\t\treturn \`[\${name}\${id`,
    ],
  ],
  'sim/battle-queue.ts': [
    [
      'this.battle.random(firstIndex, lastIndex + 1)',
      1,
      "this.battle.random(firstIndex, lastIndex + 1, { kind: 'silent' })",
    ],
  ],
  'sim/battle-actions.ts': [
    // The order abilities go in as Pokémon come in.
    [
      'this.battle.speedSort(allActive);',
      1,
      'hook.comingIn = switchersIn; this.battle.speedSort(allActive); hook.comingIn = null;',
    ],
    ["import { Dex, toID } from './dex';", 1, "import { Dex, toID } from './dex';\nimport { hook } from 'sim:hook';"],
    [HIT_ROLL[0], 2, HIT_ROLL[2]],
    ...HITS_ROLLS,
    DAMAGE_ROLL,
    [
      'this.battle.randomChance(1, critMult[critRatio])',
      1,
      "this.battle.randomChance(1, critMult[critRatio], { kind: 'crit', source, target, move })",
    ],
    [
      'const secondaryRoll = this.battle.random(100);\n\t\t\t\t\tif (typeof moveData.self.chance',
      1,
      "const secondaryRoll = this.battle.random(100, undefined, { kind: 'secondary', source, target: source, move, chance: moveData.self.chance, added: moveData.self });\n\t\t\t\t\tif (typeof moveData.self.chance",
    ],
    [
      'const secondaryRoll = this.battle.random(100);\n\t\t\t\t// User stat',
      1,
      "const secondaryRoll = this.battle.random(100, undefined, { kind: 'secondary', source, target, move, chance: secondary.chance, added: secondary });\n\t\t\t\t// User stat",
    ],
  ],
  [`data/mods/${mod}/scripts.ts`]: [
    HIT_ROLL,
    ...HITS_ROLLS,
    DAMAGE_ROLL,
    targetRoll('adjacentAllies'),
    targetRoll('adjacentFoes'),
    targetRoll('foes'),
  ],
})

/** The data files, by Showdown's `DATA_FILES`; those left out are empty. */
const DATA = [
  'scripts',
  'rulesets',
  'abilities',
  'conditions',
  'formats-data',
  'items',
  'moves',
  'natures',
  'pokedex',
  'typechart',
  'aliases',
]
const EMPTY: Record<string, string> = { learnsets: 'Learnsets', pokemongo: 'PokemonGoData' }

function showdown(vgc: { mod?: string }): Plugin {
  const mod = vgc.mod!
  const edits = patches(mod)
  const left = new Set(Object.keys(edits))
  const files = [
    ...DATA.map((f) => `data/${f}`),
    ...DATA.map((f) => `data/mods/${mod}/${f}`).filter((f) => existsSync(join(DIR, `${f}.ts`))),
  ]
  const virtual: Record<string, string> = {
    'sim:hook': `export const hook = {
      comingIn: null,
      random: (b, m, n) => b.prng.random(m, n),
      chance: (b, p) => b.prng.random() < p,
      sample: (b, items) => b.prng.sample(items),
      tie: (b, list, start, end) => b.prng.shuffle(list, start, end),
    }`,
    // What Showdown requires by path, from the bundle.
    'sim:files': `
      ${files.map((f, i) => `import * as f${i} from '${DIR}/${f}.ts'`).join('\n')}
      export const FILES = {
        ${files.map((f, i) => `'/${f}': f${i},`).join('\n')}
        ${Object.entries(EMPTY)
          .map(([f, name]) => `'/data/${f}': { ${name}: {} },`)
          .join('\n')}
        '/config/formats': { Formats: [${JSON.stringify({ section: 'Champions' })}, ${JSON.stringify(vgc)}] },
      }
      export const simRequire = (path) => {
        const file = FILES[path.replace('/sim/..', '')]
        if (!file) throw Object.assign(new Error('Not in the bundle: ' + path), { code: 'MODULE_NOT_FOUND' })
        return file
      }`,
    // Every handler there is in the data, wherever in it: read once, as the first is asked for.
    'sim:handled': `
      import { FILES } from 'sim:files'
      let names
      const read = (x, seen) => {
        if (!x || typeof x !== 'object' || seen.has(x)) return
        seen.add(x)
        for (const key of Object.keys(x)) {
          if (key.startsWith('on')) names.add(key)
          read(x[key], seen)
        }
      }
      export const handled = (name) => {
        if (!names) {
          names = new Set()
          read(Object.values(FILES).map((f) => ({ ...f })), new Set())
        }
        return names.has(name)
      }`,
    fs: `export const readdirSync = () => ['${mod}']`,
    path: `export const resolve = (...parts) => parts.join('/').replace('/sim/..', '').replace('/./', '/')`,
    'node:util': `export const isDeepStrictEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b)`,
    'ts-chacha20': `export class Chacha20 {}`,
    teams: `export const Teams = { unpack: () => null, pack: () => '', getGenerator: () => null }`,
  }
  return {
    name: 'showdown',
    enforce: 'pre',
    resolveId(id, from) {
      if (id === './teams' && from?.includes('/sim/')) return '\0teams'
      if (id in virtual) return `\0${id}`
    },
    load: (id) => (id.startsWith('\0') ? virtual[id.slice(1)] : undefined),
    transform(code, id) {
      const file = id.replace(/\\/g, '/').replace(`${DIR}/`, '')
      let out = code.replace(/\r\n/g, '\n')
      for (const [find, times, replace] of edits[file] ?? []) {
        const parts = out.split(find)
        if (parts.length - 1 !== times)
          throw new Error(`${file} has "${find}" ${parts.length - 1} times, not ${times}: Showdown changed it`)
        out = parts.join(replace)
      }
      left.delete(file)
      if (file.startsWith('sim/dex') && /\brequire\(/.test(out))
        out =
          `import { simRequire } from 'sim:files';\n` +
          out.replace(/\brequire\(/g, 'simRequire(').replaceAll('__dirname', "'/sim'")
      return { code: out, map: null }
    },
    buildEnd(error) {
      if (!error && left.size) throw new Error(`Never bundled, so not patched: ${[...left].join(', ')}`)
    },
  }
}

const vgc = await format()
const entry = join(DIR, 'browser-entry.js')
writeFileSync(
  entry,
  `export { Battle } from './sim/battle.ts'
export { State } from './sim/state.ts'
export { Dex } from './sim/dex.ts'
export { hook } from 'sim:hook'
export const FORMAT = ${JSON.stringify(vgc.name)}
`,
)
console.log(`${vgc.name} (mod: ${vgc.mod}), Showdown ${commit.slice(0, 7)}`)
await build({
  root: DIR,
  configFile: false,
  logLevel: 'warn',
  plugins: [showdown(vgc)],
  build: {
    outDir: OUT,
    emptyOutDir: false,
    minify: false,
    target: 'es2022',
    lib: { entry, formats: ['es'], fileName: () => 'index.js' },
  },
})
const license = 'LICENSE'
if (!existsSync(join(OUT, license)))
  writeFileSync(join(OUT, license), execFileSync('git', ['show', `${commit}:LICENSE`], { cwd: DIR }))
