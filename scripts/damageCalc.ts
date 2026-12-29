// Smogon's damage calculator, `@smogon/calc`, built from its GitHub repo at the commit pinned in `sources.json`
// (`calc`) rather than taken from npm, whose releases lag the game by months: a regulation's new moves, items and
// abilities reach the repo's Champions mechanics long before a release (0.12.0 had no Choice Band, Assault Vest nor
// Dragon Energy in its Champions data). Its `calc/` folder is compiled as its own build does (`tsc`, CommonJS) and packed
// (less the data of the generations the app doesn't use, `trimData`) into `vendor/`, a tarball the app's `package.json`
// depends on, so the app imports it as it would the npm package.
// Run by `gen-data`; `--update` and `--update-calc` repin it.

import { execFileSync, type ExecFileSyncOptions } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export const CALC_REPO = 'https://github.com/smogon/damage-calc.git'

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

// npm run through Node itself, as `npm run` gives its own CLI's path: on Windows `npm` is `npm.cmd`, which isn't spawned
// without a shell.
const npm = (args: string[], options: ExecFileSyncOptions) =>
  process.env.npm_execpath
    ? execFileSync(process.execPath, [process.env.npm_execpath, ...args], options)
    : execFileSync('npm', args, options)

/** The calc's data by generation, 0 being Champions: each file's list of them, those kept, and what else of the file is used (`also`, exported; `own`, not). The app works in Champions', and
 * looks a move Champions' data lacks up in Gen 9's (`unknownMove`, `src/lib/damage.ts`). */
const KEPT: Record<string, { list: string; gens: number[]; also?: string[]; own?: string[] }> = {
  species: { list: 'SPECIES', gens: [0] },
  moves: { list: 'MOVES', gens: [0, 9] },
  items: { list: 'ITEMS', gens: [0], also: ['MEGA_STONES'], own: ['BERRIES'] },
  abilities: { list: 'ABILITIES', gens: [0] },
}
/** The data of the generations not kept taken out of the compiled calc, each file's written out as it ends up: the calc has them all,
 * each built from the one before as it loads, most of its size and of the time it took. Those taken out are empty. */
function trimData(dist: string) {
  const require = createRequire(import.meta.url)
  for (const [name, { list, gens, also = [], own = [] }] of Object.entries(KEPT)) {
    const file = join(dist, `data/${name}.js`)
    const code = readFileSync(file, 'utf8')
    const at = new RegExp(`^exports\\.${list} = \\[.*\\];$`, 'm').exec(code)
    if (!at) throw new Error(`The calc's ${name} no longer end in a list of every generation's: check its data`)
    const all = require(file) as Record<string, unknown>
    const kept = (all[list] as object[]).map((x, gen) => (gens.includes(gen) ? x : Array.isArray(x) ? [] : {}))
    const json = (x: unknown) => `JSON.parse(${JSON.stringify(JSON.stringify(x))})`
    const exported = [`exports.${list} = ${json(kept)};`, ...also.map((x) => `exports.${x} = ${json(all[x])};`)]
    const util = 'const util_1 = require("../util");'
    if (!code.includes(util)) throw new Error(`The calc's ${name} no longer take "${util}": check its data`)
    const consts = own.map((x) => {
      const found = new RegExp(`^const ${x} = \\{$[\\s\\S]*?^\\};$`, 'm').exec(code)
      if (!found) throw new Error(`The calc's ${name} no longer have ${x}: check its data`)
      return found[0]
    })
    // Read as the app will, before and after: every entry kept the same.
    const Entries = Object.values(all).find((x) => typeof x === 'function') as new (gen: number) => Iterable<object>
    const read = (Of: typeof Entries) => JSON.stringify(gens.map((gen) => [...new Of(gen)]))
    const before = read(Entries)
    writeFileSync(file, ['"use strict";', util, ...consts, ...exported, code.slice(at.index + at[0].length)].join('\n'))
    delete require.cache[require.resolve(file)]
    const after = require(file) as Record<string, typeof Entries>
    if (read(after[Entries.name]!) !== before) throw new Error(`The calc's ${name}, trimmed, aren't the same`)
  }
}

/** The tarball's name, by the commit, in `vendor/`. */
export const calcTarball = (commit: string) => `smogon-calc-${commit.slice(0, 10)}.tgz`
/** What `package.json` depends on it as. */
export const calcSpec = (commit: string) => `file:vendor/${calcTarball(commit)}`

/**
 * The calc at `commit`, packed into `vendor/` and installed, if it isn't already: the tarball built (the repo's `calc/`
 * checked out into the cache, compiled, packed), the others there removed, `package.json` pointed at it and
 * `npm install` run. Returns whether anything changed.
 */
export function ensureCalc(root: string, cache: string, commit: string): boolean {
  const vendor = join(root, 'vendor')
  const tarball = join(vendor, calcTarball(commit))
  const pkgFile = join(root, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as { dependencies: Record<string, string> }
  const installed = join(root, 'node_modules/@smogon/calc/package.json')
  const upToDate =
    existsSync(tarball) &&
    pkg.dependencies['@smogon/calc'] === calcSpec(commit) &&
    existsSync(installed) &&
    (JSON.parse(readFileSync(installed, 'utf8')) as { description?: string }).description?.includes(commit)
  if (upToDate) return false

  if (!existsSync(tarball)) {
    const dir = join(cache, 'damage-calc', commit)
    if (!existsSync(join(dir, 'calc/src/index.ts'))) {
      console.log(`Fetching Smogon's damage calc ${commit.slice(0, 7)}…`)
      rmSync(dir, { recursive: true, force: true })
      mkdirSync(dir, { recursive: true })
      git(dir, 'init', '-q')
      git(dir, 'remote', 'add', 'origin', CALC_REPO)
      git(dir, 'sparse-checkout', 'set', '--no-cone', '/calc/src/', '/calc/package.json', '/LICENSE')
      git(dir, 'fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', commit)
      git(dir, 'checkout', '-q', 'FETCH_HEAD')
    }
    // The repo's own version, tagged with the commit.
    const own = (JSON.parse(readFileSync(join(dir, 'calc/package.json'), 'utf8')) as { version: string }).version
    const version = `${own}-git.${commit.slice(0, 10)}`
    const out = join(cache, 'damage-calc', `${commit}-package`)
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    // Its own build's settings (its `tsconfig.json` and the root one it extends), but for an ES3 target, which this
    // TypeScript no longer takes, and its tests, left out.
    const tsconfig = join(dir, 'calc/tsconfig.vendor.json')
    writeFileSync(
      tsconfig,
      JSON.stringify({
        compilerOptions: {
          rootDir: './src',
          outDir: join(out, 'dist'),
          module: 'commonjs',
          target: 'es2019',
          lib: ['es2019', 'dom'],
          declaration: true,
          strict: true,
          esModuleInterop: true,
          skipLibCheck: true,
          removeComments: true,
          typeRoots: [join(root, 'node_modules/@types')],
          types: ['node'],
        },
        include: ['src'],
        exclude: ['src/test'],
      }),
    )
    console.log('Compiling it…')
    execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', tsconfig], {
      stdio: 'inherit',
    })
    // Its entry saves `exports.calculate` before defining its own, for loading without a bundler; this TypeScript
    // hoists that export to the top, so what it saves is its own and it'd call itself forever. With a bundler it falls
    // back to the mechanics' own, as it means to.
    const index = join(out, 'dist/index.js')
    const code = readFileSync(index, 'utf8')
    const shim = 'const Acalculate = exports.calculate;'
    if (code.split(shim).length !== 2) throw new Error(`The calc's entry no longer has "${shim}": check its build`)
    writeFileSync(index, code.replace(shim, 'const Acalculate = undefined;'))
    trimData(join(out, 'dist'))
    writeFileSync(
      join(out, 'package.json'),
      JSON.stringify(
        {
          name: '@smogon/calc',
          version,
          description: `Smogon's damage calc, built from smogon/damage-calc at ${commit}`,
          license: 'MIT',
          main: 'dist/index.js',
          types: 'dist/index.d.ts',
          files: ['dist', 'LICENSE'],
        },
        null,
        2,
      ) + '\n',
    )
    writeFileSync(join(out, 'LICENSE'), readFileSync(join(dir, 'LICENSE')))
    mkdirSync(vendor, { recursive: true })
    for (const f of readdirSync(vendor)) if (/^smogon-calc-.*\.tgz$/.test(f)) rmSync(join(vendor, f))
    const packed = String(
      npm(['pack', '--silent', '--pack-destination', vendor], {
        cwd: out,
        encoding: 'utf8',
      }),
    )
      .trim()
      .split('\n')
      .pop()!
    renameSync(join(vendor, packed), tarball)
  }
  console.log(`Installing Smogon's damage calc ${commit.slice(0, 7)}…`)
  npm(['install', '--no-audit', '--no-fund', `@smogon/calc@${calcSpec(commit)}`], {
    cwd: root,
    stdio: 'inherit',
  })
  return true
}
