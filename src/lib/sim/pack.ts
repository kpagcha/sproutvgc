// A battle's steps as few characters, for its link: each choice a byte and each outcome set three, by places rather than
// names (a move by its place among its user's, a Pokémon by its place in the battle), then deflated and in base64. What
// fits no such shape (Struggle, a move called by another) is kept as its text. The page's `setup.ts` writes it in the URL.
//
// Links already out there have to go on opening: a change to what's written takes a new `VERSION`, the old one still read.

import type { Action, Actions, MonRef, RollKind, Script, SideId } from './types.ts'

type Steps = Script['steps']
/** Each side's Pokémon's moves, in their places. */
export type MovesOf = Record<SideId, readonly (readonly (string | null)[])[]>
export interface Packed {
  steps: Steps
  /** None when the link has none: its rolls aren't at random. */
  seed?: number
}

/** Before what's written so: a full stop, which base64 has none of, tells it from the first links, JSON with no version. */
const VERSION = '2.'

// ---------- Bytes ----------
class Writer {
  readonly bytes: number[] = []
  byte(n: number) {
    this.bytes.push(n)
  }
  /** A whole number of any size, seven bits a byte. */
  count(n: number) {
    let left = n
    while (left > 127) {
      this.byte((left % 128) + 128)
      left = Math.floor(left / 128)
    }
    this.byte(left)
  }
  text(s: string) {
    const bytes = new TextEncoder().encode(s)
    this.count(bytes.length)
    this.bytes.push(...bytes)
  }
}
class Reader {
  private at = 0
  private readonly bytes: Uint8Array
  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }
  get done() {
    return this.at >= this.bytes.length
  }
  byte(): number {
    if (this.done) throw new Error('Cut short')
    return this.bytes[this.at++]!
  }
  count(): number {
    let n = 0
    for (let by = 1; ; by *= 128) {
      const b = this.byte()
      n += (b % 128) * by
      if (b < 128) return n
    }
  }
  text(): string {
    const length = this.count()
    if (this.at + length > this.bytes.length) throw new Error('Cut short')
    this.at += length
    return new TextDecoder().decode(this.bytes.subarray(this.at - length, this.at))
  }
}

// ---------- Pokémon and moves ----------
/** A side's Pokémon have four places, p1's then p2's; past them, none. */
const NO_MON = 8
const monAt = (n: number) => `${n < 4 ? 'p1' : 'p2'}:${n % 4}` as MonRef
const placeOf = (ref: string) => (/^p[12]:[0-3]$/.test(ref) ? (ref[1] === '2' ? 4 : 0) + Number(ref[3]) : -1)
/** Which one a side has in each place on the field, going by the switches chosen: only a guess, one dragged out isn't
 * known of, but the same reading as writing. */
type Out = Record<SideId, number[]>

// ---------- A choice ----------
const PASS = 0
const SWITCH = 1
const MOVE = 16
const TEXT = 255
const TARGETS = [undefined, 1, 2, -1, -2]

function writeAction(w: Writer, a: Action, side: SideId, i: number, out: Out, moves: MovesOf) {
  if (a.do === 'pass') return w.byte(PASS)
  if (a.do === 'switch') {
    const to = Number(a.to.split(':')[1])
    out[side][i] = to
    return w.byte(SWITCH + to)
  }
  const place = moves[side][out[side][i]!]?.indexOf(a.move) ?? -1
  const target = TARGETS.indexOf(a.target)
  if (place >= 0 && place < 4 && target >= 0)
    return w.byte(MOVE + (place * TARGETS.length + target) * 2 + (a.mega ? 1 : 0))
  w.byte(TEXT)
  w.text([a.move, a.target ?? '', a.mega ? 'm' : ''].join(','))
}
function readAction(r: Reader, side: SideId, i: number, out: Out, moves: MovesOf): Action {
  const b = r.byte()
  if (b === PASS) return { do: 'pass' }
  if (b < MOVE) {
    out[side][i] = b - SWITCH
    return { do: 'switch', to: `${side}:${b - SWITCH}` }
  }
  if (b === TEXT) return moveAction(r.text())
  const n = (b - MOVE) >> 1
  const move = moves[side][out[side][i]!]?.[Math.floor(n / TARGETS.length)]
  // One the regulation no longer has: a choice that can't be made, where the battle then stops.
  const target = TARGETS[n % TARGETS.length]
  return { do: 'move', move: move ?? '', ...(target && { target }), ...((b - MOVE) % 2 && { mega: true }) }
}
/** `rockslide`, `flareblitz,1`, `earthquake,,m` Mega Evolving. */
function moveAction(s: string): Action {
  const [move = '', target, mega] = s.split(',')
  return { do: 'move', move, ...(target && { target: Number(target) }), ...(mega && { mega: true }) }
}

// ---------- An outcome ----------
/** In this order for good: links have their places. */
const KINDS: readonly RollKind[] = [
  ...(['hit', 'crit', 'damage', 'secondary', 'hits', 'target', 'effect', 'pick'] as const),
  ...(['tie', 'comesIn', 'gender'] as const),
]
/** Its key as its text, in place of a kind. */
const WHOLE = 15
/** Added to the kind: it has an effect, and it's not the first like it in the step. */
const EFFECT = 16
const AGAIN = 32
/** Its move: one of its user's four, none, or its text. */
const NO_MOVE = 4
const MOVE_TEXT = 5
const MOVE_WAYS = 6
/** Its value: yes, no, a number up to 15, a Pokémon, or its text. */
const NUMBERS = 2
const MONS = 18
const VALUE_TEXT = 26
const VALUES = 27

const TIED = /^(tie|comesIn)\|(p[12]:[0-3](?:=p[12]:[0-3])+)$/
const GENDER = /^gender\|(p[12]:[0-3])$/
const PLAIN = /^([a-z]+)\|(p[12]:[0-3])?\|([^|#]*)\|(p[12]:[0-3])?\|([^|#]*)(?:#([1-9]\d*))?$/i

function valueCode(value: string): number {
  if (value === 'yes') return 0
  if (value === 'no') return 1
  if (/^(\d|1[0-5])$/.test(value)) return NUMBERS + Number(value)
  const mon = placeOf(value)
  return mon >= 0 ? MONS + mon : VALUE_TEXT
}
function readValue(r: Reader, code: number): string {
  if (code < NUMBERS) return code ? 'no' : 'yes'
  if (code < MONS) return String(code - NUMBERS)
  return code < VALUE_TEXT ? monAt(code - MONS) : r.text()
}
const moveOf = (moves: MovesOf, mon: number) => (mon < NO_MON ? moves[mon < 4 ? 'p1' : 'p2'][mon % 4] : undefined)

function writeOutcome(w: Writer, key: string, value: string, moves: MovesOf) {
  const code = valueCode(value)
  const end = () => code === VALUE_TEXT && w.text(value)
  const [, tied, list] = TIED.exec(key) ?? []
  const mons = list?.split('=')
  // Those tied go in order: a bit each says which.
  if (mons && mons.every((x, i) => !i || mons[i - 1]! < x)) {
    w.byte(KINDS.indexOf(tied as RollKind))
    w.byte(mons.reduce((bits, x) => bits + 2 ** placeOf(x), 0))
    w.byte(code)
    return end()
  }
  const [, whose] = GENDER.exec(key) ?? []
  if (whose) {
    w.byte(KINDS.indexOf('gender'))
    w.byte(placeOf(whose))
    w.byte(code)
    return end()
  }
  const [, name, source, move, target, effect, nth] = PLAIN.exec(key) ?? []
  const kind = KINDS.indexOf(name as RollKind)
  if (kind < 0 || kind >= KINDS.indexOf('tie')) {
    w.byte(WHOLE)
    w.text(key)
    w.byte(code)
    return end()
  }
  const from = source ? placeOf(source) : NO_MON
  const place = move ? (moveOf(moves, from)?.indexOf(move) ?? -1) : NO_MOVE
  const way = place < 0 || place > NO_MOVE ? MOVE_TEXT : place
  w.byte(kind + (effect ? EFFECT : 0) + (nth ? AGAIN : 0))
  w.byte(from * (NO_MON + 1) + (target ? placeOf(target) : NO_MON))
  w.byte(way * VALUES + code)
  if (way === MOVE_TEXT) w.text(move!)
  if (effect) w.text(effect)
  if (nth) w.count(Number(nth))
  end()
}
function readOutcome(r: Reader, moves: MovesOf): [key: string, value: string] {
  const head = r.byte()
  if (head === WHOLE) return [r.text(), readValue(r, r.byte())]
  const kind = KINDS[head % EFFECT]
  if (!kind) throw new Error('No such outcome')
  const second = r.byte()
  const third = r.byte()
  if (kind === 'gender') return [`gender|${monAt(second)}`, readValue(r, third)]
  if (kind === 'tie' || kind === 'comesIn') {
    const mons = Array.from({ length: NO_MON }, (_, i) => i).filter((i) => second & (2 ** i))
    return [`${kind}|${mons.map(monAt).join('=')}`, readValue(r, third)]
  }
  const from = Math.floor(second / (NO_MON + 1))
  const to = second % (NO_MON + 1)
  const way = Math.floor(third / VALUES)
  if (way >= MOVE_WAYS) throw new Error('No such move')
  const move = way === MOVE_TEXT ? r.text() : way === NO_MOVE ? '' : (moveOf(moves, from)?.[way] ?? '')
  const effect = head & EFFECT ? r.text() : ''
  const nth = head & AGAIN ? `#${r.count()}` : ''
  const mon = (n: number) => (n < NO_MON ? monAt(n) : '')
  return [`${kind}|${mon(from)}|${move}|${mon(to)}|${effect}${nth}`, readValue(r, third % VALUES)]
}

// ---------- The steps ----------
/** A step's first byte: how many choices each side makes, its luck (none, 0, or one that follows), and whether outcomes are
 * set. */
const LUCK = 16
const SET = 64

/** The seed first, where any step's rolls are at random, then each step. */
export function writeSteps({ steps, seed }: { steps: Steps; seed: number }, moves: MovesOf): Uint8Array<ArrayBuffer> {
  const w = new Writer()
  const random = steps.some((s) => s.luck !== undefined)
  w.byte(random ? 1 : 0)
  if (random) w.count(seed)
  const out: Out = { p1: [0, 1], p2: [0, 1] }
  for (const { actions, chosen, luck } of steps) {
    const { p1 = [], p2 = [] } = actions ?? {}
    const set = Object.entries(chosen)
    w.byte(p1.length + p2.length * 4 + (luck === undefined ? 0 : luck ? 2 : 1) * LUCK + (set.length ? SET : 0))
    if (luck) w.count(luck)
    p1.forEach((a, i) => writeAction(w, a, 'p1', i, out, moves))
    p2.forEach((a, i) => writeAction(w, a, 'p2', i, out, moves))
    if (!set.length) continue
    w.count(set.length)
    for (const [key, value] of set) writeOutcome(w, key, value, moves)
  }
  return new Uint8Array(w.bytes)
}
export function readSteps(bytes: Uint8Array, moves: MovesOf): Packed {
  const r = new Reader(bytes)
  const seed = r.byte() ? r.count() : undefined
  const out: Out = { p1: [0, 1], p2: [0, 1] }
  const steps: Steps = []
  while (!r.done) {
    const head = r.byte()
    const way = Math.floor((head % SET) / LUCK)
    const luck = way === 2 ? r.count() : way ? 0 : undefined
    const side = (id: SideId, n: number) => Array.from({ length: n }, (_, i) => readAction(r, id, i, out, moves))
    const actions: Actions = { p1: side('p1', head % 4), p2: side('p2', Math.floor(head / 4) % 4) }
    const count = head & SET ? r.count() : 0
    const chosen: Record<string, string> = {}
    for (let i = 0; i < count; i++) {
      const [key, value] = readOutcome(r, moves)
      chosen[key] = value
    }
    // The first is the start, where nobody chooses.
    steps.push({ actions: steps.length ? actions : null, chosen, ...(luck !== undefined && { luck }) })
  }
  if (!steps.length) throw new Error('No battle')
  return { steps, seed }
}

// ---------- As text ----------
async function through(bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer())
}
async function toText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const small = await through(bytes, new CompressionStream('deflate-raw'))
  return btoa(Array.from(small, (b) => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
function fromText(text: string) {
  const small = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  return through(small, new DecompressionStream('deflate-raw'))
}

export async function packSteps(steps: Steps, seed: number, moves: MovesOf): Promise<string> {
  return VERSION + (await toText(writeSteps({ steps, seed }, moves)))
}
/** Throws when it can't be read. */
export async function unpackSteps(p: string, moves: MovesOf): Promise<Packed> {
  if (p.startsWith(VERSION)) return readSteps(await fromText(p.slice(VERSION.length)), moves)
  return readFirst(new TextDecoder().decode(await fromText(p)))
}

// ---------- The first links ----------
/** With random rolls, a step's `luck` too, and the battle's seed on the first. */
type Row = [p1: string[], p2: string[], chosen: Record<string, string>, luck?: number | null, seed?: number]
function readFirst(json: string): Packed {
  const rows = JSON.parse(json) as Row[]
  const action =
    (side: SideId) =>
    (s: string): Action =>
      !s ? { do: 'pass' } : s[0] === '>' ? { do: 'switch', to: `${side}:${Number(s.slice(1)) || 0}` } : moveAction(s)
  const steps = rows.map(([p1, p2, chosen, luck], i) => ({
    actions: i ? { p1: p1.map(action('p1')), p2: p2.map(action('p2')) } : null,
    chosen,
    ...(typeof luck === 'number' && { luck }),
  }))
  return { steps, seed: rows[0]?.[4] }
}
