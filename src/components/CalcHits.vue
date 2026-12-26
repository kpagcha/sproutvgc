<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { Check, Copy, Crosshair, Ellipsis, Plus, Trash2, Zap, Pencil } from '@lucide/vue'
import { move, pokemon, type MoveId } from '@/data/dex'
import { isSpread, MOVES } from '@/data/moves'
import { loadLearnsets, movesOf as learnsetOf } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { copy } from '@/lib/clipboard'
import {
  battlerOf,
  damaging,
  hit as calcHit,
  hpShown,
  statsOf,
  type Battlefield,
  type Fighter,
  type HitOptions,
} from '@/lib/damage'
import {
  canFollow,
  firstOn,
  inPercent,
  lostWith,
  onOwnHp,
  ownPct,
  withOwnHp,
  relinked,
  withoutHits,
  type Partner,
  type Saw,
} from '@/lib/damageReverse'
import HpBar from '@/components/HpBar.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import ResultBar from '@/components/ResultBar.vue'

// The inverse damage calc's "What you saw": the hits seen, in the order entered, each a row: who hit whom (yours the
// opponent, or the opponent yours), the move (one of the attacker's), whether it was a critical hit or, for a spread
// move, hit one target alone, what it did (the opponent's HP lost in whole percent, as the game shows it, or yours' in
// HP; or a knockout, survived, or a knockout on the second hit) and the defender's HP before it (its card's unless said:
// the opponent's in percent, yours' in HP); the same move as often as it was seen. Then which of the two moved first, with
// moves of the same priority. A row with no result yet counts for nothing (and isn't kept in the URL). Adding a hit
// and which moved first lead, over the hits; with none yet, a line saying what to add. Shown once both are picked.
// With the partners on the field added (`partners`: yours' and the opponent's), their hits on the opponent, its on
// them and which moved first against it too, as icons alone (a partner's hits seen ones, never a goal).
export interface HitDraft {
  by: 'a' | 'b'
  move: MoveId | null
  saw: Saw | null
  before?: number
  /** From what the hit above on the same Pokémon left (`HitSeen`'s `after`). */
  after?: true
  opts?: HitOptions
  /** Its number a goal, that or better for yours (`Saw`'s `bound`), kept while it has none or an outcome instead. */
  bound?: boolean
  /** The number it had before an outcome was picked, back once HP lost is again. */
  last?: number
  /** Against a partner on the field rather than yours (`HitSeen`'s `with`). */
  with?: Partner
}
const props = defineProps<{
  yours: Fighter
  theirs: Fighter
  /** The partners on the field, those picked: yours' (`c`) and the opponent's (`d`). */
  partners?: Partial<Record<Partner, Fighter>>
  /** The field, for a hit's calc line to copy. */
  field: Battlefield
  /** Something of yours is worked out: a hit added then has its number as a goal at first. */
  goal?: boolean
  /** What fits, its section: where the band at the screen's bottom leads once there's something to work out from. */
  results?: HTMLElement | null
  /** A part of the solver's panel rather than a panel of its own: no panel nor band. */
  bare?: boolean
}>()
const emit = defineEmits<{
  pickMove: [i: number]
  /** A Pokémon's HP on its card, set from the first hit on it, in percent. */
  hp: [k: Slot, hp: number]
  next: []
  added: []
  /** Its band at the screen's bottom tapped: down to what fits once there's something to work it out from, else to
   * the hits. */
  jump: [to: 'hits' | 'reverse']
}>()
const hits = defineModel<HitDraft[]>('hits', { required: true })
const first = defineModel<'a' | 'b' | null>('first', { default: null })
/** Which was seen moving first between each partner (`a`) and the opponent (`b`). */
const firsts = defineModel<Partial<Record<Partner, 'a' | 'b' | null>>>('firsts', { default: () => ({}) })

/** Each on the field: yours (`a`), the opponent (`b`), and the partners. */
type Slot = 'a' | 'b' | Partner
const fighterOf = (k: Slot): Fighter | undefined =>
  k === 'a' ? props.yours : k === 'b' ? props.theirs : props.partners?.[k]
const idOf = (k: Slot) => {
  const f = fighterOf(k)
  return f ? battlerOf(f) : null
}
/** The partners picked, yours' first. */
const partnerKeys = computed(() => (['c', 'd'] as const).filter((k) => !!idOf(k)))
/** The other end of the opponent's hits and orders: yours, then the partners. */
const others = computed((): ('a' | Partner)[] => ['a', ...partnerKeys.value])
const name = (k: Slot) =>
  t(k === 'a' ? 'calc.yours' : k === 'b' ? 'calc.theirs' : k === 'c' ? 'calc.partner.c' : 'calc.partner.d')
/** A hit's attacker and defender: the other (yours or the partner it's with) and the opponent. */
const attackerOf = (h: { by: 'a' | 'b'; with?: Partner }): Slot => (h.by === 'a' ? (h.with ?? 'a') : 'b')
const defenderOf = (h: { by: 'a' | 'b'; with?: Partner }): Slot => (h.by === 'a' ? 'b' : (h.with ?? 'a'))
/** Whose side a slot is on, for its color: yours and your partner, or the opponent and its. */
const toneOf = (k: Slot) => (k === 'a' || k === 'c' ? 'yours' : 'opponent')
/** The attacker's damaging moves, from its set. */
const movesOf = (k: Slot) =>
  (fighterOf(k)?.member.moves ?? []).filter((mv, i, all): mv is MoveId => damaging(mv) && all.indexOf(mv) === i)
// Every damaging move each learns, so a hit's move needn't be in its set (one or two entered, or none).
const learnsets = shallowRef<Awaited<ReturnType<typeof loadLearnsets>> | null>(null)
void loadLearnsets().then((l) => (learnsets.value = l))
const learns = (k: Slot) => {
  const id = idOf(k)
  return !!id && !!learnsets.value && learnsetOf(learnsets.value, id).some((mv) => damaging(mv))
}
/** A move to start a hit with: its set's first, else none (picked from the list). */
const canAdd = (k: Slot) => !!movesOf(k).length || learns(k)
/** The ways to add a hit: yours on the opponent and its on yours, then each partner's the same way. */
const adds = computed(() =>
  others.value.flatMap((o) => {
    const w = o === 'a' ? undefined : o
    return [
      { by: 'a' as const, with: w },
      { by: 'b' as const, with: w },
    ]
  }),
)
const addLabel = (x: { by: 'a' | 'b'; with?: Partner }) =>
  t('calc.hits.who', { from: name(attackerOf(x)), to: name(defenderOf(x)) })
const maxHpOf = (k: Slot) => statsOf(fighterOf(k) ?? props.yours)?.hp ?? 0

const patch = (i: number, p: Partial<HitDraft>) =>
  (hits.value = relinked(hits.value.map((h, j) => (j === i ? { ...h, ...p } : h))))
const remove = (i: number) => (hits.value = withoutHits(hits.value, (_, j) => j === i))
/** A hit added: after the one above on the same Pokémon where it can be, what's seen being in order; from full HP with
 * something of yours worked out, outcomes wanted being often apart. */
function add(by: 'a' | 'b', w?: Partner) {
  hits.value = relinked<HitDraft>([
    ...hits.value,
    {
      by,
      move: movesOf(attackerOf({ by, with: w }))[0] ?? null,
      saw: null,
      ...(!props.goal && { after: true as const }),
      // A goal is yours' alone: a partner's hits are seen ones.
      ...(props.goal && !w && { bound: true }),
      ...(w && { with: w }),
    },
  ])
  emit('added')
}
function setOpt(i: number, key: 'crit' | 'single', on: boolean) {
  const opts = { ...hits.value[i]!.opts, [key]: on || undefined }
  patch(i, { opts: Object.values(opts).some(Boolean) ? opts : undefined })
}
/** The number typed: the opponent's side's HP lost in percent, or yours' side's in HP; cleared, no result. */
function typed(i: number, e: Event) {
  const el = e.target as HTMLInputElement
  const h = hits.value[i]!
  if (el.value === '') return patch(i, { saw: null, last: undefined })
  const v = Math.round(Number(el.value))
  if (!Number.isFinite(v)) return
  patch(i, { saw: numberSaw(h, Math.min(lostMax(h), Math.max(0, v))) })
}
/** A number it did: the opponent's side's percent or yours' side's HP, a goal while the hit's is. */
const numberSaw = (h: HitDraft, n: number): Saw => ({
  kind: inPercent(h) ? 'pct' : 'hp',
  n,
  ...(h.bound && { bound: true }),
})
/** Its number a goal or what was seen, toggled; its number following. */
function toggleBound(i: number) {
  const h = hits.value[i]!
  const bound = !h.bound
  const saw = h.saw && 'n' in h.saw ? numberSaw({ ...h, bound }, h.saw.n) : h.saw
  patch(i, { bound: bound || undefined, saw })
}
/** The defender's HP before it; cleared, its card's. */
function typedBefore(i: number, e: Event) {
  const el = e.target as HTMLInputElement
  const h = hits.value[i]!
  const max = maxOf(h)
  const v = Math.round(Number(el.value))
  const n = el.value === '' || !Number.isFinite(v) ? startOf(i) : Math.min(max, Math.max(1, v))
  el.value = String(n)
  setBefore(i, n)
}
/** The defender's HP out of: the opponent's side's in whole percent, so out of 100; yours' side's in HP. */
const maxOf = (h: HitDraft) => (inPercent(h) ? 100 : maxHpOf(defenderOf(h)) || 1)
/** Its HP before it, in percent, for the bar. */
/** The hits with the HP each has as they land, as a battle goes. */
const battle = computed(() => withOwnHp(hits.value, fighterOf, props.field))
/** The defender's HP where a hit on it starts unless said, in the hit's terms: its card's, less what its own attacks took
 * off it before the first hit on it. */
function startOf(i: number) {
  const h = battle.value[i]!
  const f = fighterOf(defenderOf(h))
  const max = maxOf(h)
  const pct = ownPct(h.after ? undefined : h.worn, f?.hp ?? 100, max, f?.member.item ?? null)
  return inPercent(h) ? hpShown(pct) : Math.max(1, Math.round((max * pct) / 100))
}
const beforeOf = (h: HitDraft, i: number) => Math.min(maxOf(h), h.before ?? startOf(i))
const beforePct = (h: HitDraft, i: number) => (beforeOf(h, i) / maxOf(h)) * 100
/** Its HP before it set: the first hit on a Pokémon's its card's, the two one (what its own attacks took before it put
 * back); a later one's its own. */
function setBefore(i: number, n: number) {
  const h = battle.value[i]!
  if (n === startOf(i)) return patch(i, { before: undefined })
  if (!firstOn(hits.value, i)) return patch(i, { before: n })
  const max = maxOf(h)
  const card = n + lostWith(h.worn, max, fighterOf(defenderOf(h))?.member.item ?? null)
  emit('hp', defenderOf(h), Math.min(100, Math.max(0.01, (card / max) * 100)))
}
/** Each hit's attacker's HP as it hits, where the hits above or its card have it under full and its damage hangs on it:
 * "at 55% HP". */
const ownHps = computed(() =>
  battle.value.map((h) => {
    const k = attackerOf(h)
    const f = fighterOf(k)
    if (!f || !h.move || !onOwnHp(h.move, f)) return null
    const max = statsOf(f)?.hp ?? 1
    const hp = ownPct(h.own, f.hp, k === 'b' || k === 'd' ? 100 : max, f.member.item)
    if (hp >= 100) return null
    return k === 'b' || k === 'd'
      ? t('calc.hits.ownPct', { n: hpShown(hp) })
      : t('calc.hits.ownHp', { n: Math.max(1, Math.round((max * hp) / 100)), max })
  }),
)
/** From the HP the hit above left, or from an HP of its own (its card's at first). */
function setAfter(i: number, after: boolean) {
  if (!!hits.value[i]!.after !== after) patch(i, { after: after || undefined, before: undefined })
}
/** The bar moved: its HP points (whole percent, or yours' side's HP). */
function slid(i: number, pct: number) {
  const max = maxOf(hits.value[i]!)
  setBefore(i, Math.min(max, Math.max(1, Math.round((max * pct) / 100))))
}
/** Stepped by one (with Shift, a tenth of its HP): the HP lost, from none set starting at the step up. */
function stepLost(i: number, d: 1 | -1, e: MouseEvent) {
  const h = hits.value[i]!
  const max = lostMax(h)
  const by = e.shiftKey ? Math.max(1, Math.round(max / 10)) : 1
  const now = numberOf(h)
  if (now === '' && d < 0) return
  const n = Math.min(max, Math.max(0, (now || 0) + d * by))
  patch(i, { saw: numberSaw(h, n) })
}
const lostMax = (h: HitDraft) => (inPercent(h) ? 100 : maxHpOf(defenderOf(h)) || 9999)
/** The defender's HP before it, read out: the opponent's or yours, or a partner's. */
const beforeLabel = (h: HitDraft) =>
  t(
    h.by === 'a'
      ? 'calc.hits.beforePct'
      : !h.with
        ? 'calc.hits.beforeHp'
        : inPercent(h)
          ? 'calc.hits.beforeItsPct'
          : 'calc.hits.beforeIts',
  )
const OUTCOMES = ['ko', 'two', 'lived'] as const
/** An outcome picked, its number kept aside; picked again, back to the HP lost. */
function outcome(i: number, k: (typeof OUTCOMES)[number]) {
  const h = hits.value[i]!
  if (h.saw?.kind === k) return pickLost(i)
  patch(i, { saw: { kind: k }, last: h.saw && 'n' in h.saw ? h.saw.n : h.last })
}
/** The HP lost picked, with the number it had, if any. */
function pickLost(i: number) {
  const h = hits.value[i]!
  if (byOutcome(h)) patch(i, { saw: h.last === undefined ? null : numberSaw(h, h.last), last: undefined })
}
/** Its HP lost picked by its button: on to its number. */
function toLost(i: number, e: MouseEvent) {
  const input = (e.currentTarget as HTMLElement).closest('.saw')?.querySelector<HTMLInputElement>('.num-in')
  pickLost(i)
  input?.focus()
}
/** Whether what it did is an outcome, not the HP lost. */
const byOutcome = (h: HitDraft) => !!h.saw && !('n' in h.saw)
/** Its number, kept while an outcome is picked. */
const numberOf = (h: HitDraft) => (h.saw && 'n' in h.saw ? h.saw.n : (h.last ?? ''))
/** What its number is: a goal's at least or at most, or exactly what was seen. */
const signOf = (h: HitDraft) => (!h.bound ? '=' : h.by === 'a' ? '≥' : '≤')
/** Which moved first between one and the opponent: yours' the `first` model, a partner's its own. */
const firstOf = (o: 'a' | Partner) => (o === 'a' ? first.value : (firsts.value[o] ?? null))
function setFirst(o: 'a' | Partner, k: 'a' | 'b') {
  const now = firstOf(o) === k ? null : k
  if (o === 'a') first.value = now
  else firsts.value = { ...firsts.value, [o]: now }
}
/** A hit with its move and what it did, or which moved first: something to work out from. */
const said = computed(
  () => !!first.value || partnerKeys.value.some((k) => !!firsts.value[k]) || hits.value.some((h) => h.move && h.saw),
)

// What was seen in short at the bottom of the screen while what it leads to is below (`ResultBar`): each hit with its
// move and what it did, and which moved first; with nothing yet, what to add. Tapped, down to what fits once there's
// something to work it out from (shown while that's below), else to the hits (while they are).
const root = useTemplateRef<HTMLElement>('root')
/** Its name, as the steps': outcomes wanted while something of yours is worked out, else hits seen. */
const title = computed(() => t(props.goal ? 'calc.steps.outcomes' : 'calc.steps.hits'))
const barTarget = computed(() => (said.value ? props.results : root.value))
const barHits = computed(() => hits.value.filter((h) => h.move && h.saw))
const barFirsts = computed(() =>
  others.value.flatMap((o) => {
    const k = firstOf(o)
    return k ? [{ o, k: k === 'a' ? o : ('b' as Slot) }] : []
  }),
)
/** What a hit did, in short: its number (a goal's "at least" or "at most" as ≥ and ≤), or its outcome. */
function sawText(h: HitDraft) {
  const saw = h.saw!
  if (!('n' in saw)) return t(`calc.hits.outcome.${saw.kind}`)
  const n = saw.kind === 'pct' ? `${saw.n}%` : `${saw.n} HP`
  return saw.bound ? `${h.by === 'a' ? '≥' : '≤'}${n}` : n
}
const spread = (mv: MoveId | null) => !!mv && !!MOVES[mv] && isSpread(MOVES[mv])
/** A hit's line as Smogon's calc writes it ("32+ Atk Excadrill High Horsepower vs. …"), with the two as set now,
 * copied; the row copied last marked a moment. */
const copiedAt = shallowRef<number | null>(null)
let copiedTimer = 0
async function copyLine(i: number) {
  const h = hits.value[i]!
  const a = fighterOf(attackerOf(h))
  const d = fighterOf(defenderOf(h))
  if (!h.move || !a || !d) return
  const line = calcHit(a, d, h.move, props.field, h.opts)?.desc
  if (!line || !(await copy(line))) return
  copiedAt.value = i
  clearTimeout(copiedTimer)
  copiedTimer = window.setTimeout(() => (copiedAt.value = null), 1500)
}
</script>

<template>
  <section ref="root" class="hits" :class="{ panel: !bare, banded: !bare, bare }">
    <ResultBar
      name="damageSolver"
      :target="barTarget"
      :shown="!!idOf('a') && !!idOf('b')"
      :label="said ? t('calc.reverse.title') : title"
      :go="() => emit('jump', said ? 'reverse' : 'hits')"
    >
      <span v-if="!said" class="cut muted">{{ t('calc.bar.addHit') }}</span>
      <template v-else>
        <!-- Each a chip in its attacker's side's color: the two, the move, what it did. -->
        <span v-for="(h, i) in barHits" :key="i" class="bar-item" :class="toneOf(attackerOf(h))"
          ><span class="bar-who"
            ><PokemonIcon :id="idOf(attackerOf(h))!" :scale="0.75" /><span class="bar-arrow" aria-hidden="true">→</span
            ><PokemonIcon :id="idOf(defenderOf(h))!" :scale="0.75" /></span
          ><span class="bar-move">{{ refName(move(h.move!)) }}</span
          ><b>{{ sawText(h) }}</b></span
        >
        <span v-for="f in barFirsts" :key="f.o" class="bar-item" :class="toneOf(f.k)"
          ><span class="bar-who"><PokemonIcon :id="idOf(f.k)!" :scale="0.75" /></span
          >{{ t('calc.reverse.first') }}</span
        >
      </template>
    </ResultBar>
    <h2 v-if="!bare" class="band">{{ title }}</h2>
    <!-- A part of the solver's panel: headed as the question over it is. -->
    <h3 v-else class="solver-strip"><span class="step-n">3</span>{{ title }}</h3>
    <div class="controls">
      <!-- A hit added, yours on the opponent or its on yours; with partners on the field, theirs too, as icons alone. -->
      <span class="adds" :class="{ needed: !hits.length }">
        <button
          v-for="x in adds"
          :key="`${x.by}${x.with ?? ''}`"
          v-tip="x.with ? addLabel(x) : undefined"
          type="button"
          class="btn add"
          :class="toneOf(attackerOf(x))"
          :disabled="!canAdd(attackerOf(x))"
          :aria-label="x.with ? addLabel(x) : undefined"
          @click="add(x.by, x.with)"
        >
          <Plus :size="14" aria-hidden="true" /><PokemonIcon :id="idOf(attackerOf(x))!" /><span class="to">→</span
          ><PokemonIcon :id="idOf(defenderOf(x))!" /><span v-if="!x.with">{{
            t(x.by === 'a' ? 'calc.hits.addYours' : 'calc.hits.addTheirs')
          }}</span>
        </button>
      </span>
      <!-- Which moved first, the two joined, named; tapped again, not seen. With partners, a pair each against the
           opponent, as icons alone. -->
      <span class="first" role="group" :aria-label="t('calc.reverse.first')">
        <span class="muted about">{{ t('calc.reverse.first') }}</span>
        <span v-for="o in others" :key="o" class="pair">
          <button
            v-for="k in ['a', 'b'] as const"
            :key="k"
            type="button"
            class="btn choice"
            :class="[toneOf(k === 'a' ? o : 'b'), { on: firstOf(o) === k }]"
            :aria-pressed="firstOf(o) === k"
            :aria-label="name(k === 'a' ? o : 'b')"
            @click="setFirst(o, k)"
          >
            <PokemonIcon :id="idOf(k === 'a' ? o : 'b')!" />
            <span v-if="!partnerKeys.length">{{ refName(pokemon(idOf(k === 'a' ? o : 'b')!)) }}</span>
          </button>
        </span>
      </span>
    </div>
    <ol v-if="hits.length" class="hit-list">
      <li v-for="(h, i) in hits" :key="i" class="hit" :class="toneOf(attackerOf(h))">
        <!-- Who hit whom, as their icons. -->
        <span class="who" role="img" :aria-label="addLabel(h)">
          <PokemonIcon :id="idOf(attackerOf(h))!" /><span class="to">→</span><PokemonIcon :id="idOf(defenderOf(h))!" />
        </span>
        <span class="what">
          <!-- Its move: a field opening the drawer's move list, searched and filtered as the team builder's. -->
          <button
            type="button"
            class="move"
            :class="{ empty: !h.move, needed: !h.move }"
            :aria-label="`${t('calc.hits.move')}: ${h.move ? refName(move(h.move)) : t('calc.pickMove')}`"
            @click="emit('pickMove', i)"
          >
            <span class="move-name">{{ h.move ? refName(move(h.move)) : t('calc.pickMove') }}</span>
            <Pencil :size="12" class="caret" aria-hidden="true" />
          </button>
          <span class="mods">
            <button
              v-tip="t('calc.crit')"
              type="button"
              class="btn mod"
              :class="{ on: h.opts?.crit }"
              :aria-pressed="!!h.opts?.crit"
              :aria-label="t('calc.crit')"
              @click="setOpt(i, 'crit', !h.opts?.crit)"
            >
              <Zap :size="14" aria-hidden="true" />
            </button>
            <button
              v-if="spread(h.move)"
              v-tip="t('calc.singleTip')"
              type="button"
              class="btn mod"
              :class="{ on: h.opts?.single }"
              :aria-pressed="!!h.opts?.single"
              :aria-label="t('calc.single')"
              @click="setOpt(i, 'single', !h.opts?.single)"
            >
              <Crosshair :size="14" aria-hidden="true" />
            </button>
          </span>
        </span>
        <!-- What it did: the HP lost or one of the outcomes, joined, one always picked, then the number lost, faint
             while an outcome is. Until there's a number or an outcome, their outline pulses, softly, in the warning's
             color. -->
        <span class="saw" :class="{ needed: !h.saw }">
          <span class="choices" role="group" :aria-label="t('calc.hits.saw')">
            <button
              type="button"
              class="seg"
              :class="{ on: !byOutcome(h) }"
              :aria-pressed="!byOutcome(h)"
              @click="toLost(i, $event)"
            >
              {{ t('calc.hits.hpLost') }}
            </button>
            <button
              v-for="k in OUTCOMES"
              :key="k"
              type="button"
              class="seg"
              :class="{ on: h.saw?.kind === k }"
              :aria-pressed="h.saw?.kind === k"
              @click="outcome(i, k)"
            >
              {{ t(`calc.hits.outcome.${k}`) }}
            </button>
          </span>
          <span class="lost" :class="{ unused: byOutcome(h) }">
            <!-- Exactly as seen, or a goal: at least that lost from the opponent, at most from yours; a partner's hits
                 seen alone, their sign no button. -->
            <span v-if="h.with" class="sign" aria-hidden="true">=</span>
            <button
              v-else
              v-tip="t(h.bound ? `calc.hits.bound.${h.by}` : `calc.hits.exact.${h.by}`)"
              type="button"
              class="sign"
              :aria-pressed="!!h.bound"
              :aria-label="t(`calc.hits.bound.${h.by}`)"
              @click="toggleBound(i)"
            >
              {{ signOf(h) }}
            </button>
            <button
              type="button"
              class="step"
              tabindex="-1"
              :disabled="numberOf(h) === '' || numberOf(h) === 0"
              :aria-label="t('calc.hits.less')"
              @click="stepLost(i, -1, $event)"
            >
              −
            </button>
            <input
              class="num-in"
              type="number"
              inputmode="numeric"
              min="0"
              :max="lostMax(h)"
              :value="numberOf(h)"
              placeholder="–"
              :aria-label="t(inPercent(h) ? 'calc.hits.pctLost' : 'calc.hits.hpLost')"
              @input="typed(i, $event)"
            />
            <button
              type="button"
              class="step"
              tabindex="-1"
              :disabled="numberOf(h) === lostMax(h)"
              :aria-label="t('calc.hits.more')"
              @click="stepLost(i, 1, $event)"
            >
              +
            </button>
            <span class="unit" aria-hidden="true">{{ inPercent(h) ? '%' : t('calc.hits.hp') }}</span>
          </span>
        </span>
        <!-- The defender's HP before it: its card's unless said. With a hit above on it, a choice after it: from the HP that one
             left, the bar then faint and saying so, or from an HP of its own. The bar stays either way, so nothing moves. -->
        <span class="before">
          <span class="muted from">{{ t('calc.hits.from') }} {{ t('calc.hits.hp') }}</span>
          <span class="before-hp">
            <!-- The calc's HP bar, compact: the opponent's by whole percent (as the game shows it), yours' by HP. -->
            <span class="before-bar" :class="{ idle: h.after }">
              <HpBar
                :model-value="h.after ? 100 : beforePct(h, i)"
                :max="maxOf(h)"
                :label="beforeLabel(h)"
                compact
                :inert="!!h.after"
                @update:model-value="slid(i, $event)"
              />
              <span v-if="h.after" class="idle-note">{{ t('calc.hits.after') }}</span>
            </span>
            <input
              class="num-in"
              type="number"
              inputmode="numeric"
              min="1"
              :max="maxOf(h)"
              :value="h.after ? '' : beforeOf(h, i)"
              :placeholder="h.after ? '–' : undefined"
              :disabled="h.after"
              :aria-label="beforeLabel(h)"
              @change="typedBefore(i, $event)"
            />
            <span class="muted of">{{ inPercent(h) ? '%' : t('calc.hits.unit.hpOf', { max: maxOf(h) }) }}</span>
            <span v-if="canFollow(hits, i)" class="choices" role="group" :aria-label="t('calc.hits.start')">
              <button
                v-for="after in [true, false]"
                :key="String(after)"
                type="button"
                class="seg"
                :class="{ on: !!h.after === after }"
                :aria-pressed="!!h.after === after"
                @click="setAfter(i, after)"
              >
                {{ t(after ? 'calc.hits.fromAfter' : 'calc.hits.fromHp') }}
              </button>
            </span>
          </span>
        </span>
        <!-- The attacker's HP as it hits, where its damage hangs on it. -->
        <span v-if="ownHps[i]" class="muted own">{{ ownHps[i] }}</span>
        <!-- What can be done with it, a menu in its top right corner: its calc line copied (saying so in place), taken off. -->
        <OptionsMenu v-slot="{ close }" class="hit-menu" :title="t('calc.hits.menu')" no-tip :icon="Ellipsis">
          <button
            type="button"
            class="menu-item"
            :class="{ copied: copiedAt === i }"
            :disabled="!h.move"
            @click="copyLine(i)"
          >
            <component :is="copiedAt === i ? Check : Copy" :size="14" aria-hidden="true" />{{
              copiedAt === i ? t('calc.copied') : t('calc.hits.copy')
            }}
          </button>
          <button type="button" class="menu-item danger" @click="(close(), remove(i))">
            <Trash2 :size="14" aria-hidden="true" />{{ t('calc.hits.remove') }}
          </button>
        </OptionsMenu>
      </li>
    </ol>
    <!-- Nothing said yet, in the warning's color as the controls pulsing for it; else on to what to work out. -->
    <p v-if="!said" class="needs" role="status">
      {{ t(hits.length ? 'calc.hits.needsParts' : 'calc.hits.needs') }}
    </p>
    <p v-else class="next">
      <button type="button" class="btn primary small" @click="emit('next')">{{ t('calc.hits.next') }} →</button>
    </p>
  </section>
</template>

<style scoped>
/* What was seen in short, on the band at the screen's bottom: each hit a chip in its attacker's side's color. */
.bar-item {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 8px 0 2px;
  font-size: 0.875em;
  background: color-mix(in srgb, var(--accent) 14%, var(--panel));
  border: 1px solid color-mix(in srgb, var(--accent) 70%, transparent);
}
.bar-item.opponent {
  background: color-mix(in srgb, var(--opponent) 14%, var(--panel));
  border-color: color-mix(in srgb, var(--opponent) 70%, transparent);
}
/* The two as their icons, close together, a small arrow between them. */
.bar-who {
  display: inline-flex;
  align-items: center;
}
.bar-who :deep(.sheet-icon) {
  margin: 0 -3px;
}
.bar-arrow {
  margin: 0 3px;
  color: var(--muted);
  font-size: 0.875em;
}
.bar-move {
  margin-right: -2px;
}
/* Its text as large as the chips'. */
.cut {
  font-size: 0.875em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Its buttons soft, as many as there are: a thin outline, no hard shadow nor lift; one on filled. */
:root:root .hits .btn:not(.primary) {
  background: var(--panel);
  border-width: 1px;
  border-color: var(--line);
  box-shadow: none;
  font-weight: normal;
}
/* Over the hits, adding one and which moved first: as a set's chips, filled and outlined in ink, so they aren't taken for
   the hits, which have no outline. */
:root:root .hits .controls .btn {
  background: var(--cell);
  border-color: var(--ink);
}
:root:root .hits .btn:not(.primary):hover:not(:disabled) {
  transform: none;
  background: var(--hover);
  box-shadow: none;
}
:root:root .hits .btn:not(.primary):active:not(:disabled) {
  transform: none;
  background: color-mix(in srgb, var(--text) 10%, var(--panel));
}
:root:root .hits .btn.btn.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
:root:root .hits .btn.btn.on:hover:not(:disabled) {
  background: var(--sel-hover);
}
/* A way to add a hit, and a hit's two: the arrow between them in its attacker's side's color. */
.add,
.hit {
  --side: var(--yours-text);
}
:is(.add, .hit).opponent {
  --side: var(--theirs-text);
}
.to {
  font-weight: bold;
  color: var(--side);
}
.add > .to {
  margin: 0;
}
.hits {
  margin: 0;
}
.hits.bare {
  padding: 0;
  background: none;
  border: 0;
  box-shadow: none;
}
.needs {
  margin: 12px 0 0;
  font-size: 0.875em;
  color: color-mix(in srgb, var(--warn) 65%, var(--muted));
}
/* No hit yet: the ways to add one outlined in the warning's color, pulsing softly, as a hit's missing result is. */
.adds.needed .add {
  outline: 2px dashed var(--warn);
  outline-offset: 2px;
  animation: wanted 1.6s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .adds.needed .add {
    animation: none;
  }
}
.next {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px 10px;
  margin: 12px 0 0;
  font-size: 0.875em;
}
/* Its button in the line's words, as large. */
:root:root .next .btn {
  font-size: inherit;
}
.hit-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
/* A hit: a cell of two lines: who hit whom, its move and what it did, its menu in the corner; then the HP before it, starting
   where the move does. */
.hit {
  display: grid;
  grid-template: 'who what saw menu' auto '. hp hp hp' auto / auto auto 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 8px 9px;
  font-size: 0.9em;
  background: var(--cell);
}
.what {
  grid-area: what;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.who {
  grid-area: who;
  display: inline-flex;
  align-items: center;
  color: var(--muted);
}
/* Its move, drawn as a field: its name, a pencil at its end; none yet, what it asks for, muted. */
.move {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 12em;
  max-width: 100%;
  padding: 3px 6px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--panel);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.move:hover {
  background: var(--hover);
}
.move.empty {
  color: var(--muted);
}
/* No move yet: outlined in the warning's color, pulsing softly, as a missing result is; a hit needs both. */
.move.needed {
  outline: 2px dashed var(--warn);
  outline-offset: 2px;
  animation: wanted 1.6s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .move.needed {
    animation: none;
  }
}
.move-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.move .caret {
  flex: none;
  color: var(--muted);
}
.mods,
.saw {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
/* On a row of its own under it all, where it's there. */
.own {
  grid-column: 2 / -1;
}
/* The HP before it, its bar no longer than it's of use. */
.before {
  grid-area: hp;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.before-hp {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.before-bar {
  position: relative;
  flex: 0 1 320px;
  min-width: 72px;
}
/* From the HP the hit above left: the bar empty and faint, a note on it, in the same room. */
.before-bar.idle :deep(:is(.left, .half, .pct)) {
  visibility: hidden;
}
.before-bar.idle :deep(.step),
.before-hp .num-in:disabled {
  opacity: 0.45;
}
.idle-note {
  position: absolute;
  top: 50%;
  left: 8px;
  right: 48px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.85em;
  transform: translateY(-50%);
  pointer-events: none;
}
.before-hp .choices {
  margin-left: 8px;
}
.from {
  white-space: nowrap;
}
/* Its "/ 192" one line, the bar giving way instead; "%" as wide, so the bars of hits either way line up. */
.of {
  min-width: 2.7em;
  white-space: nowrap;
}
/* What it did: its choices joined, the one picked in the quieter yellow, one always being, then its number; with
   neither a number nor an outcome, a dashed outline in the warning's color pulsing softly, so it's clear it's wanted.
   Picked or not, the same weight, nothing shifting. */
.saw {
  grid-area: saw;
  justify-self: start;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 100%;
  outline: 2px dashed transparent;
  outline-offset: 2px;
}
.choices {
  display: inline-flex;
  max-width: 100%;
  align-items: stretch;
}
.saw.needed {
  outline-color: var(--warn);
  animation: wanted 1.6s ease-in-out infinite;
}
@keyframes wanted {
  50% {
    outline-color: color-mix(in srgb, var(--warn) 25%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .saw.needed {
    animation: none;
  }
}
.seg {
  position: relative;
  display: inline-flex;
  white-space: nowrap;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  font: inherit;
  color: inherit;
  background: var(--panel);
  border: 1px solid var(--line);
  cursor: pointer;
}
.seg + .seg {
  margin-left: -1px;
}
.seg:hover {
  z-index: 1;
  background: var(--hover);
}
.seg.on {
  z-index: 2;
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
/* The number lost, a field: its sign, the number between its steps, its unit. */
.lost {
  display: inline-flex;
  align-items: stretch;
  background: var(--panel);
  border: 1px solid var(--ink);
}
/* An outcome picked instead: quiet, its number kept. */
.lost.unused {
  color: var(--muted);
  border-color: var(--line);
}
:root:root .lost .num-in {
  width: 2.8em;
  padding: 1px 2px;
  border: 0;
  color: inherit;
  background: none;
  box-shadow: none;
  font-weight: bold;
  text-align: center;
}
:root:root .lost.unused .num-in {
  font-weight: normal;
}
.num-in::placeholder {
  color: var(--muted);
}
/* "%" as wide as "HP", for what follows to line up. */
.unit {
  align-self: center;
  min-width: 1.6em;
  margin: 0 5px 0 3px;
  color: var(--muted);
}
/* What the number is: exactly what was seen, or a goal, toggled. */
.sign {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  padding: 0;
  font: inherit;
  font-weight: bold;
  line-height: 1;
  color: inherit;
  background: none;
  border: 0;
  border-right: 1px solid var(--line);
}
button.sign {
  cursor: pointer;
}
button.sign:hover,
.lost .step:hover:not(:disabled) {
  background: var(--hover);
}
span.sign {
  color: var(--muted);
}
/* Its steps, as tall as the field. */
.step {
  flex: none;
  width: 20px;
  padding: 0;
  font: inherit;
  font-size: 0.85em;
  font-weight: bold;
  line-height: 1;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.step:disabled {
  opacity: 0.35;
  cursor: default;
}
@media (pointer: coarse) {
  .step {
    width: 28px;
  }
}
.mod {
  min-height: 0;
  gap: 4px;
  padding: 2px 8px;
  line-height: inherit;
}
.num-in {
  width: 3.6em;
  padding: 2px 6px;
  font: inherit;
  text-align: right;
  appearance: textfield;
  -moz-appearance: textfield;
}
.num-in::-webkit-inner-spin-button,
.num-in::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
}
/* Its menu in the corner; its line just copied, in the good color. */
.hit-menu {
  grid-area: menu;
  align-self: start;
}
.hit-menu .menu-item.copied {
  color: var(--good);
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}
.adds,
.first {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.add {
  gap: 2px;
  font-size: 0.875em;
}
.add > span {
  margin-left: 4px;
}
.first {
  font-size: 0.875em;
}
.about {
  margin-right: 4px;
}
.choice {
  min-height: 0;
  padding: 0 6px;
}
/* Each pair against the opponent joined, apart from the next. */
.pair {
  display: inline-flex;
}
.choice + .choice {
  margin-left: -1px;
}
.pair + .pair {
  margin-left: 6px;
}
/* Phones: room for a finger. */
@media (max-width: 899px) {
  .move,
  .mod,
  .seg,
  .choice {
    min-height: 34px;
  }
  /* What it did, then the HP before it, across the row under its move. */
  .hit {
    grid-template: 'who what menu' auto 'saw saw saw' auto 'hp hp hp' auto / auto 1fr auto;
  }
  .move {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  .own {
    grid-column: 1 / -1;
  }
  .before {
    align-items: flex-start;
  }
  .before > .from {
    line-height: 34px;
  }
  .before-hp {
    flex-wrap: wrap;
  }
  .before-hp .choices {
    margin: 4px 0 0;
  }
  .before-bar {
    flex: 1;
  }
  /* A line each: the choices, then the number. */
  .saw,
  .choices,
  .lost {
    width: 100%;
  }
  .seg {
    flex: 1 1 auto;
    padding-inline: 4px;
  }
  .lost {
    min-height: 36px;
  }
  .sign,
  .step {
    width: 40px;
  }
  :root:root .lost .num-in {
    flex: 1;
    min-width: 0;
  }
}
</style>
