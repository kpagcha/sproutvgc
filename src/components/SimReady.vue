<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { ChevronDown, Dices, Percent, Play } from '@lucide/vue'
import { t } from '@/i18n'
import { revealAll } from '@/lib/reveal'
import { effectName, isQuiet, mark, monName, rollName } from '@/lib/sim/words'
import type { Actions, BattleView, MonRef, Roll } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import { chancePct } from '@/components/calcKo'
import SimName from '@/components/SimName.vue'
import SimRoll from '@/components/SimRoll.vue'
import SimText from '@/components/SimText.vue'

// The turn with everyone's choice made: to play, or first, its rolls to set (each attack's, as they'd come up: Showdown
// plays it without keeping it), and its odds: how often each Pokémon faints over hundreds of goes with every roll but those
// set left to chance, and how often what the reader picks all happens together.
const props = defineProps<{ actions: Actions; view: BattleView; busy: boolean; turn: number }>()
/** The outcomes set, by their rolls' keys. */
const chosen = defineModel<Record<string, string>>('chosen', { required: true })
const emit = defineEmits<{ play: [] }>()

const { ask } = useBattleSim()
const playButton = useTemplateRef<HTMLButtonElement>('playButton')
defineExpose({ focus: () => playButton.value?.focus({ preventScroll: true }) })
let gone = false
onBeforeUnmount(() => (gone = true))

// ---------- The rolls ----------
const rolls = shallowRef<Roll[]>([])
async function readRolls() {
  const a = await ask({ do: 'rolls', actions: props.actions, chosen: chosen.value })
  if (!gone && a?.rolls) rolls.value = a.rolls
}
onMounted(readRolls)
const setting = shallowRef(false)
const count = computed(() => rolls.value.filter((r) => r.set).length)
/** An attack's rolls together, under what it is and who it hits; the rest each on its own, those that seldom matter last. */
const groups = computed(() => {
  const by = new Map<string, { key: string; text: string; rolls: Roll[] }>()
  const loud = rolls.value.filter((r) => !isQuiet(r))
  for (const r of [...loud, ...rolls.value.filter(isQuiet)]) {
    const attack = r.move && r.source && !r.effect
    const key = attack ? `${r.source}|${r.move}|${r.target ?? ''}` : r.key
    const text = !attack
      ? rollName(r, props.view, true)
      : r.target && r.target !== r.source
        ? `${mark(r.source!)} ${t('sim.moveOn', { move: effectName(r.move!), target: mark(r.target) })}`
        : `${mark(r.source!)} ${effectName(r.move!)}`
    by.set(key, { key, text, rolls: [...(by.get(key)?.rolls ?? []), r] })
  }
  return [...by.values()]
})
async function choose(key: string, value: string | null) {
  const next = { ...chosen.value }
  if (value === null) delete next[key]
  else next[key] = value
  chosen.value = next
  await nextTick()
  await readRolls()
  // Folded, worked out again once they're next opened.
  if (oddsOpen.value) void readOdds()
  else {
    asked++
    goes.value = null
  }
}

// ---------- The odds ----------
/** So many goes at a time, for the numbers to fill in as they come and the page to answer meanwhile. An odd number in all: no
 * share is then exactly half a percent, which would round up both for an outcome and for its opposite. */
const GOES = 399
const AT_ONCE = 57
/** Each go's Pokémon fainted; null until asked for. */
const goes = shallowRef<MonRef[][] | null>(null)
const cameIn = shallowRef(false)
const oddsOpen = shallowRef(false)
function toggleOdds() {
  oddsOpen.value = !oddsOpen.value
  if (!oddsOpen.value) return
  if (!goes.value) void readOdds()
  void nextTick(() => revealAll(oddsEl.value))
}
function toggleRolls() {
  setting.value = !setting.value
  if (setting.value) void nextTick(() => revealAll(rollsEl.value))
}
const oddsEl = useTemplateRef<HTMLElement>('oddsEl')
const rollsEl = useTemplateRef<HTMLElement>('rollsEl')
let asked = 0
async function readOdds() {
  const id = ++asked
  goes.value = []
  cameIn.value = false
  while (goes.value.length < GOES) {
    const a = await ask({ do: 'odds', actions: props.actions, chosen: chosen.value, runs: AT_ONCE })
    // Another set of rolls asked about since, or the turn left.
    if (gone || id !== asked) return
    if (!a?.fainted) {
      goes.value = null
      oddsOpen.value = false
      return
    }
    goes.value = [...goes.value, ...a.fainted]
    cameIn.value ||= !!a.cameIn
  }
}
const out = computed(() =>
  props.view.mons
    .filter((m) => m.slot !== null && !m.fainted)
    .sort((a, b) => a.ref.slice(0, 2).localeCompare(b.ref.slice(0, 2)) || a.slot! - b.slot!)
    .map((m) => m.ref),
)
/** What the reader wants to happen: that a Pokémon faints, or that it doesn't. */
const wanted = shallowRef<ReadonlyMap<MonRef, 'faints' | 'survives'>>(new Map())
function want(ref: MonRef, what: 'faints' | 'survives') {
  const next = new Map(wanted.value)
  if (next.get(ref) === what) next.delete(ref)
  else next.set(ref, what)
  wanted.value = next
}
const share = (test: (fainted: readonly MonRef[]) => boolean) => {
  const all = goes.value
  if (!all?.length) return '…'
  const n = all.filter(test).length
  // Never seen isn't never: but a turn that can't knock it out says 0%.
  return n ? chancePct(n / all.length) : '0%'
}
const faints = (ref: MonRef) => share((f) => f.includes(ref))
/** What's left of its chance to faint, so the two always make 100%. */
const survives = (ref: MonRef) => {
  const x = faints(ref)
  if (x === '…') return x
  return x === '<1%' ? '>99%' : x === '>99%' ? '<1%' : `${100 - parseInt(x)}%`
}
const chanceOf = (ref: MonRef, what: 'faints' | 'survives') => (what === 'faints' ? faints(ref) : survives(ref))
const together = computed(() =>
  share((f) => [...wanted.value].every(([ref, what]) => f.includes(ref) === (what === 'faints'))),
)
</script>

<template>
  <div class="ready">
    <div class="buttons">
      <button ref="playButton" type="button" class="btn primary play" :disabled="busy" @click="emit('play')">
        <Play :size="16" aria-hidden="true" />{{ t('sim.play', { n: turn }) }}
      </button>
      <button type="button" class="btn fold" :disabled="busy" :aria-expanded="oddsOpen" @click="toggleOdds">
        <Percent :size="16" aria-hidden="true" />{{ t('sim.odds')
        }}<ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
      <button v-if="rolls.length" type="button" class="btn fold" :aria-expanded="setting" @click="toggleRolls">
        <Dices :size="16" aria-hidden="true" />{{ t('sim.setRolls') }}
        <span v-if="count" class="count">{{ count }}</span
        ><ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
    </div>

    <section v-if="oddsOpen && goes" ref="oddsEl" class="odds" :aria-busy="goes.length < GOES">
      <h3>{{ t('sim.odds') }}</h3>
      <table>
        <thead>
          <tr>
            <td></td>
            <th v-for="what in ['faints', 'survives'] as const" :key="what" scope="col">{{ t(`sim.odds.${what}`) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ref in out" :key="ref">
            <th scope="row"><SimName :view :mon="ref" /></th>
            <td v-for="what in ['faints', 'survives'] as const" :key="what">
              <button
                type="button"
                class="outcome"
                :class="{ on: wanted.get(ref) === what }"
                :aria-label="`${monName(view, ref)}: ${t(`sim.odds.${what}`)} ${chanceOf(ref, what)}`"
                :aria-pressed="wanted.get(ref) === what"
                @click="want(ref, what)"
              >
                {{ chanceOf(ref, what) }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="wanted.size" class="plan" aria-live="polite">
        {{ t(wanted.size > 1 ? 'sim.odds.together' : 'sim.odds.one') }} <b>{{ together }}</b>
      </p>
      <p v-else class="muted">{{ t('sim.odds.pick') }}</p>
      <p v-if="cameIn" class="muted">{{ t('sim.odds.cameIn') }}</p>
    </section>

    <ul v-if="setting" ref="rollsEl" class="set">
      <li v-if="oddsOpen" class="muted">{{ t('sim.odds.left') }}</li>
      <li v-for="g in groups" :key="g.key">
        <SimText :text="g.text" :view />
        <div class="rolls">
          <SimRoll v-for="r in g.rolls" :key="r.key" :roll="r" :view :busy @choose="(value) => choose(r.key, value)" />
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ready {
  display: grid;
  gap: 16px;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.buttons .btn {
  min-height: 46px;
}
.play {
  gap: 8px;
  padding-inline: 28px;
  font-size: 1.1em;
}
.fold {
  gap: 6px;
}
.arrow {
  color: var(--muted);
  transition: transform 0.15s;
}
.fold[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
.count {
  padding: 0 7px;
  font-size: 0.85em;
  line-height: 20px;
  color: var(--sel-text);
  background: var(--sel);
}
h3,
p {
  margin: 0;
}
h3 {
  margin-bottom: 8px;
  font-size: 1em;
}
table {
  width: 100%;
  border-spacing: 0;
}
th {
  padding: 0 8px 6px 0;
  font-weight: normal;
  text-align: left;
}
thead th {
  width: 50%;
}
thead th {
  padding: 0 0 4px;
  font-size: 0.85em;
  text-align: center;
  color: var(--muted);
}
td {
  padding: 0 0 6px 1px;
}
.outcome {
  width: 100%;
  min-height: 34px;
  padding: 2px 9px;
  font: inherit;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.outcome:hover {
  background: var(--hover);
}
.outcome.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.outcome.on:hover {
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
.plan b {
  font-variant-numeric: tabular-nums;
}
.plan {
  margin-top: 6px;
  font-size: 1.1em;
}
.plan b {
  font-size: 1.3em;
}
.odds,
.set {
  scroll-margin: 56px 0 20px;
}
.set {
  display: grid;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.set li {
  display: grid;
  gap: 6px;
}
.rolls {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
}
@media (prefers-reduced-motion: reduce) {
  .arrow {
    transition: none;
  }
}
</style>
