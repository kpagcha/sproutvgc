// Checks that what the battle simulator's page says is what Showdown's simulator then does, by playing battles out:
// `npm run sim-check`. By hand, after rebuilding the simulator (`npm run battle-sim`), a new regulation, or a change to
// `src/lib/sim/`; no part of the build. It can't tell whether Showdown itself has the game right.
//
//   npm run sim-check                    every check, about a minute
//   npm run sim-check -- turn cases      those alone
//   npm run sim-check -- --seed=7        other battles (1 by default: the same ones each time)
//   npm run sim-check -- --times=5       five times as many battles
//
// Each check plays its battles in workers of its own. It ends with an error when anything doesn't match.

import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { Report, Rng, type Check, type Found } from './lib.ts'

/** What each check is about. Its file is `<name>.ts`. */
const CHECKS = {
  expected: "What a move is said to do, before the turn, against the turn's first move",
  turn: "Review turn: every move's order and what it does by then, against the turn played",
  numbers: 'Accuracy and priority on the moves, against those they are made at',
  states: 'Turns left, bad poison, and why a move or a switch is ruled out',
  replay: 'A battle played again comes out the same, and random rolls at their odds',
  sweep: 'Every legal move, ability and item: nothing left unsaid, no line without words',
  cases: 'Interactions one by one: Protect, Follow Me, Good as Gold, Intimidate…',
}
type Name = keyof typeof CHECKS
interface Job {
  name: Name
  part: number
  seed: number
  times: number
}

const load = async (name: Name) => ((await import(`./${name}.ts`)) as { check: Check }).check

if (isMainThread) await main()
else {
  const { name, part, seed, times } = workerData as Job
  const check = await load(name)
  const report = new Report()
  // Names aside, the same seed isn't the same battles in two checks or two parts.
  const rng = new Rng(seed * 1000 + Object.keys(CHECKS).indexOf(name) * 100 + part)
  await check.run({ rng, report, part, parts: check.parts, times })
  parentPort!.postMessage(report.found())
}

function play(job: Job): Promise<Found> {
  return new Promise((done) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job })
    let found: Found | null = null
    worker.on('message', (x: Found) => (found = x))
    // One that breaks is a problem too, never a pass.
    worker.on('error', (e) => {
      found = { counts: {}, problems: [['The check itself broke', { times: 1, example: String(e.stack ?? e) }]] }
    })
    worker.on('exit', () =>
      done(found ?? { counts: {}, problems: [['The check ended with no result', { times: 1, example: '' }]] }),
    )
  })
}

async function main() {
  const args = process.argv.slice(2)
  const option = (name: string) => {
    const given = args.find((a) => a.startsWith(`--${name}=`))
    const n = Number(given?.split('=')[1] ?? 1)
    if (!Number.isInteger(n) || n < 1) fail(`--${name} takes a whole number from 1`)
    return n
  }
  const names = args.filter((a) => !a.startsWith('--'))
  const unknown = args.find((a) => (a.startsWith('--') ? !/^--(seed|times)=/.test(a) : !(a in CHECKS)))
  if (unknown) fail(`Not a check or an option: ${unknown}. The checks: ${Object.keys(CHECKS).join(', ')}`)
  const seed = option('seed')
  const times = option('times')

  const chosen = (names.length ? names : Object.keys(CHECKS)) as Name[]
  const started = performance.now()
  const parts = new Map(await Promise.all(chosen.map(async (name) => [name, (await load(name)).parts] as const)))
  const jobs = chosen.flatMap((name) =>
    Array.from({ length: parts.get(name)! }, (_, part) => ({ name, part, seed, times })),
  )
  const reports = new Map(chosen.map((name) => [name, new Report()]))
  // Half the cores, for the computer to stay usable.
  const lanes = Math.max(1, Math.min(jobs.length, Math.floor(availableParallelism() / 2)))
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) reports.get(job.name)!.add(await play(job))
    }),
  )

  let wrong = 0
  for (const [name, report] of reports) {
    const { counts, problems } = report.found()
    wrong += problems.length
    console.log(`\n${problems.length ? '✗' : '✓'} ${name}: ${CHECKS[name]}`)
    console.log(
      `  ${Object.entries(counts)
        .map(([what, n]) => `${n.toLocaleString('en')} ${what}`)
        .join(', ')}`,
    )
    for (const [what, { times, example }] of problems) console.log(`  - ${what} (×${times})\n      ${example}`)
  }
  const took = `${Math.round((performance.now() - started) / 1000)} s, seed ${seed}`
  console.log(wrong ? `\n${wrong} kinds of problem (${took})` : `\nAll as said (${took})`)
  process.exitCode = wrong ? 1 : 0
}

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}
