// A past regulation's facts (`regulations/<reg>.facts.json`, for what changed in the regulation after it), for one
// archived before its archive kept them: read from its generated files at a commit of ours when it was the current
// one (`git show`), as `gen-data.ts` reads them after writing them.
//
//   node scripts/archiveFacts.ts M-C fbae4b4

import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'
import { factsFrom } from './regulationChanges.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [regulation, commit] = process.argv.slice(2)
if (!regulation || !commit) throw new Error('Usage: node scripts/archiveFacts.ts <regulation> <commit>')

const read = (file: string): unknown =>
  JSON.parse(
    execFileSync('git', ['show', `${commit}:src/data/generated/${file}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 1 << 30,
    }),
  )
const source = read('source.json') as { regulation: string }
if (source.regulation !== regulation)
  throw new Error(`${commit}'s data is Regulation ${source.regulation}'s, not ${regulation}'s`)

const facts = factsFrom(read) as unknown as Record<string, unknown>
const path = join(ROOT, `src/data/generated/regulations/${regulation}.facts.json`)
const lines = Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
const options = await prettier.resolveConfig(path)
writeFileSync(path, await prettier.format(`{\n${lines.join(',\n')}\n}`, { ...options, filepath: path }))
console.log(`Wrote regulations/${regulation}.facts.json from ${commit}`)
