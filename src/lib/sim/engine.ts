// A battle played out on Showdown's simulator (`vendor/showdown-sim`, built by `scripts/battleSim.ts`), one step at a
// time. Nothing in it changes when it's played again: each roll the reader didn't choose comes out as it most likely would (a
// 90% move hits, a crit doesn't happen, damage is a middle roll) or at random, from the battle's seed, and each step keeps its rolls to choose from. A
// step is played from the battle as saved before it, so changing a roll plays it again, and those after it with the
// same choices, as far as they still can be. Runs in a worker (`worker.ts`): Showdown takes a moment to start.

import {
  Battle,
  Dex,
  FORMAT,
  hook,
  State,
  type RollTag,
  type SimActiveMove,
  type SimMoveRequest,
  type SimPokemon,
} from '../../../vendor/showdown-sim/index.js'
import { KEEPERS, placeRolls, readLog, toId, type Rolled } from './log.ts'
import type { TypeId } from '../../data/types.ts'
import type {
  AlreadySo,
  Dealt,
  Done,
  Expected,
  LogEvent,
  MoveExpected,
  Action,
  Answer,
  Actions,
  Ask,
  BattleView,
  Begin,
  Command,
  Lasting,
  MonView,
  MoveOption,
  MonRef,
  Question,
  Roll,
  RollKind,
  Script,
  Session,
  SideId,
  SimSet,
  SlotAsk,
  Step,
  Struck,
  Turn,
} from './types.ts'

const SIDES = ['p1', 'p2'] as const
const STAT_IDS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const
/** The damage roll taken unless chosen: 0 is the most, 15 the least. */
const MIDDLE_ROLL = 7
/** Past this many outcomes a list isn't worth choosing from (Metronome): its first is taken. */
const MAX_OPTIONS = 20
/** What Effect Spore's one roll of 100 comes to: the first number of each outcome, and its chance. */
const SPORES = [
  { value: 'none', from: 30, p: 0.7 },
  { value: 'slp', from: 0, p: 0.11 },
  { value: 'par', from: 11, p: 0.1 },
  { value: 'psn', from: 21, p: 0.09 },
]

// ---------- Rolls ----------

type Draw = (key: string) => number
/** The step being played: the outcomes chosen for it, and the rolls made so far. */
let playing: {
  chosen: Record<string, string>
  rolls: Rolled[]
  counts: Map<string, number>
  tied: Map<string, string>
  /** Rolls that aren't chosen left to chance: a number from 0 to 1 for each, by its key. */
  draw?: Draw
  /** The log's line from which the start is set as asked for. */
  given?: number
  /** A move tried at a damage roll: alone (`tryMove`), hitting, and nothing else by chance happening; or one's (`mon`) in the
   * turn as chosen (`actInTurn`), hitting unless set not to. */
  trial?: { roll: number; mon?: MonRef }
} | null = null

// A Pokémon is told by its place in the team as brought, which the set carries: Showdown moves them round as they switch.
const refOf = (p: SimPokemon): MonRef => `${p.side.id}:${Number(p.fullname.slice(4))}`
const isMon = (x: unknown): x is SimPokemon => !!x && typeof x === 'object' && 'fullname' in x && 'moveSlots' in x

/** One of the outcomes, each as likely as it is. */
function byChance(options: Roll['options'], drawn: number): string {
  let x = drawn
  for (const o of options) if ((x -= o.p) < 0) return o.value
  return options.at(-1)!.value
}

/** A step's random rolls, each from its own key alone (cyrb53): the same whenever it's played again, whatever others come up. */
function drawOf(seed: number, step: number, luck: number | undefined): Draw | undefined {
  if (luck === undefined) return undefined
  return (key) => {
    const text = `${seed}|${step}|${luck}|${key}`
    let [a, b] = [0xdeadbeef, 0x41c6ce57]
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      a = Math.imul(a ^ c, 2654435761)
      b = Math.imul(b ^ c, 1597334677)
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
    return (4294967296 * (2097151 & b) + (a >>> 0)) / 2 ** 53
  }
}
/** One of `count`, for what isn't noted as a roll; `usual` when nothing's left to chance. */
function unnoted(what: string, count: number, usual: number): number {
  if (!playing?.draw) return usual
  const n = playing.counts.get(what) ?? 0
  playing.counts.set(what, n + 1)
  return Math.floor(playing.draw(`${what}#${n}`) * count)
}

/** Notes a roll and returns its outcome: the one chosen, if it's still one of its own, else `likely`. */
function roll(
  battle: Battle,
  kind: RollKind,
  options: Roll['options'],
  likely: string,
  tag: Pick<RollTag, 'source' | 'target' | 'move' | 'added'> = {},
  /** One key however many times it comes up: a tie is sorted again after each move. */
  once = false,
): string {
  if (!playing) return likely
  // An effect's own roll (Static, full paralysis) rather than the move's: what's running says which, and on whom.
  const own = kind === 'effect' || kind === 'pick'
  const effect = own && battle.effect?.id && battle.effect.id !== battle.activeMove?.id ? battle.effect.id : undefined
  const holder = own && isMon(battle.effectState.target) ? battle.effectState.target : undefined
  const eventMon = own && isMon(battle.event.target) ? battle.event.target : undefined
  const source = tag.source ?? holder ?? eventMon ?? battle.activePokemon ?? undefined
  const move = tag.move?.id ?? (effect ? undefined : battle.activeMove?.id)
  const parts = [kind, source && refOf(source), move, tag.target && refOf(tag.target), effect]
  const tied = kind === 'tie' || kind === 'comesIn'
  const base = tied ? `${kind}|${options.map((o) => o.value).join('=')}` : parts.map((p) => p ?? '').join('|')
  const n = playing.counts.get(base) ?? 0
  playing.counts.set(base, n + 1)
  const key = once || !n ? base : `${base}#${n}`
  const chosen = playing.chosen[key]
  const set = chosen !== undefined && options.some((o) => o.value === chosen)
  // Settled already this step.
  const before = once ? playing.tied.get(base) : undefined
  if (before !== undefined) return before
  const value = set ? chosen : playing.draw ? byChance(options, playing.draw(key)) : likely
  if (once) playing.tied.set(base, value)
  const added = tag.added && { ...tag.added, ...tag.added.self }
  const id = added?.status ?? added?.volatileStatus
  playing.rolls.push({
    key,
    kind,
    at: battle.log.length,
    ...(added && { adds: { ...(id && { id }), ...(added.boosts && { boosts: added.boosts }) } }),
    ...(source && !tied && { source: refOf(source) }),
    ...(tag.target && { target: refOf(tag.target) }),
    ...(move && !tied && { move }),
    ...(effect && { effect }),
    options,
    value,
    set,
  })
  return value
}

/** Whether what has chance `p` happens. */
function happens(battle: Battle, kind: RollKind, p: number, tag?: RollTag): boolean {
  if (p >= 1) return true
  if (p <= 0) return false
  const trial = playing?.trial
  if (trial && !trial.mon) return kind === 'hit'
  const hits = kind === 'hit' && !!tag?.source && trial?.mon === refOf(tag.source)
  const options = [
    { value: 'yes', p },
    { value: 'no', p: 1 - p },
  ]
  return roll(battle, kind, options, hits || p >= 0.5 ? 'yes' : 'no', tag) === 'yes'
}

hook.chance = (battle, p, tag) => happens(battle, tag ? (tag.kind as RollKind) : 'effect', p, tag)

hook.random = (battle, m, n, tag) => {
  if (m === undefined) return playing?.draw ? unnoted('float', 2 ** 32, 0) / 2 ** 32 : 0.5
  const [from, to] = n === undefined ? [0, m] : [m, n]
  if (tag?.kind === 'silent' || to - from < 2) return from
  if (tag?.kind === 'secondary') {
    // Under its chance, it happens; one with none always does, whatever this returns.
    if (tag.chance === undefined) return from
    return happens(battle, 'secondary', tag.chance / 100, tag) ? 0 : 99
  }
  const trial = tag?.kind === 'damage' ? playing?.trial : undefined
  if (trial && !trial.mon) return from + trial.roll
  const tried = trial && tag?.source && trial.mon === refOf(tag.source) ? trial.roll : MIDDLE_ROLL
  const count = to - from
  const middle = tag?.kind === 'damage' ? tried : from + Math.floor((count - 1) / 2)
  if (count === 100 && battle.effect?.id === 'effectspore') {
    const options = SPORES.map(({ value, p }) => ({ value, p }))
    const value = roll(battle, 'pick', options, 'none')
    return SPORES.find((x) => x.value === value)!.from
  }
  if (count > MAX_OPTIONS) return from + unnoted('range', count, middle - from)
  const options = Array.from({ length: count }, (_, i) => ({ value: String(from + i), p: 1 / count }))
  return Number(roll(battle, tag ? (tag.kind as RollKind) : 'pick', options, String(middle), tag))
}

/** What tells one of a list from another. */
function label(x: unknown): string {
  if (isMon(x)) return refOf(x)
  // Forewarn's: a move and whose.
  if (Array.isArray(x)) return label(x[0])
  if (x && typeof x === 'object' && 'id' in x) return String(x.id)
  return typeof x === 'string' || typeof x === 'number' ? String(x) : JSON.stringify(x)
}
hook.sample = (battle, items, tag) => {
  // Showdown picks a target for every move without one, whether or not the move's is random.
  if (items.every(isMon) && (tag?.kind !== 'target' || tag.move?.target !== 'randomNormal')) return items[0]!
  // A Pokémon's gender, as it's made.
  if (!battle.turn && !tag && label(items[0]) === 'M') return items[0]!
  // How long Rest's sleep lasts is its own, whatever this says.
  const { source, target } = battle.effectState
  if (battle.effect?.id === 'slp' && source && source === target) return items[0]!
  const shares = new Map<string, number>()
  for (const x of items) shares.set(label(x), (shares.get(label(x)) ?? 0) + 1 / items.length)
  if (shares.size < 2) return items[0]!
  if (shares.size > MAX_OPTIONS) return items[unnoted('sample', items.length, 0)]!
  const options = [...shares].map(([value, p]) => ({ value, p }))
  // How many times a move hits: the middle one (3 of 2 to 5). Of anything else, the likeliest.
  const likely =
    tag?.kind === 'hits'
      ? label(items[Math.floor(items.length / 2)])
      : options.reduce((best, o) => (o.p > best.p + 1e-9 ? o : best)).value
  const value = roll(battle, tag ? (tag.kind as RollKind) : 'pick', options, likely, tag, tag?.kind === 'target')
  return items.find((x) => label(x) === value)!
}

// Those tied in Speed: actions, or Pokémon (whose abilities go first, whose end of turn). Always in the same order but
// for the Pokémon chosen to go first, and offered when it's moves that are tied, or abilities as Pokémon come in (two that
// set the weather).
hook.tie = (battle, list, start, end) => {
  const tied = list.slice(start, end) as unknown[]
  const holder = (x: unknown): SimPokemon | null => {
    if (isMon(x)) return x
    if (!x || typeof x !== 'object') return null
    if ('pokemon' in x && isMon(x.pokemon)) return x.pokemon
    return 'effectHolder' in x && isMon(x.effectHolder) ? x.effectHolder : null
  }
  const mons = [...new Set(tied.map(holder).filter((p) => p !== null))].map(refOf).sort()
  if (mons.length < 2) return
  const moves = tied.every((x) => x && typeof x === 'object' && 'choice' in x && x.choice === 'move')
  const options = mons.map((value) => ({ value, p: 1 / mons.length }))
  // Those coming in whose abilities do something then.
  const comingIn = (hook.comingIn ?? []).filter((p) => p.getAbility().onStart || p.getAbility().onSwitchIn).map(refOf)
  const acting = mons.filter((m) => comingIn.includes(m))
  const first = moves
    ? roll(battle, 'tie', options, mons[0]!, {}, true)
    : acting.length > 1
      ? roll(
          battle,
          'comesIn',
          acting.map((value) => ({ value, p: 1 / acting.length })),
          acting[0]!,
          {},
          true,
        )
      : (playing?.tied.get(`tie|${mons.join('=')}`) ?? playing?.chosen[`tie|${mons.join('=')}`] ?? mons[0]!)
  const order = [first, ...mons.filter((m) => m !== first)]
  const place = (x: unknown) => {
    const p = holder(x)
    return p ? order.indexOf(refOf(p)) : -1
  }
  tied.sort((x, y) => place(x) - place(y))
  tied.forEach((x, i) => (list[start + i] = x))
}

// ---------- The battle as the page sees it ----------

const lasting = (id: string, s?: { duration?: number; layers?: number }): Lasting => ({
  id,
  ...(s?.duration && { turns: s.duration }),
  ...(s?.layers && { layers: s.layers }),
})

/** A Pokémon's types when a battle changed them, else none. */
function changedTypes(p: SimPokemon): string[] | undefined {
  const now = p.getTypes()
  const own = p.species.types
  return now.length === own.length && now.every((x) => own.includes(x))
    ? undefined
    : now.filter((x) => x !== '???').map((x) => x.toLowerCase())
}

/** The stats a move changed for it, but Speed, else none. Transformed, it has another's, as its species says. */
function changedStats(p: SimPokemon): MonView['stats'] {
  if (p.transformed || p.fainted) return undefined
  const changed = ['atk', 'def', 'spa', 'spd'].flatMap((stat) => {
    const [own, now] = [p.baseStoredStats[stat]!, p.storedStats[stat]!]
    return own === now ? [] : [[stat, { own, now }] as const]
  })
  return changed.length ? Object.fromEntries(changed) : undefined
}

/** A Pokémon's Speed as it'd be Mega Evolved now: its Mega's own and its ability in place of its own for a moment. */
function megaSpeed(b: Battle, p: SimPokemon): number | undefined {
  if (!p.canMegaEvo) return undefined
  const { baseStats, abilities } = b.dex.species.get(p.canMegaEvo)
  const { ability } = p
  const { spe } = p.storedStats
  try {
    p.ability = toId(abilities['0']!)
    p.storedStats.spe = b.spreadModify(baseStats, p.set).spe!
    return p.getStat('spe')
  } finally {
    p.ability = ability
    p.storedStats.spe = spe!
  }
}

/** Moves that rule out others, and themselves too: not their own doing when they're what's ruled out. */
const RULING = new Set(['taunt', 'encore', 'torment', 'imprison', 'disable'])

const SHOWN = ['slowstart', 'flashfire', 'charge', 'commanding']

/** What's shown on a Pokémon out, but its status and stat changes, those that decide the most first. Left out: what lasts one
 * turn (Protect), and what its item says (Choice's lock). */
const EFFECTS = [
  'substitute',
  'perishsong',
  'yawn',
  'taunt',
  'encore',
  'disable',
  'confusion',
  'leechseed',
  'saltcure',
  'curse',
  'throatchop',
  'torment',
  'imprison',
  'healblock',
  'embargo',
  'gastroacid',
  'attract',
  'mustrecharge',
  'twoturnmove',
  'lockedmove',
  'uproar',
  'partiallytrapped',
  'trapped',
  'octolock',
  'noretreat',
  'syrupbomb',
  'tarshot',
  'glaiverush',
  'destinybond',
  'focusenergy',
  'dragoncheer',
  'charge',
  'lockon',
  'minimize',
  'stockpile',
  'aquaring',
  'ingrain',
  'magnetrise',
  'telekinesis',
  'smackdown',
  'powertrick',
  'flashfire',
  'slowstart',
  'unburden',
]
/** Their turns say nothing of when they end. */
const NO_TURNS = new Set([
  'lockedmove',
  'twoturnmove',
  'glaiverush',
  'mustrecharge',
  'charge',
  'destinybond',
  'octolock',
])

function effectsOf(b: Battle, p: SimPokemon): Lasting[] {
  const own = EFFECTS.flatMap((id): Lasting[] => {
    if (id === 'slowstart') {
      const turns = p.ability === id && p.abilityState.counter
      return turns ? [{ id, turns }] : []
    }
    const s = p.volatiles[id]
    if (!s) return []
    // Named by the move that did it: Outrage, Fire Spin.
    const by =
      id === 'lockedmove' || id === 'twoturnmove' ? s.move : id === 'partiallytrapped' ? s.sourceEffect?.id : undefined
    return [
      {
        ...lasting(by ?? (id === 'mustrecharge' ? 'recharge' : id), s),
        ...(NO_TURNS.has(id) && { turns: undefined }),
        ...((id === 'encore' || id === 'disable') && s.move && { move: s.move }),
        ...(id === 'substitute' && { hp: s.hp }),
      },
    ]
  })
  const { wish, futuremove, healingwish } = p.side.slotConditions[p.position] ?? {}
  return [
    ...own,
    ...(wish ? [{ id: 'wish', turns: wish.startingTurn! + 3 - b.turn }] : []),
    ...(futuremove ? [{ id: futuremove.move!, turns: futuremove.endingTurn! + 2 - b.turn }] : []),
    ...(healingwish ? [{ id: 'healingwish' }] : []),
  ]
}

const UNHURT = new Set(['magicguard', 'poisonheal'])
/** How far its bad poison, sleep or freeze has gone. Bad poison starts over as it comes in, so there's none on the bench. */
function statusCountOf(p: SimPokemon): number | undefined {
  const { stage = 0, time = 0, startTime = 0 } = p.statusState
  if (p.fainted) return undefined
  if (p.status === 'tox') return p.isActive && !UNHURT.has(p.ability) ? Math.min(stage + 1, 15) : undefined
  // Early Bird sleeps two turns in one.
  if (p.status === 'slp') return Math.ceil((startTime - time) / (p.ability === 'earlybird' ? 2 : 1)) || undefined
  if (p.status === 'frz') return startTime - time || undefined
  return undefined
}

/** What one holding nothing had: the item it used last, else the one it was brought with. */
function goneOf(p: SimPokemon): MonView['gone'] {
  if (p.item) return undefined
  const id = p.lastItem || toId(p.set.item ?? '')
  return id ? { id, used: !!p.lastItem } : undefined
}

/** A battle's last turn: Showdown's own limit, 1,000, is far more than a link holds. */
const TURN_LIMIT = 100
const outOfTurns = (b: Battle) => b.turn > TURN_LIMIT

function viewOf(b: Battle): BattleView {
  const mons = b.sides.flatMap((side) =>
    side.pokemon
      .filter((p) => !standIn(refOf(p)))
      .map((p) => ({
        ref: refOf(p),
        species: p.species.id,
        hp: p.hp,
        maxhp: p.maxhp,
        status: p.fainted ? '' : p.status,
        ...(statusCountOf(p) && { statusCount: statusCountOf(p) }),
        item: p.item,
        ...(goneOf(p) && { gone: goneOf(p) }),
        ability: p.ability,
        ...(p.ability !== toId(p.set.ability ?? '') && { newAbility: true }),
        ...(p.isActive && { effects: effectsOf(b, p) }),
        boosts: Object.fromEntries(Object.entries(p.boosts).filter(([, n]) => n)),
        ...(p.isActive && changedStats(p) && { stats: changedStats(p) }),
        // Slow Start is a count its ability keeps, down to none.
        on: SHOWN.filter((id) => id in p.volatiles || (id === p.ability && !!p.abilityState.counter)),
        ...(changedTypes(p) && { types: changedTypes(p) }),
        slot: p.isActive || (p.fainted && side.active[p.position] === p) ? p.position : null,
        fainted: p.fainted,
        ...(p.isActive && !p.fainted && { speed: { now: p.getStat('spe'), own: p.storedStats.spe! } }),
      })),
  )
  const conditions = (i: number) => Object.entries(b.sides[i]!.sideConditions).map(([id, s]) => lasting(id, s))
  return {
    turn: b.turn,
    mons: mons.sort((x, y) => x.ref.localeCompare(y.ref)),
    weather: b.field.weather ? lasting(b.field.weather, b.field.weatherState) : null,
    terrain: b.field.terrain ? lasting(b.field.terrain, b.field.terrainState) : null,
    // The format's rules are kept there too, with no turns to them.
    field: Object.entries(b.field.pseudoWeather)
      .filter(([, s]) => s.duration)
      .map(([id, s]) => lasting(id, s)),
    sides: { p1: conditions(0), p2: conditions(1) },
    winner: !b.ended ? (outOfTurns(b) ? 'limit' : null) : b.winner === 'p1' || b.winner === 'p2' ? b.winner : 'tie',
  }
}

/** Abilities that keep the opponents in. */
const TRAPPERS = ['shadowtag', 'arenatrap', 'magnetpull']
/** What keeps one from switching: a move it has to go on with, else what holds it there. */
function stuckBy(b: Battle, p: SimPokemon): { by?: string; lock?: boolean } {
  const v = p.volatiles
  if (v.mustrecharge) return { by: 'recharge', lock: true }
  const locked = v.lockedmove?.move ?? v.twoturnmove?.move ?? (v.uproar && 'uproar')
  if (locked) return { by: locked, lock: true }
  const held = v.partiallytrapped?.sourceEffect?.id ?? ['octolock', 'ingrain', 'noretreat'].find((id) => v[id])
  if (held) return { by: held }
  if (v.trapped) return { by: v.trapped.sourceEffect?.id }
  if (v.commanded) return { by: 'commander' }
  if (b.field.pseudoWeather.fairylock) return { by: 'fairylock' }
  const foes = b.sides.find((s) => s !== p.side)!.active
  return {
    by: TRAPPERS.find(
      (id) => foes.some((x) => x && !x.fainted && x.ability === id) && (id !== 'magnetpull' || p.hasType('Steel')),
    ),
  }
}

/** Their accuracy is the weather's to change. */
const BY_WEATHER = new Set(['thunder', 'hurricane', 'blizzard', 'bleakwindstorm', 'sandsearstorm', 'wildboltstorm'])
const BREAKERS = new Set(['moldbreaker', 'teravolt', 'turboblaze'])
const KEEN = new Set(['keeneye', 'illuminate', 'mindseye'])
const SETS_WEATHER: Record<string, string> = {
  drought: 'sunnyday',
  drizzle: 'raindance',
  sandstream: 'sandstorm',
  snowwarning: 'snowscape',
}

/** A move's chance to hit one as things stand, in percent, none when it can't miss: as `hitStepAccuracy` works it out, without
 * rolling. It leaves its marks on the battle, so it's for one thrown away. */
function accuracyOn(b: Battle, p: SimPokemon, target: SimPokemon, id: string): number | undefined {
  const move = b.dex.getActiveMove(id)
  // Recharging is asked as a move, and isn't one.
  if (!move.exists) return undefined
  // What its user's ability and the weather do to the move as it's used.
  if (BREAKERS.has(p.ability)) move.ignoreAbility = true
  if (KEEN.has(p.ability)) move.ignoreEvasion = true
  b.activeMove = move
  b.activePokemon = p
  b.activeTarget = target
  if (BY_WEATHER.has(id)) b.singleEvent('ModifyMove', move, null, p, target, move, move)
  if (move.alwaysHit || (id === 'toxic' && p.hasType('Poison'))) return undefined
  let of100: unknown = move.accuracy
  if (move.ohko) of100 = move.ohko === 'Ice' && !p.hasType('Ice') ? 20 : 30
  else {
    of100 = b.runEvent('ModifyAccuracy', target, p, move, of100)
    if (typeof of100 === 'number') {
      const stages = (x: SimPokemon, stat: string) =>
        (b.runEvent('ModifyBoost', x, null, null, { ...x.boosts }) as Record<string, number>)[stat] ?? 0
      const within = (n: number) => Math.max(-6, Math.min(6, n))
      let n = move.ignoreAccuracy ? 0 : within(stages(p, 'accuracy'))
      if (!move.ignoreEvasion) n = within(n - stages(target, 'evasion'))
      of100 = Math.trunc(n > 0 ? (of100 * (3 + n)) / 3 : n < 0 ? (of100 * 3) / (3 - n) : of100)
    }
  }
  of100 = b.runEvent('Accuracy', target, p, move, of100)
  return typeof of100 === 'number' && of100 < 100 ? Math.max(1, Math.floor(of100)) : undefined
}

/** A move's priority as things stand, none when it's 0: as `resolveAction` has it in the queue. */
function priorityOf(b: Battle, p: SimPokemon, id: string, move = b.dex.getActiveMove(id)): number | undefined {
  if (!move.exists) return undefined
  const own = b.singleEvent('ModifyPriority', move, null, p, null, null, move.priority)
  return (b.runEvent('ModifyPriority', p, null, move, own) as number) || undefined
}

/** What's to choose, with each move's accuracy and priority: on a battle thrown away after. */
function fullAsk(b: Battle): Ask | null {
  const ask = askOf(b)
  if (!ask) return null
  const out = b.sides.flatMap((s) => s.active).filter((x): x is SimPokemon => !!x && !x.fainted)
  for (const id of SIDES) {
    for (const slot of ask.sides[id].slots) {
      if (slot.kind !== 'move') continue
      const p = out.find((x) => refOf(x) === slot.mon)
      if (!p) continue
      // It boosts one that moves last, not known yet.
      if (p.item === 'zoomlens') p.item = ''
      const of = (m: MoveOption) => {
        const list = out.flatMap((x) => {
          const n = x === p ? undefined : accuracyOn(b, p, x, m.id)
          return n === undefined ? [] : [[refOf(x), n] as const]
        })
        return list.length ? Object.fromEntries(list) : undefined
      }
      slot.moves = slot.moves.map((m) => ({ ...m, accuracy: of(m), priority: priorityOf(b, p, m.id) }))
      if (!p.canMegaEvo) continue
      const { ability } = p
      const { weather } = b.field
      p.ability = toId(b.dex.species.get(p.canMegaEvo).abilities['0']!)
      b.field.weather = SETS_WEATHER[p.ability] ?? weather
      slot.moves = slot.moves.map((m) => ({ ...m, megaAccuracy: of(m), megaPriority: priorityOf(b, p, m.id) }))
      p.ability = ability
      b.field.weather = weather
    }
  }
  return ask
}

function askOf(b: Battle): Ask | null {
  if (b.ended || outOfTurns(b)) return null
  const side = (i: number): Ask['sides'][SideId] => {
    const s = b.sides[i]!
    const request = s.activeRequest
    // Revival Blessing picks one that has fainted, on the field or not.
    const reviving = !!request?.forceSwitch?.some((x, k) => x && s.slotConditions[k]?.revivalblessing)
    const bench = s.pokemon
      .filter((p) => (reviving ? p.fainted && !standIn(refOf(p)) : !p.isActive && !p.fainted))
      .map(refOf)
    const slots = s.active.map((p, k): SlotAsk => {
      if (!p || !request || request.wait) return { kind: 'none' }
      if (request.forceSwitch)
        return request.forceSwitch[k] && bench.length
          ? { kind: 'switch', mon: refOf(p), ...(reviving && { revives: true }) }
          : { kind: 'none' }
      const r = request.active?.[k]
      // In Dondozo's mouth (Commander), Tatsugiri does nothing: no move, no switch.
      if (!r || p.fainted || 'commanding' in p.volatiles) return { kind: 'none' }
      // A player isn't told of a move or a switch the opponent secretly rules out (Imprison, Shadow Tag) until they try
      // it; here both sides are known.
      const barred = new Set(p.getMoves().flatMap((m) => (m.disabled ? [m.id] : [])))
      // With nothing left but Struggle, Showdown lists it alone: its own moves go before it, each with why it's ruled out.
      const own: SimMoveRequest['moves'] =
        r.moves.length === 1 && r.moves[0]!.id === 'struggle'
          ? p.moveSlots.map(({ id, pp, maxpp }) => ({ id, move: id, pp, maxpp, disabled: true }))
          : []
      return {
        kind: 'move',
        mon: refOf(p),
        moves: [...own, ...r.moves].map((m) => {
          const disabled = !!m.disabled || (r.moves.length > 1 && barred.has(m.id))
          const slot = p.moveSlots.find((x) => x.id === m.id)
          const why = !disabled ? undefined : slot && !slot.pp ? 'pp' : toId(slot?.disabledSource ?? '')
          return {
            id: m.id,
            pp: m.pp,
            maxpp: m.maxpp,
            disabled,
            ...(why && { why: why === m.id && !RULING.has(why) ? 'itself' : why }),
            target: m.target,
          }
        }),
        canSwitch: !r.trapped && !p.trapped && bench.length > 0,
        ...((r.trapped || p.trapped) && bench.length > 0 && { stuck: stuckBy(b, p) }),
        mega: r.canMegaEvo ? 'mega' : r.canMegaEvoX ? 'megax' : r.canMegaEvoY ? 'megay' : null,
        megaSpeed: megaSpeed(b, p),
      }
    })
    return { slots, bench }
  }
  return { sides: { p1: side(0), p2: side(1) } }
}

// ---------- What a move would do ----------

/** What they do hangs on the turn itself, not known yet: only what's sure to stop them is said. */
export const BY_TURN = new Set([
  ...['counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'afteryou', 'quash', 'instruct', 'electrify', 'powder'],
  ...['mefirst', 'copycat', 'encore', 'disable', 'spite', 'healpulse', 'floralhealing', 'upperhand'],
])
/** Whom a move is on when it's aimed at no one Pokémon. */
const WIDE = new Set(['allAdjacentFoes', 'allAdjacent', 'allySide', 'foeSide', 'all'])
const AIMED = new Set(['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf', 'randomNormal'])
/** What draws a move aimed at another. */
const DRAWERS = new Set(['lightningrod', 'stormdrain'])
/** What stands in a hit's way and takes it. */
const TAKERS = new Set(['substitute', 'disguise'])

interface Tried {
  /** Each hit's damage to each it was on, before what HP it had left. */
  strikes: Map<MonRef, number[]>
  fainted: Set<MonRef>
  hp: Map<MonRef, number>
  events: LogEvent[]
  /** Whether Showdown counts it as having done anything. */
  worked: boolean
  /** What was already so as it was made. */
  already: Already
  /** Whom it was aimed at: the log of one that fails doesn't say. */
  aimed?: MonRef
}
/** What keeps a status move from doing anything more, on each and on no one of them (`whole`): it's already in effect, the
 * other has the type or the ability it gives, or has a status. */
interface Already {
  on: Map<MonRef, Pick<Expected, 'by' | 'already'>>
  whole?: AlreadySo
}
/** Moves that make their target one type alone, and those that add one to its own. */
const TURNS_INTO: Record<string, TypeId> = { soak: 'water', magicpowder: 'psychic' }
const ADDS_TYPE: Record<string, TypeId> = { trickortreat: 'ghost', forestscurse: 'grass' }
/** Moves that give their target an ability. */
const GIVES_ABILITY: Record<string, string> = { worryseed: 'insomnia', simplebeam: 'simple' }
/** The type or the ability a move gives, had already, as each move's own code checks it. Not Skill Swap, which works between two
 * of the same ability, nor Reflect Type, which never looks. */
function hasAlready(user: SimPokemon, move: SimActiveMove, x: SimPokemon): AlreadySo | undefined {
  const type = TURNS_INTO[move.id] ?? ADDS_TYPE[move.id]
  if (type) {
    const types = x.getTypes().map(toId)
    return types.includes(type) && (move.id in ADDS_TYPE || types.length === 1) ? { type } : undefined
  }
  const ability = GIVES_ABILITY[move.id]
  if (ability) return x.ability === ability ? { ability } : undefined
  const same =
    move.id === 'entrainment' || move.id === 'roleplay'
      ? x.ability === user.ability
      : // To its whole side.
        move.id === 'doodle' &&
        !x.getAbility().flags.failroleplay &&
        user.side.active.every((own) => !own || own.fainted || own.ability === x.ability)
  return same ? 'sameAbility' : undefined
}
function alreadySo(b: Battle, user: SimPokemon, move: SimActiveMove, out: readonly SimPokemon[]): Already {
  const on: Already['on'] = new Map()
  if (move.category !== 'Status') return { on }
  // Mean Look and the like trap by a name of their own.
  const id = toId(move.volatileStatus ?? (['meanlook', 'block'].includes(move.id) ? 'trapped' : move.id))
  for (const x of out) {
    const has = x !== user && hasAlready(user, move, x)
    if (has) on.set(refOf(x), { already: has })
    // Lock-On is on its user.
    else if ((move.id === 'lockon' ? user : x).volatiles[id]) on.set(refOf(x), { already: true })
    else if (x.status && (move.status || move.id === 'yawn')) on.set(refOf(x), { by: x.status })
  }
  const side = b.sides.find((s) => (s === user.side) === (move.target !== 'foeSide'))!
  const place = user.side.slotConditions[user.position] ?? {}
  const whole =
    // On its user alone: Substitute, Aqua Ring, a Wish still to come.
    (move.target === 'self' && (id in user.volatiles || toId(move.slotCondition ?? '') in place)) ||
    (!!move.sideCondition && toId(move.sideCondition) in side.sideConditions) ||
    (!!move.weather && b.field.weather === toId(move.weather)) ||
    (!!move.terrain && b.field.terrain === toId(move.terrain)) ||
    (move.id === 'perishsong' && out.every((x) => x.volatiles.perishsong))
  if (whole) return { on, whole }
  // Its user's own type.
  if (move.id === 'conversion') {
    const { type } = b.dex.getActiveMove(user.moveSlots[0]!.id)
    if (user.hasType(type)) return { on, whole: { type: toId(type) as TypeId } }
  }
  return { on }
}
/** A move made now on a copy of the battle, before anyone else acts: those slower still to move, and attacking (Sucker
 * Punch), and one that takes two turns at its second. */
function tryMove(
  state: string,
  ref: MonRef,
  mega: boolean,
  id: string,
  aim: MonRef | undefined,
  damage: number,
): Tried {
  const b = State.deserializeBattle(state)
  b.restart(() => {})
  const out = b.sides.flatMap((s) => s.active).filter((x): x is SimPokemon => !!x && !x.fainted)
  const of = (mon: MonRef | undefined) => out.find((x) => refOf(x) === mon)
  const p = of(ref)!
  const target = of(aim)
  const strikes: Tried['strikes'] = new Map()
  playing = { chosen: {}, rolls: [], counts: new Map(), tied: new Map(), trial: { roll: damage } }
  try {
    if (mega) b.actions.runMegaEvo(p)
    const move = b.dex.getActiveMove(id)
    move.priority = (priorityOf(b, p, id, move) as number | undefined) ?? 0
    p.activeMoveActions++
    b.queue.list = out
      .filter((x) => x !== p && (move.priority ? move.priority > 0 : x.getActionSpeed() < p.getActionSpeed()))
      .map((pokemon) => ({ choice: 'move', pokemon, move: b.dex.getActiveMove('tackle'), moveid: 'tackle' }))
    // One underground or in the air that acts first is back by then.
    for (const x of out)
      if (
        x !== p &&
        x.volatiles.twoturnmove &&
        !b.queue.list.some((a) => (a as { pokemon?: SimPokemon }).pokemon === x)
      ) {
        const away = x.volatiles.twoturnmove.move
        delete x.volatiles.twoturnmove
        if (away) delete x.volatiles[away]
      }
    for (const x of out) {
      const take = x.damage
      if (x !== p)
        x.damage = (n, source, effect) => {
          if (source === p && effect?.effectType === 'Move')
            strikes.set(refOf(x), [...(strikes.get(refOf(x)) ?? []), n])
          return take.call(x, n, source, effect)
        }
    }
    const hp = new Map(out.map((x) => [refOf(x), x.hp]))
    const already = alreadySo(b, p, move, out)
    const from = b.log.length
    const use = () => {
      b.activeMove = move
      b.activePokemon = p
      return b.actions.useMove(move, p, { target })
    }
    let worked = !!use()
    if (move.flags.charge && !strikes.size && (p.volatiles[id] || p.volatiles.twoturnmove)) worked = !!use()
    // Future Sight, as it lands.
    if (move.flags.futuremove && worked && target) target.side.removeSlotCondition(target, 'futuremove')
    const ident = (x: string) => `${x.slice(0, 2)}:${Number(x.split(': ')[1])}` as MonRef
    return {
      strikes,
      fainted: new Set(out.filter((x) => !x.hp).map(refOf)),
      hp: new Map(out.map((x) => [refOf(x), x.hp])),
      events: readLog(b.log.slice(from), ident, hp).events,
      worked,
      already,
    }
  } finally {
    playing = null
  }
}

/** The chance hits that each take one of 16 rolls add up to `hp`: `at` has each roll's hits. */
function chanceToTake(at: readonly number[][], hp: number): number {
  let sums = new Map([[0, 1]])
  for (let k = 0; k < Math.max(...at.map((x) => x.length)); k++) {
    const next = new Map<number, number>()
    for (const [sum, chance] of sums)
      for (const hits of at) {
        const to = Math.min(hp, sum + (hits[k] ?? 0))
        next.set(to, (next.get(to) ?? 0) + chance / at.length)
      }
    sums = next
  }
  return sums.get(hp) ?? 0
}

/** What a move's hits take from one with that HP, and the chance they're its last, going through as few of the 16 rolls as tell
 * it; null when none lands. */
function hitOn(at: (roll: number) => Tried, target: MonRef, hp: number, maxhp: number): Expected | null {
  const hits = (roll: number) => at(roll).strikes.get(target) ?? []
  const sum = (roll: number) => hits(roll).reduce((s, x) => s + x, 0)
  if (!sum(0)) return null
  const [max, min] = [sum(0), sum(15)]
  const faints = (roll: number) => at(roll).fainted.has(target)
  let ko = 0
  if (faints(15)) ko = 1
  else if (hits(0).length > 1 && (faints(0) || max >= hp))
    ko = chanceToTake(
      Array.from({ length: 16 }, (_, roll) => hits(roll)),
      hp,
    )
  else if (faints(0)) {
    // The rolls go from the most to the least: the last that knocks it out.
    let [yes, no] = [0, 15]
    while (no - yes > 1) {
      const mid = (yes + no) >> 1
      if (faints(mid)) yes = mid
      else no = mid
    }
    ko = (yes + 1) / 16
  }
  const pct = (n: number) => (n / maxhp) * 100
  return { target, min: pct(Math.min(min, max)), max: pct(Math.max(min, max)), ko }
}

/** Whether a substitute stopped a status move, by the log: said of its user, as failing. */
const stoppedBySub = ({ events }: Tried, on: MonRef) =>
  events.some((e) => e.type === '-fail' && e.from === 'substitute' && e.target === on)
/** What kept a move from doing anything to one, by the log. */
function stoppedBy(
  tried: Tried,
  user: MonRef,
  on: MonRef | undefined,
  move: string,
): Pick<Expected, 'by' | 'back' | 'already'> {
  const back = tried.events.find((e) => e.type === 'move' && e.who !== user && e.from === 'magicbounce')
  if (back) return { by: 'magicbounce', back: true }
  if (!on) return tried.already.whole ? { already: tried.already.whole } : {}
  for (const e of tried.events) {
    if (e.who !== on) continue
    const named = e.type === '-activate' || e.type === '-block' || e.type === '-ability' || e.type === '-end'
    const by = e.from ?? (named || (e.type === '-start' && e.id === 'flashfire') ? e.id : undefined)
    if (by && by !== move && (named || ['-immune', '-fail', '-start', '-boost', '-heal'].includes(e.type)))
      return { by }
  }
  // On another: a move drawn to it, or one it keeps everyone on its side from.
  const other = tried.events.find((e) => {
    const id = e.from ?? e.id ?? ''
    return (e.type === '-block' && KEEPERS.has(id)) || (DRAWERS.has(id) && e.who !== user)
  })
  if (other) return { by: other.from ?? other.id }
  if (stoppedBySub(tried, on)) return { by: 'substitute' }
  const immune = tried.events.some((e) => e.type === '-immune' && e.who === on)
  const already = tried.already.on.get(on)
  // The one immunity that is its being so already: Worry Seed's on Insomnia, looked at before any other.
  if (immune) return (move === 'worryseed' && already) || {}
  // Out of its reach.
  if (tried.events.some((e) => e.type === '-miss' && e.target === on)) return {}
  const failed = !tried.worked || tried.events.some((e) => e.type === '-fail')
  return (failed && already) || {}
}

/** What each of a Pokémon's moves would do as things stand, itself Mega Evolved first or not: to each it could be aimed at
 * or hits, by the simulator itself. */
function expectedOf(state: string, ref: MonRef, mega: boolean): Record<string, MoveExpected> {
  const b = State.deserializeBattle(state)
  const slot = SIDES.flatMap((id) => askOf(b)?.sides[id].slots ?? []).find((x) => x.kind === 'move' && x.mon === ref)
  if (slot?.kind !== 'move') return {}
  const others = b.sides
    .flatMap((s) => s.active)
    .filter((x): x is SimPokemon => !!x && !x.fainted && refOf(x) !== ref && !x.volatiles.commanding)
    .map(refOf)
  const own = (x: MonRef) => x.slice(0, 2) === ref.slice(0, 2)
  const out: Record<string, MoveExpected> = {}
  for (const { id, disabled, target: kind = '' } of slot.moves) {
    const move = b.dex.getActiveMove(id)
    // On its user alone, only that it's on already.
    if (kind === 'self' && !disabled && move.category === 'Status') {
      const { worked, already } = tryMove(state, ref, mega, id, undefined, 0)
      if (!worked && already.whole) out[id] = { on: [], fails: { already: already.whole } }
      continue
    }
    if (disabled || !move.exists || !(AIMED.has(kind) || WIDE.has(kind))) continue
    const attacks = move.category !== 'Status'
    const wide = WIDE.has(kind)
    const aims = wide
      ? [undefined]
      : others.filter((x) =>
          kind === 'adjacentFoe' || kind === 'randomNormal' ? !own(x) : kind.startsWith('adjacentAlly') ? own(x) : true,
        )
    const on: Expected[] = []
    let fails: MoveExpected['fails']
    for (const aim of aims) {
      const done = new Map<number, Tried>()
      const at = (roll: number) => {
        if (!done.has(roll)) done.set(roll, tryMove(state, ref, mega, id, aim, roll))
        return done.get(roll)!
      }
      const most = at(0)
      const sided = wide && !kind.startsWith('allAdjacent')
      if (sided && !attacks) {
        if (!most.worked) fails = stoppedBy(most, ref, undefined, id)
        continue
      }
      for (const target of aim ? [aim] : others.filter((x) => kind === 'allAdjacent' || !own(x))) {
        const p = b.sides.flatMap((s) => s.active).find((x) => x && refOf(x) === target)!
        const hit = attacks && hitOn(at, target, p.hp, p.maxhp)
        if (hit) {
          on.push(hit)
          continue
        }
        const healed = (most.hp.get(target) ?? 0) - p.hp
        const stop = stoppedBy(most, ref, target, id)
        const { by = p.volatiles.twoturnmove?.move, back, already } = stop
        if (BY_TURN.has(id) && !by && !already && !most.events.some((e) => e.type === '-immune' && e.who === target))
          continue
        const touched = most.events.some(
          (e) =>
            e.who === target &&
            (['-status', '-start', '-item', '-swapboost', '-singleturn'].includes(e.type) ||
              (/^-(un|set)?boost$/.test(e.type) && !!e.n && !e.from)),
        )
        if (attacks && healed > 0 && !by) on.push({ target, min: 0, max: 0, ko: 0, heals: (healed / p.maxhp) * 100 })
        // An ally at full HP may be hurt by then.
        else if (id === 'pollenpuff' && own(target) && !by) continue
        // Doodle fails and counts as having worked, as does one a substitute stops.
        else if (
          attacks ||
          !most.worked ||
          back ||
          already ||
          by === 'substitute' ||
          (by && !touched && kind.startsWith('allAdjacent'))
        )
          on.push({
            target,
            min: 0,
            max: 0,
            ko: 0,
            none: true,
            by,
            back,
            already,
            ...(attacks && by && TAKERS.has(by) && { taken: true }),
          })
      }
    }
    if (on.length || fails) out[id] = { on, ...(fails && { fails }) }
  }
  return out
}

// ---------- Steps ----------

/** A step as played, and the battle after it, saved. */
interface Played {
  step: Step
  chosen: Record<string, string>
  state: string
  /** The battle at each of the step's events. */
  views: BattleView[]
}
type Teams = Script['teams']
let teams: Teams | null = null
let begin: Begin | null = null
let seed = 0
let played: Played[] = []

/** Where a move is aimed, when that's chosen: where it was, else (a set changed, its move now another) at the first
 * opponent left, or itself. */
function aimOf(b: Battle, id: SideId, kind: string, target: number | undefined): number | undefined {
  const foes = kind === 'normal' || kind === 'any' || kind === 'adjacentFoe'
  if (!foes && kind !== 'adjacentAllyOrSelf') return undefined
  if (target !== undefined && (target > 0 ? foes : kind !== 'adjacentFoe')) return target
  if (!foes) return -1
  return b.sides[id === 'p1' ? 1 : 0]!.active.findIndex((p) => p && !p.fainted) + 1 || 1
}

/** A side's choices as Showdown reads them. */
function choiceOf(b: Battle, id: SideId, actions: readonly Action[]): string {
  const side = b.sides[id === 'p1' ? 0 : 1]!
  const slots = askOf(b)!.sides[id].slots
  return slots
    .map((slot, i) => {
      const a = actions[i]
      if (!a || a.do === 'pass' || slot.kind === 'none') return 'pass'
      // Asked for a switch, or for a move, that the step wasn't made for: refused.
      if (slot.kind === 'switch' && a.do !== 'switch') throw new Error('Not a switch')
      if (a.do === 'switch') return `switch ${side.pokemon.findIndex((p) => refOf(p) === a.to) + 1}`
      // A move it's locked into comes with no target kind, but Showdown still wants a place; what it aims at is its own.
      const kind = slot.kind === 'move' ? slot.moves.find((m) => m.id === a.move)?.target : undefined
      const target = kind === undefined ? 1 : kind === 'adjacentAlly' ? i - 2 : aimOf(b, id, kind, a.target)
      const mega = a.mega && slot.kind === 'move' && slot.mega ? ` ${slot.mega}` : ''
      return `move ${a.move}${target ? ` ${target}` : ''}${mega}`
    })
    .join(', ')
}

/** Stall and Quick Claw put a tenth on it. */
const wholePriority = (n = 0) => Math.round(n) || 0

/** Plays what `act` does on a battle, its rolls as chosen. */
/** Abilities swapped or passed on (Skill Swap, Mummy) that the log doesn't name: an event for each, once it's changed.
 * `views` has the battle at each event. */
function tellAbilities(
  events: LogEvent[],
  at: number[],
  before: BattleView | undefined,
  views: BattleView[],
  after: BattleView,
) {
  const known = new Map<MonRef, string>()
  const read = (v: BattleView | undefined) => v?.mons.filter((m) => m.slot !== null && !m.fainted) ?? []
  for (const m of read(before)) known.set(m.ref, m.ability)
  /** Changing forme, their ability with it: the page says that. */
  const forming = new Set<MonRef>()
  const out: { events: LogEvent[]; at: number[] } = { events: [], at: [] }
  for (let i = 0; i <= events.length; i++) {
    const e = events[i]
    if (e?.who && (e.type === 'switch' || e.type === 'drag')) known.delete(e.who)
    if (e?.who && (e.type === '-ability' || e.type === '-endability') && e.now) known.set(e.who, e.id!)
    for (const m of read(i < events.length ? views[i] : after)) {
      const was = known.get(m.ref)
      known.set(m.ref, m.ability)
      if (was === undefined || was === m.ability || forming.delete(m.ref)) continue
      out.events.push({ type: '-ability', minor: true, who: m.ref, id: m.ability, now: true })
      out.at.push(at[i - 1] ?? 0)
    }
    if (!e) break
    if (e.who && ['-mega', '-formechange', 'detailschange'].includes(e.type)) forming.add(e.who)
    out.events.push(e)
    out.at.push(at[i]!)
  }
  return out
}

function record(
  b: Battle,
  chosen: Record<string, string>,
  draw: Draw | undefined,
  act: () => void,
): Omit<Played, 'step'> & Pick<Step, 'rolls' | 'events' | 'after'> {
  const from = b.log.length
  const hp = new Map(b.sides.flatMap((s) => (s?.pokemon ?? []).map((p) => [refOf(p), p.hp] as const)))
  playing = { chosen, rolls: [], counts: new Map(), tied: new Map(), draw }
  // The battle as each line of the log is written, for the turn to be played out line by line.
  const seen: BattleView[] = []
  const started = b.sides.every((s) => s?.active.some(Boolean)) ? viewOf(b) : undefined
  const LOGS = ['add', 'addMove'] as const
  for (const key of LOGS) {
    const write = b[key]
    b[key] = (...parts) => {
      const start = b.log.length
      write.apply(b, parts)
      // Not while the sides are being made.
      if (!b.sides.every((s) => s?.active.some(Boolean))) return
      const view = viewOf(b)
      for (let i = start; i < b.log.length; i++) seen[i - from] = view
    }
  }
  // Each move's priority as its time comes, and where the log was.
  const acts: { mon: MonRef; at: number; priority: number }[] = []
  const run = b.runAction
  b.runAction = (action) => {
    if (action.choice === 'move' && action.pokemon)
      acts.push({ mon: refOf(action.pokemon), at: b.log.length - from, priority: wholePriority(action.priority) })
    return run.call(b, action)
  }
  // Back to its class's: a saved battle has no functions.
  const restore = () => [...LOGS, 'runAction' as const].forEach((key) => delete (b as Partial<Battle>)[key])
  try {
    act()
    const made = playing.rolls
    // The log names a Pokémon by its set's name, its place in the team.
    const log = readLog(
      b.log.slice(from),
      (ident) => `${ident.slice(0, 2)}:${Number(ident.split(': ')[1])}` as MonRef,
      hp,
    )
    const shown = log.events.map((e) => !standIn(e.who) && !standIn(e.target))
    const own = log.at.filter((_, i) => shown[i])
    // Before both sides had one in: as it stood once they did.
    const viewsAt = (lines: number[], last: BattleView) =>
      lines.map((line) => seen[line] ?? seen.find((v, i) => i > line && v) ?? last)
    const now = viewOf(b)
    const { events, at } = tellAbilities(
      log.events.filter((_, i) => shown[i]),
      own,
      started,
      viewsAt(own, now),
      now,
    )
    acts.forEach(({ mon, at: start, priority }, k) => {
      const end = acts[k + 1]?.at ?? Infinity
      // Its own: not one that calls another (Copycat), nor another Pokémon's after it (Dancer).
      const e = events.find((x, i) => x.type === 'move' && x.who === mon && at[i]! >= start && at[i]! < end)
      if (e && priority) e.priority = priority
    })
    const { given } = playing
    if (given !== undefined) events.forEach((e, i) => at[i]! + from >= given && (e.given = true))
    const rolls = placeRolls(
      made.map((r) => ({ ...r, at: r.at - from })),
      events,
      at,
    )
    restore()
    const after = viewOf(b)
    // Chosen outcomes of rolls that no longer come up are kept: going back on what took them away brings them back.
    return {
      chosen,
      state: JSON.stringify(State.serializeBattle(b)),
      rolls,
      events,
      after,
      views: viewsAt(at, after),
    }
  } finally {
    restore()
    playing = null
  }
}

/** What a Pokémon's gender changes. */
const GENDERED = new Set(['attract', 'captivate', 'cutecharm', 'rivalry'])
/** Each one's gender, to choose when something in the battle hangs on it: a set doesn't say it. */
function genderOf(teams: Teams, ref: MonRef, set: SimSet, chosen: Record<string, string>): string {
  const { gender, genderRatio } = Dex.species.get(set.species)
  if (gender) return gender
  const likely = genderRatio.F > genderRatio.M ? 'F' : 'M'
  const all = SIDES.flatMap((id) => teams[id])
  if (!all.some((s) => GENDERED.has(s.ability) || s.moves.some((m) => GENDERED.has(m)))) return likely
  const key = `gender|${ref}`
  const options = (['M', 'F'] as const).map((g) => ({ value: g, p: genderRatio[g] }))
  const value = chosen[key] ?? (playing!.draw ? byChance(options, playing!.draw(key)) : likely)
  playing!.rolls.push({ at: 0, key, kind: 'gender', source: ref, options, value, set: key in chosen })
  return value
}

/** What the hazards a Pokémon came in on took, which the damage calculator counts and the HP it shows doesn't yet: by
 * Showdown's own (its types, Heavy-Duty Boots, grounded), down to 1 HP at most, the battle about to start. */
function enterHazards(b: Battle, lead: SimPokemon) {
  if (lead.ability === 'magicguard') return
  const deal = b.damage
  try {
    for (const id of ['stealthrock', 'spikes']) {
      const state = lead.side.sideConditions[id]
      if (!state) continue
      b.damage = (amount) => {
        lead.sethp(Math.max(1, lead.hp - Math.max(1, Math.floor(amount))))
        b.add('-damage', lead, lead.getHealth, `[from] ${id}`)
        return amount
      }
      b.singleEvent('SwitchIn', b.dex.conditions.get(id), state, lead)
    }
  } finally {
    b.damage = deal
  }
}

/** Puts the battle as `begin` says, the leads in: what their coming in did (Intimidate, a weather) gives way to it. */
function applyBegin(b: Battle, { weather, terrain, field, sides }: Begin) {
  const any = b.sides[0]!.active[0]!
  if (weather) b.field.setWeather(weather, any)
  if (terrain) b.field.setTerrain(terrain, any)
  for (const id of field ?? []) b.field.addPseudoWeather(id, any)
  for (const [i, id] of SIDES.entries()) {
    const at = sides[id]
    const lead = b.sides[i]!.active[0]!
    if (!at) continue
    for (const c of at.conditions ?? []) b.sides[i]!.addSideCondition(c, lead)
    if (at.boosts) lead.setBoost(at.boosts)
    if (at.status) lead.setStatus(at.status, null, null, true)
    if (at.hp !== undefined && at.hp < 100) {
      lead.sethp(Math.max(1, Math.round((lead.maxhp * at.hp) / 100)))
      b.add('-sethp', lead, lead.getHealth)
    }
    enterHazards(b, lead)
  }
}

/** Stands in the second place of a side of one Pokémon, already fainted: Showdown's doubles count on two a side. Its
 * place in the team is past any real one's, and it's never shown. */
const STAND_IN: SimSet = {
  species: 'magikarp',
  item: '',
  ability: 'swiftswim',
  nature: '',
  moves: ['splash'],
  points: [],
}
const STAND_IN_AT = 9
const standIn = (ref: MonRef | undefined) => !!ref?.endsWith(`:${STAND_IN_AT}`)
const filled = (sets: readonly SimSet[]) => [
  ...sets.map((set, i) => ({ set, i })),
  ...(sets.length < 2 ? [{ set: STAND_IN, i: STAND_IN_AT }] : []),
]

function playStart(teams: Teams, begin: Begin | null, chosen: Record<string, string>, luck?: number): Played {
  const b = new Battle({ formatid: FORMAT, seed: [1, 2, 3, 4] })
  const { rolls, events, after, views, state } = record(b, chosen, drawOf(seed, 0, luck), () => {
    for (const id of SIDES)
      b.setPlayer(id, {
        name: id,
        team: filled(teams[id]).map(({ set: s, i }) => ({
          name: String(i),
          species: s.species,
          gender: genderOf(teams, `${id}:${i}`, s, chosen),
          item: s.item,
          ability: s.ability,
          nature: s.nature || 'Serious',
          moves: s.moves,
          level: 50,
          evs: Object.fromEntries(STAT_IDS.map((stat, k) => [stat, s.points[k] ?? 0])),
          ivs: Object.fromEntries(STAT_IDS.map((stat) => [stat, 31])),
        })),
      })
    unmask(b.sides[0]!.pokemon[0]!)
    for (const side of b.sides)
      for (const p of side.pokemon) {
        if (!standIn(refOf(p))) continue
        p.hp = 0
        p.fainted = true
      }
    for (const id of SIDES)
      if (
        !b.choose(
          id,
          `team ${filled(teams[id])
            .map((_, i) => i + 1)
            .join('')}`,
        )
      )
        throw new Error(errorOf(b, id))
    // Counted again as the battle starts: the stand-in isn't one left.
    for (const side of b.sides) if (side.pokemon.some((p) => standIn(refOf(p)))) side.pokemonLeft--
    if (begin) {
      playing!.given = b.log.length
      applyBegin(b, begin)
    }
  })
  return { step: { turn: 0, kind: 'start', actions: null, chosen, luck, rolls, events, after }, chosen, state, views }
}

let unmasked = false
/** The log names one under Illusion as who it looks like, for the players it's to fool; here both sides are known, and
 * what it does would be told of another. So it's named as itself, in every battle: it's its class's own. */
function unmask(p: SimPokemon) {
  if (unmasked) return
  unmasked = true
  const kind = Object.getPrototypeOf(p) as { toString(): string }
  const named = kind.toString
  kind.toString = function (this: SimPokemon) {
    const { illusion } = this
    this.illusion = null
    try {
      return named.call(this)
    } finally {
      this.illusion = illusion
    }
  }
}

const errorOf = (b: Battle, id: SideId) => b.sides[id === 'p1' ? 0 : 1]!.choice.error || 'Invalid choice'

function choose(b: Battle, actions: Actions) {
  const waiting = SIDES.filter((id) => askOf(b)!.sides[id].slots.some((s) => s.kind !== 'none'))
  // Both read before either is made: the second one plays the turn.
  const choices = waiting.map((id) => [id, choiceOf(b, id, actions[id])] as const)
  for (const [id, choice] of choices) if (!b.choose(id, choice)) throw new Error(errorOf(b, id))
}

/** Plays a step, the battle's `at`th when its rolls are at random (`luck`). */
function playStep(before: string, actions: Actions, chosen: Record<string, string>, at = 0, luck?: number): Played {
  const b = State.deserializeBattle(before)
  b.restart(() => {})
  const { turn } = b
  const kind = b.requestState === 'switch' ? 'switch' : 'move'
  const { rolls, events, after, views, state } = record(b, chosen, drawOf(seed, at, luck), () => {
    choose(b, actions)
  })
  return { step: { turn, kind, actions, chosen, luck, rolls, events, after }, chosen, state, views }
}

function session(dropped = 0): Session {
  const last = played.at(-1)
  return {
    steps: played.map((p) => p.step),
    ask: last ? fullAsk(State.deserializeBattle(last.state)) : null,
    dropped,
  }
}

const framesOf = (step: number) => ({ frames: { step, views: played[step]!.views } })

/** The steps after `from`, with the choices they had, while those can still be made. */
function playOn(from: Played[], steps: readonly Pick<Step, 'actions' | 'chosen' | 'luck'>[]): Played[] {
  const out = [...from]
  for (const { actions, chosen, luck } of steps) {
    try {
      out.push(playStep(out.at(-1)!.state, actions!, chosen, out.length, luck))
    } catch {
      break
    }
  }
  return out
}

/** Does what the page asks and returns the battle as it stands. A choice that can't be made throws, changing nothing. */
export function run(command: Command): Session {
  switch (command.do) {
    case 'load': {
      const { script } = command
      const [first, ...rest] = script.steps
      const was = seed
      seed = script.seed
      let next: Played[]
      try {
        next = playOn([playStart(script.teams, script.begin, first?.chosen ?? {}, first?.luck)], rest)
      } catch (e) {
        // The battle there stays, with its own.
        seed = was
        throw e
      }
      teams = script.teams
      begin = script.begin
      played = next
      // Only a battle just started is played out; one opened is where it was left.
      return { ...session(1 + rest.length - next.length), ...(next.length === 1 && framesOf(0)) }
    }
    case 'play': {
      played = [
        ...played,
        playStep(played.at(-1)!.state, command.actions, command.chosen ?? {}, played.length, command.luck),
      ]
      return { ...session(), ...framesOf(played.length - 1) }
    }
    case 'reroll': {
      const at = played.length - 1
      const { actions, chosen, luck = 0 } = played[at]!.step
      if (!at) return session()
      played = [...played.slice(0, at), playStep(played[at - 1]!.state, actions!, chosen, at, luck + 1)]
      return { ...session(), ...framesOf(at) }
    }
    case 'watch':
      return { ...session(), ...framesOf(command.step) }
    case 'back': {
      played = played.slice(0, Math.max(1, command.steps))
      return session()
    }
    case 'roll': {
      const at = played[command.step]!
      const chosen = { ...at.chosen }
      if (command.value === null) delete chosen[command.key]
      else chosen[command.key] = command.value
      const before = played.slice(0, command.step)
      const changed = before.length
        ? playStep(before.at(-1)!.state, at.step.actions!, chosen, command.step, at.step.luck)
        : playStart(teams!, begin, chosen, at.step.luck)
      const again = playOn(
        [...before, changed],
        played.slice(command.step + 1).map((p) => p.step),
      )
      const dropped = played.length - again.length
      played = again
      return session(dropped)
    }
  }
}

/** The rest of a turn one left partway through (Parting Shot): the first on its bench comes in, and it goes on. Past the
 * turn's end, those coming in are the next one's. Whether any did. */
function playOut(b: Battle): boolean {
  let cameIn = false
  while (!b.ended && b.requestState === 'switch' && b.queue.list.some((a) => a.choice === 'residual')) {
    cameIn = true
    const { sides } = askOf(b)!
    const first = (id: SideId) => {
      const bench = [...sides[id].bench]
      return sides[id].slots.map((s): Action => {
        const to = s.kind === 'switch' ? bench.shift() : undefined
        return to ? { do: 'switch', to } : { do: 'pass' }
      })
    }
    choose(b, { p1: first('p1'), p2: first('p2') })
  }
  return cameIn
}

/** One's move as it comes to be made in the turn as chosen, the rest going as they most likely would: null when it never gets to
 * act. `before` has the HP of those out by then. */
function actInTurn(
  state: string,
  actions: Actions,
  chosen: Record<string, string>,
  ref: MonRef,
  damage: number,
): (Tried & { before: Map<MonRef, SimPokemon['hp']> }) | null {
  const b = State.deserializeBattle(state)
  b.restart(() => {})
  const strikes: Tried['strikes'] = new Map()
  let made: (Tried & { before: Map<MonRef, number> }) | null = null
  const done = new Error('Done')
  const run = b.runAction
  b.runAction = (action) => {
    const p = action.pokemon
    if (action.choice !== 'move' || !p || refOf(p) !== ref) return run.call(b, action)
    const out = b.sides.flatMap((s) => s.active).filter((x): x is SimPokemon => !!x && !x.fainted && !standIn(refOf(x)))
    const before = new Map(out.map((x) => [refOf(x), x.hp]))
    for (const x of out) {
      const take = x.damage
      if (x !== p)
        x.damage = (n, source, effect) => {
          if (source === p && effect?.effectType === 'Move')
            strikes.set(refOf(x), [...(strikes.get(refOf(x)) ?? []), n])
          return take.call(x, n, source, effect)
        }
    }
    const { move, targetLoc } = action as { move?: { id: string }; targetLoc?: number }
    const aimed = targetLoc ? p.getAtLoc(targetLoc) : null
    const already = alreadySo(b, p, b.dex.getActiveMove(move?.id ?? ''), out)
    const from = b.log.length
    run.call(b, action)
    made = {
      before,
      ...(aimed && { aimed: refOf(aimed) }),
      strikes,
      fainted: new Set(out.filter((x) => !x.hp).map(refOf)),
      hp: new Map(out.map((x) => [refOf(x), x.hp])),
      events: readLog(
        b.log.slice(from),
        (x) => `${x.slice(0, 2)}:${Number(x.split(': ')[1])}` as MonRef,
        new Map(before),
      ).events,
      worked: true,
      already,
    }
    // What comes after doesn't matter.
    throw done
  }
  playing = { chosen, rolls: [], counts: new Map(), tied: new Map(), trial: { roll: damage, mon: ref } }
  try {
    choose(b, actions)
    playOut(b)
  } catch (e) {
    if (e !== done) throw e
  } finally {
    playing = null
  }
  return made
}

/** What one's move does in the turn as chosen: Protect, Follow Me, Helping Hand, a flinch and who's left by then counted. */
function doneInTurn(state: string, actions: Actions, chosen: Record<string, string>, ref: MonRef): Done | undefined {
  const made = new Map<number, Tried>()
  const most = actInTurn(state, actions, chosen, ref, 0)
  if (!most) return undefined
  made.set(0, most)
  const at = (roll: number) => {
    if (!made.has(roll)) made.set(roll, actInTurn(state, actions, chosen, ref, roll) ?? most)
    return made.get(roll)!
  }
  const cant = most.events.find((e) => e.type === 'cant' && e.who === ref)
  const move = most.events.find((e) => e.type === 'move' && e.who === ref)
  if (!move) return { on: [], targets: [], ...(cant && { cant: cant.id }) }
  const b = State.deserializeBattle(state)
  const max = new Map(b.sides.flatMap((s) => s.pokemon).map((x) => [refOf(x), x.maxhp]))
  const { category, target: kind = '' } = b.dex.getActiveMove(move.id!)
  const others = [...most.before.keys()].filter((x) => x !== ref)
  const own = (x: MonRef) => x.slice(0, 2) === ref.slice(0, 2)
  const aimed = kind.startsWith('allAdjacent')
    ? others.filter((x) => kind === 'allAdjacent' || !own(x))
    : AIMED.has(kind) && move.target && move.target !== ref
      ? [move.target]
      : []
  const targets = [...new Set([...aimed, ...most.strikes.keys()])]
  const on = targets.flatMap((target): Expected[] => {
    const hp = most.before.get(target)
    const whole = max.get(target)
    // Gone by then.
    if (hp === undefined || !whole) return [{ target, min: 0, max: 0, ko: 0, none: true }]
    const attacks = category !== 'Status'
    const hit = attacks && hitOn(at, target, hp, whole)
    if (hit) return [hit]
    const none = { target, min: 0, max: 0, ko: 0 }
    const about = most.events.filter((e) => e.who === target || e.target === target)
    if (
      about.some((e) => e.type === '-miss') &&
      !b.sides.some((s) => s.active.some((x) => x && refOf(x) === target && x.volatiles.twoturnmove))
    )
      return [{ ...none, none: true, missed: true }]
    const healed = most.hp.get(target)! - hp
    const { by, back, already } = stoppedBy(most, ref, target, move.id!)
    if (attacks && healed > 0 && !by) return [{ ...none, heals: (healed / whole) * 100 }]
    // Two turns to it: nothing this one.
    if (attacks && most.events.some((e) => e.type === '-prepare' && e.who === ref)) return []
    const failed = most.events.some((e) => e.type === '-fail' && (e.who === ref || e.who === target))
    const touched = about.some(
      (e) =>
        e.who === target &&
        (['-status', '-start', '-item', '-swapboost', '-singleturn'].includes(e.type) ||
          (/^-(un|set)?boost$/.test(e.type) && !!e.n && !e.from)),
    )
    if (
      attacks
        ? !most.events.some((e) => e.type === '-start' && e.id === move.id)
        : back || (!touched && (by || failed || about.some((e) => e.type === '-immune')))
    )
      return [{ ...none, none: true, by, back, already, ...(attacks && by && TAKERS.has(by) && { taken: true }) }]
    return []
  })
  const why = most.already.whole
    ? { already: most.already.whole }
    : most.aimed && stoppedBySub(most, most.aimed)
      ? { by: 'substitute' }
      : ((most.aimed && most.already.on.get(most.aimed)) ?? {})
  const fails = !targets.length && most.events.some((e) => e.type === '-fail' && e.who === ref)
  return { on, targets, move: move.id, ...(fails && { fails: why }) }
}

/** The order those out act in, the turn played as it most likely goes: from Showdown's own queue, so priority, Speed as it
 * changes on the way and who faints first are all counted. */
function orderOf(state: string, actions: Actions, chosen: Record<string, string>): Turn[] {
  const b = State.deserializeBattle(state)
  b.restart(() => {})
  const out = b.sides.flatMap((s) => s.active.filter((p) => p !== null && !p.fainted)) as SimPokemon[]
  const acted: { mon: MonRef; priority: number }[] = []
  const moving = new Set<MonRef>()
  const run = b.runAction
  b.runAction = (action) => {
    const p = action.pokemon
    // Its first: one told to go again (Instruct) has had its place.
    if (p && (action.choice === 'move' || action.choice === 'switch') && p.isActive && !p.fainted && out.includes(p)) {
      const mon = refOf(p)
      if (!acted.some((x) => x.mon === mon)) {
        const priority = action.choice === 'move' ? wholePriority(action.priority) : 0
        if (action.choice === 'move') moving.add(mon)
        acted.push({ mon, priority })
      }
    }
    return run.call(b, action)
  }
  playing = { chosen, rolls: [], counts: new Map(), tied: new Map() }
  try {
    choose(b, actions)
    playOut(b)
    const ties = playing.rolls.filter((r) => r.kind === 'tie').flatMap((r) => r.options.map((o) => o.value))
    return out.map((p) => {
      const mon = refOf(p)
      const at = acted.findIndex((x) => x.mon === mon)
      return {
        mon,
        place: at < 0 ? null : at + 1,
        fainted: at < 0 && p.fainted,
        priority: acted[at]?.priority ?? 0,
        tied: ties.includes(mon),
        ...(moving.has(mon) && { does: doneInTurn(state, actions, chosen, mon) }),
      }
    })
  } finally {
    playing = null
  }
}

/** The battle without what its log says, for one played over and over that nobody reads: as many lines, as Showdown finds a
 * move's by its place. The last one asked about is kept, the odds being asked for a few goes at a time. */
let bare: { of: string; state: string } | null = null
function withoutLog(state: string): string {
  if (bare?.of !== state) {
    const battle = JSON.parse(state) as { log: string[] }
    bare = { of: state, state: JSON.stringify({ ...battle, log: battle.log.map(() => '') }) }
  }
  return bare.state
}

/** A turn played to its end, with every roll but those chosen left to chance, or, without `chance`, at its likeliest: who
 * fainted, of those out as it began, and the rolls it made. */
function chanceTurn(
  state: string,
  actions: Actions,
  chosen: Record<string, string>,
  chance = true,
): { fainted: MonRef[]; cameIn: boolean; rolls: Rolled[] } {
  const b = State.deserializeBattle(state)
  b.restart(() => {})
  const out = b.sides.flatMap((s) => s.active.filter((p) => p !== null && !p.fainted)) as SimPokemon[]
  playing = { chosen, rolls: [], counts: new Map(), tied: new Map(), draw: chance ? Math.random : undefined }
  try {
    choose(b, actions)
    const cameIn = playOut(b)
    return { fainted: out.filter((p) => p.fainted).map(refOf), cameIn, rolls: playing.rolls }
  } finally {
    playing = null
  }
}

/** What holds one on at 1 HP. */
const HOLDERS = new Set(['focussash', 'focusband', 'sturdy', 'endure'])
/** What held on the one hit at a line of the log, said between the move and its damage. */
function heldBy(events: readonly LogEvent[], at: number): string | undefined {
  const { who, hp, before = 0 } = events[at]!
  if (hp !== 1 || before <= 1) return undefined
  for (let i = at - 1; i >= 0 && events[i]!.type !== 'move'; i--) {
    const { who: on, id } = events[i]!
    if (on === who && id && HOLDERS.has(id)) return id
  }
  return undefined
}
/** What each outcome of a damage roll would do: the turn played with it, and the hit read. Those that no longer come to a hit
 * (its target fainted before, by then) are left out. */
function damagesOf(state: string, actions: Actions, chosen: Record<string, string>, key: string) {
  const out: Record<string, Dealt> = {}
  const { options = [] } = playStep(state, actions, chosen).step.rolls.find((r) => r.key === key) ?? {}
  for (const { value } of options) {
    const { step } = playStep(state, actions, { ...chosen, [key]: value })
    const line = step.rolls.find((r) => r.key === key)?.line ?? -1
    const e = step.events[line]
    if (e?.type !== '-damage') continue
    // The log leaves out the whole HP of one that faints.
    const max = e.maxhp ?? step.after.mons.find((m) => m.ref === e.who)?.maxhp
    const hp = (e.before ?? 0) - (e.hp ?? 0)
    if (max) out[value] = { pct: (hp / max) * 100, hp, ko: !e.hp, by: heldBy(step.events, line) }
  }
  return out
}

/** The fewest of a go's outcomes that still have the turn come out as `plan`, the unlikeliest let go of first and each damage
 * roll no further from the middle than it needs; null when even all of them don't (chance the page isn't told of). */
function wayOf(
  state: string,
  actions: Actions,
  chosen: Record<string, string>,
  plan: readonly [MonRef, boolean][],
  go: Record<string, string>,
): Record<string, string> | null {
  const turn = (way: Record<string, string>) => chanceTurn(state, actions, { ...chosen, ...way }, false)
  const holds = (way: Record<string, string>) => {
    const { fainted } = turn(way)
    return plan.every(([mon, faints]) => fainted.includes(mon) === faints)
  }
  if (holds({})) return {}
  let way = go
  if (!holds(way)) return null
  const chance = new Map(turn(way).rolls.map((x) => [x.key, x.options.find((o) => o.value === x.value)?.p ?? 1]))
  // Damage rolls are all as likely: after the rest.
  const kinds = new Map(turn(way).rolls.map((x) => [x.key, x.kind]))
  const order = (key: string) => (kinds.get(key) === 'damage' ? 2 : (chance.get(key) ?? 0))
  for (const key of Object.keys(go).sort((x, y) => order(x) - order(y))) {
    const rest = Object.fromEntries(Object.entries(way).filter(([k]) => k !== key))
    if (key in chosen || holds(rest)) way = rest
  }
  for (const [key, value] of Object.entries(way)) {
    if (kinds.get(key) !== 'damage') continue
    const to = Number(value)
    const by = Math.sign(to - MIDDLE_ROLL)
    for (let v = MIDDLE_ROLL + by; v !== to; v += by)
      if (holds({ ...way, [key]: String(v) })) {
        way = { ...way, [key]: String(v) }
        break
      }
  }
  return way
}

/** A step played again up to a move's hit on one, the `nth` like it, a damage roll of its own set: what it deals, before a Focus Sash
 * or the HP left. */
function strikeAt(step: number, { source, target, move, key }: Roll, nth: number, value: string): number | null {
  const { actions, chosen, luck } = played[step]!.step
  const b = State.deserializeBattle(played[step - 1]!.state)
  b.restart(() => {})
  let dealt: number | null = null
  let seen = 0
  const done = new Error('Done')
  const at = (b as unknown as { actions: { modifyDamage(...args: unknown[]): unknown } }).actions
  const { modifyDamage } = at
  at.modifyDamage = function (...args) {
    const [, user, on, made] = args as [number, SimPokemon, SimPokemon, SimActiveMove]
    const n = Number(modifyDamage.apply(this, args))
    if (refOf(user) !== source || refOf(on) !== target || made.id !== move || seen++ < nth) return n
    dealt = n
    throw done
  }
  playing = {
    chosen: { ...chosen, [key]: value },
    rolls: [],
    counts: new Map(),
    tied: new Map(),
    draw: drawOf(seed, step, luck),
  }
  try {
    choose(b, actions!)
  } catch (e) {
    if (e !== done) throw e
  } finally {
    playing = null
  }
  return dealt
}

/** What the move behind a step's hit could have dealt to that one, and the battle it was made in. */
function struckAt(step: number, event: number): Struck | null {
  const { step: made, views } = played[step] ?? {}
  const e = made?.events[event]
  if (!made || !e?.who || e.type !== '-damage' || e.from) return null
  const { events, rolls } = made
  let from = event
  while (from >= 0 && events[from]!.minor) from--
  const { type, who: user, id: move } = events[from] ?? {}
  if (type !== 'move' || !user || !move) return null
  let to = from + 1
  while (to < events.length && events[to]!.minor) to++
  const alike = rolls.filter((r) => r.kind === 'damage' && r.source === user && r.target === e.who && r.move === move)
  const own = alike.filter((r) => !r.own && r.line > from && r.line < to)
  if (!own.length) return null
  const at = (r: Roll, value: number) => strikeAt(step, r, alike.indexOf(r), String(value))
  const most = own.map((r) => at(r, 0))
  const least = own.map((r) => at(r, 15))
  if ([...most, ...least].some((n) => n === null)) return null
  const [min, max] = [least, most].map((all) => all.reduce((sum: number, n) => sum + n!, 0)) as [number, number]
  const part = events.slice(from, to)
  const hp = part.find((x) => x.type === '-damage' && !x.from && x.who === e.who)?.before ?? 0
  const over = () => Array.from({ length: 16 }, (_, i) => at(own[0]!, i)!).filter((n) => n >= hp).length / 16
  return {
    user,
    target: e.who,
    move,
    view: views![from]!,
    hits: own.length,
    crit: part.filter((x) => x.type === '-crit' && x.who === e.who).length === own.length,
    helped: events.slice(0, from).some((x) => x.type === '-singleturn' && x.id === 'helpinghand' && x.who === user),
    min,
    max,
    hp,
    ...(min >= hp ? { ko: 1 } : max < hp ? { ko: 0 } : own.length === 1 && { ko: over() }),
  }
}

/** Answers about the turn to play, or one played, leaving the battle as it is. */
export function answer(question: Question): Answer {
  if (question.do === 'hit') return { hit: struckAt(question.step, question.event) }
  const { state } = played.at(-1)!
  if (question.do === 'expected') return { expected: expectedOf(state, question.mon, question.mega) }
  const { actions, chosen } = question
  if (question.do === 'rolls') return { rolls: playStep(state, actions, chosen).step.rolls }
  if (question.do === 'damages') return { damages: damagesOf(state, actions, chosen, question.key) }
  if (question.do === 'order') return { order: orderOf(state, actions, chosen) }
  if (question.do === 'way') return { way: wayOf(state, actions, chosen, question.plan, question.go) }
  const from = withoutLog(state)
  const goes = Array.from({ length: question.runs }, () => chanceTurn(from, actions, chosen))
  const kinds = new Map(goes.flatMap((g) => g.rolls).map((x) => [x.key, { ...x, line: 0, own: false }]))
  return {
    fainted: goes.map((g) => g.fainted),
    made: goes.map((g) => Object.fromEntries(g.rolls.map((x) => [x.key, x.value]))),
    kinds: [...kinds.values()],
    cameIn: goes.some((g) => g.cameIn),
  }
}
