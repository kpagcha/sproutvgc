/**
 * What a regeneration changed in the generated data, entry by entry, as Markdown: each entry added, removed or changed,
 * and for a changed one each field before and after (a long text's changed words in bold, a long list of names its
 * items added and removed). For the upstream check's pull request (`.github/workflows/upstream-check.yml`), so what
 * Showdown's change does to the dex reads without opening the diff.
 *
 * `node scripts/dataChanges.ts [base]` compares the working tree's `src/data/generated/` with `base` (a git ref, `HEAD`
 * unless given) and prints the Markdown. Derived files (the regulation's facts, its changelog, the pin) and what doesn't
 * come from Showdown (the meta, the tournaments) are only named, if they changed.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIR = 'src/data/generated'
/** Past this many characters the list stops, the rest counted: a pull request's body holds 65536. */
const MAX_CHARS = 40000
/** A string longer than this is a text, its changed words shown in context rather than whole. */
const LONG = 60
/** Words of context either side of a text's change. */
const CONTEXT = 6

/** Files only named when they change: derived from the others, or not from Showdown. */
const NAMED_ONLY = [/\.facts\.json$/, /^changelog\//, /^meta\//, /^tournaments\//, /^source\.json$/, /^news\.json$/]

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const base = process.argv[2] ?? 'HEAD'
const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })

const files = [
  ...git('diff', '--name-only', base, '--', DIR).split('\n'),
  ...git('ls-files', '--others', '--exclude-standard', '--', DIR).split('\n'),
]
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(DIR.length + 1))
  .sort()

function before(file: string): Json | undefined {
  try {
    return JSON.parse(git('show', `${base}:${DIR}/${file}`)) as Json
  } catch {
    return undefined
  }
}

function after(file: string): Json | undefined {
  const path = join(ROOT, DIR, file)
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Json) : undefined
}

const isObject = (v: Json | undefined): v is { [key: string]: Json } =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const same = (a: Json | undefined, b: Json | undefined) => JSON.stringify(a) === JSON.stringify(b)

/** An entry's English name, from its category's names file, if it has one. */
const names = new Map<string, Record<string, string>>()
function nameOf(file: string, id: string): string {
  const category = file.split('.')[0]!
  if (!names.has(category)) {
    const path = join(ROOT, DIR, `${category}.names.en.json`)
    names.set(category, existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>) : {})
  }
  const name = names.get(category)![id]
  return name ? `${name} (\`${id}\`)` : `\`${id}\``
}

const code = (v: Json | undefined) => (v === undefined ? '_none_' : `\`${JSON.stringify(v)}\``)
const escape = (s: string) => s.replace(/([*_`~\\[\]<>|])/g, '\\$1')

/** A long text's change: the words that differ in bold, a few either side for context. */
function textChange(a: string, b: string): string[] {
  const x = a.split(' ')
  const y = b.split(' ')
  let start = 0
  while (start < x.length && start < y.length && x[start] === y[start]) start++
  let end = 0
  while (end < x.length - start && end < y.length - start && x[x.length - 1 - end] === y[y.length - 1 - end]) end++
  const show = (words: string[]) => {
    const from = Math.max(0, start - CONTEXT)
    const to = words.length - end
    const head = (from > 0 ? '…' : '') + escape(words.slice(from, start).join(' '))
    const mid = words.slice(start, to).join(' ')
    const tail = escape(words.slice(to, to + CONTEXT).join(' ')) + (to + CONTEXT < words.length ? '…' : '')
    return [head, mid ? `**${escape(mid)}**` : '_(nothing)_', tail].filter(Boolean).join(' ')
  }
  return [`  - − ${show(x)}`, `  - \\+ ${show(y)}`]
}

/** Each field that differs between two versions of an entry, by its path. */
function fieldChanges(a: Json | undefined, b: Json | undefined, path: string): string[] {
  if (same(a, b)) return []
  const field = path ? `\`${path}\`` : 'value'
  if (typeof a === 'string' && typeof b === 'string' && (a.length > LONG || b.length > LONG))
    return [`- ${field}:`, ...textChange(a, b)]
  if (
    Array.isArray(a) &&
    Array.isArray(b) &&
    [...a, ...b].every((v) => typeof v === 'string') &&
    a.length + b.length > 6
  ) {
    const added = b.filter((v) => !a.some((w) => same(v, w)))
    const removed = a.filter((v) => !b.some((w) => same(v, w)))
    if (!added.length && !removed.length) return [`- ${field}: reordered`]
    return [
      `- ${field}:${added.length ? ` added ${added.map(code).join(', ')}` : ''}${added.length && removed.length ? ';' : ''}${removed.length ? ` removed ${removed.map(code).join(', ')}` : ''}`,
    ]
  }
  if (isObject(a) && isObject(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    return keys.flatMap((k) => fieldChanges(a[k], b[k], path ? `${path}.${k}` : k))
  }
  return [`- ${field}: ${code(a)} → ${code(b)}`]
}

const sections: string[] = []
const namedOnly: string[] = []
for (const file of files) {
  if (NAMED_ONLY.some((re) => re.test(file))) {
    namedOnly.push(`\`${file}\``)
    continue
  }
  const a = before(file)
  const b = after(file)
  const lines: string[] = []
  if (a === undefined) lines.push('New file.')
  else if (b === undefined) lines.push('Removed.')
  else if (isObject(a) && isObject(b)) {
    for (const id of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
      if (same(a[id], b[id])) continue
      if (!(id in a)) lines.push(`- **${nameOf(file, id)}** added: ${code(b[id])}`.slice(0, 400))
      else if (!(id in b)) lines.push(`- **${nameOf(file, id)}** removed`)
      else {
        const changes = fieldChanges(a[id], b[id], '')
        if (changes.length === 1 && changes[0]!.startsWith('- value'))
          lines.push(`- **${nameOf(file, id)}**${changes[0]!.slice(7)}`)
        else lines.push(`- **${nameOf(file, id)}**`, ...changes.map((l) => `  ${l}`))
      }
    }
  } else lines.push(...fieldChanges(a, b, ''))
  if (lines.length) sections.push(`#### \`${file}\`\n\n${lines.join('\n')}`)
}

let out = sections.length ? '' : 'Nothing in the data the dex shows changed.\n'
let shown = 0
for (const s of sections) {
  if (out.length + s.length > MAX_CHARS) break
  out += `${s}\n\n`
  shown++
}
if (shown < sections.length)
  out += `_…and ${sections.length - shown} more files, left out for length: see the pull request's diff._\n\n`
if (namedOnly.length) out += `Also changed, derived from the above or not from Showdown: ${namedOnly.join(', ')}.\n`
process.stdout.write(out)
