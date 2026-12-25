<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { t } from '@/i18n'
import { eventText, isQuiet, outcomeName, quietText, rollName } from '@/lib/sim/words'
import type { Roll, Step } from '@/lib/sim/types'

// A step of the battle, line by line. A line that hung on a roll opens onto its outcomes, to choose another; those
// chosen stay said on the line, so what isn't the likeliest is seen with every line closed. The rolls nothing came of
// share the last line.
const props = defineProps<{
  step: Step
  busy: boolean
  /** While it plays out: its last event so far. The lines after it aren't there yet, nor can any be changed. */
  upTo?: number
}>()
const emit = defineEmits<{
  roll: [key: string, value: string | null]
  /** To be played out again. */
  watch: []
}>()
const playing = computed(() => props.upTo !== undefined)

const title = computed(() => {
  if (props.step.kind === 'start') return t('sim.leads')
  return t(props.step.kind === 'switch' ? 'sim.switches' : 'sim.turn', { n: props.step.turn })
})

interface Line {
  key: string
  text: string
  minor: boolean
  rolls: Roll[]
  /** Of several things, each named beside its outcomes. */
  named?: boolean
}
const lines = computed(() => {
  const { events, rolls, after } = props.step
  const out: Line[] = []
  const own = (i: number) => {
    for (const r of rolls)
      if (r.own && !isQuiet(r) && r.line === i)
        out.push({ key: r.key, text: rollName(r, after), minor: i > 0, rolls: [r] })
  }
  for (const [i, e] of events.entries()) {
    if (props.upTo !== undefined && i > props.upTo) return out
    if (!playing.value) own(i)
    const on = playing.value ? [] : rolls.filter((r) => !r.own && r.line === i)
    const text = eventText(e, after)
    if (text) out.push({ key: on[0]?.key ?? `line${i}`, text, minor: e.minor, rolls: on })
  }
  if (playing.value) return out
  own(events.length)
  const quiet = rolls.filter(isQuiet)
  if (quiet.length) out.push({ key: 'quiet', text: quietText(quiet), minor: false, rolls: quiet, named: true })
  return out
})

/** The rolls of the lines open: a line changed by one of its own (a hit now a miss) stays open. */
const open = shallowRef<ReadonlySet<string>>(new Set())
const isOpen = (l: Line) => l.rolls.some((r) => open.value.has(r.key))
function toggle(l: Line) {
  const next = new Set(open.value)
  const was = isOpen(l)
  for (const r of l.rolls) {
    if (was) next.delete(r.key)
    else next.add(r.key)
  }
  open.value = next
}

/** Up to this many outcomes are side by side; more, in a list. */
const SIDE_BY_SIDE = 4
const chosen = (r: Roll) => r.options.find((o) => o.value === r.value)!
function choose(r: Roll, value: string) {
  if (!props.busy && value !== r.value) emit('roll', r.key, value)
}
function chooseFrom(e: Event, r: Roll) {
  const el = e.target as HTMLSelectElement
  choose(r, el.value)
  // Shown as it is until it's played.
  el.value = r.value
}
</script>

<template>
  <section class="step">
    <div class="head">
      <h3>{{ title }}</h3>
      <button v-if="!playing" type="button" class="reset" @click="!busy && emit('watch')">{{ t('sim.watch') }}</button>
    </div>
    <ul class="lines">
      <li v-for="l in lines" :key="l.key" :class="{ minor: l.minor, quiet: l.named }">
        <button v-if="l.rolls.length" type="button" class="line" :aria-expanded="isOpen(l)" @click="toggle(l)">
          <span>{{ l.text }}</span>
          <template v-for="r in l.rolls" :key="r.key">
            <span v-if="r.set" class="tag"
              >{{ l.named ? `${rollName(r, step.after)}: ` : '' }}{{ outcomeName(r, chosen(r), step.after) }}</span
            >
          </template>
          <ChevronDown class="arrow" :size="16" aria-hidden="true" />
        </button>
        <span v-else class="line">{{ l.text }}</span>
        <div v-if="isOpen(l)" class="rolls">
          <div v-for="r in l.rolls" :key="r.key" class="roll" role="group" :aria-label="rollName(r, step.after)">
            <span v-if="l.named" class="name">{{ rollName(r, step.after) }}</span>
            <div v-if="r.options.length <= SIDE_BY_SIDE" class="options">
              <button
                v-for="o in r.options"
                :key="o.value"
                type="button"
                :class="{ picked: o.value === r.value, on: o.value === r.value && r.set }"
                :aria-pressed="o.value === r.value"
                @click="choose(r, o.value)"
              >
                {{ outcomeName(r, o, step.after) }}
              </button>
            </div>
            <select
              v-else
              :value="r.value"
              :class="{ on: r.set }"
              :aria-label="rollName(r, step.after)"
              @change="chooseFrom($event, r)"
            >
              <option v-for="o in r.options" :key="o.value" :value="o.value">
                {{ outcomeName(r, o, step.after) }}
              </option>
            </select>
            <button v-if="r.set" type="button" class="reset" @click="!busy && emit('roll', r.key, null)">
              {{ t('sim.reset') }}
            </button>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.step {
  display: grid;
  gap: 8px;
  padding-block: 12px;
}
.step + .step {
  border-top: 1px solid var(--line);
}
.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
h3 {
  margin: 0;
  font-size: 1em;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.lines > li:not(.minor) {
  margin-top: 6px;
  font-weight: bold;
}
.lines > li.quiet {
  font-weight: normal;
  color: var(--muted);
}
.quiet .rolls {
  color: var(--text);
}
.name {
  min-width: 14em;
}
.lines > .minor {
  padding-left: 16px;
}
button {
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  width: 100%;
  min-height: 24px;
  padding: 2px 6px;
  text-align: left;
}
button.line:hover {
  background: var(--hover);
}
.arrow {
  flex: none;
  margin-left: auto;
  color: var(--muted);
  opacity: 0.75;
  transition: transform 0.15s;
}
.line[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
.tag {
  padding: 0 7px;
  font-size: 0.85em;
  font-weight: normal;
  line-height: 20px;
  color: var(--sel-text);
  background: var(--sel);
}
/* A line's outcomes, one roll a row: its outcomes joined, the one it has picked; yellow once it's the reader's. */
.rolls {
  display: grid;
  gap: 6px;
  padding: 4px 6px 10px;
  font-weight: normal;
}
.roll {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
}
.options button {
  min-height: 28px;
  padding: 2px 9px;
  background: var(--cell);
}
.options button:hover {
  background: var(--hover);
}
.options .picked {
  background: var(--groove);
  box-shadow: var(--sunk);
}
.options .on,
select.on {
  color: var(--sel-text);
  background: var(--sel);
}
.reset {
  padding: 2px 4px;
  color: var(--muted);
  text-decoration: underline;
}
@media (max-width: 720px) {
  button.line,
  .options button,
  .reset {
    min-height: 34px;
  }
  select {
    min-height: 34px;
    font-size: 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arrow {
    transition: none;
  }
}
</style>
