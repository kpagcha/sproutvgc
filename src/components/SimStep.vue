<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ChevronDown, Pencil } from '@lucide/vue'
import { t } from '@/i18n'
import type { MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { linesOf, type LogLine } from '@/lib/sim/lines'
import type { Setup } from '@/lib/sim/setup'
import SimCalc from '@/components/SimCalc.vue'
import SimName from '@/components/SimName.vue'
import SimRoll from '@/components/SimRoll.vue'
import SimText from '@/components/SimText.vue'
import TypeIcon from '@/components/TypeIcon'
import { moveName, isQuiet, mark, outcomeName, quietText, rollName, signed } from '@/lib/sim/words'
import type { LogEvent, Roll, Step } from '@/lib/sim/types'

// A step of the battle, line by line: a move with its type, what it did under it, HP as a bar from what it was to what it
// is, a knockout on the hit that made it. A line that hung on a roll opens onto its outcomes, to choose another; those
// chosen stay said on the line, so what isn't the likeliest is seen with every line closed. A hit's has its damage calc
// under them, to copy. The rolls nothing came of share the last line.
const props = defineProps<{
  step: Step
  /** Its place in the battle. */
  at: number
  members: Setup['members']
  busy: boolean
  /** The last one: in full, where those before fold. */
  latest: boolean
  /** While it plays out: its last event so far. The lines after it aren't there yet, nor can any be changed. */
  upTo?: number
  /** Whether the battle can go back to it: not the last, which Undo takes back. */
  canBack?: boolean
  /** Whether its random rolls can be made again: the last one's. */
  canReroll?: boolean
}>()
const emit = defineEmits<{
  roll: [key: string, value: string | null]
  /** To be played out again. */
  watch: []
  reroll: []
  /** The battle to go on from it again. */
  back: []
}>()
const playing = computed(() => props.upTo !== undefined)

const title = computed(() => {
  if (props.step.kind === 'start') return t('sim.leads')
  return t(props.step.kind === 'switch' ? 'sim.switches' : 'sim.turn', { n: props.step.turn })
})

interface Line extends Pick<LogLine, 'move' | 'hp' | 'ko'> {
  key: string
  text: string
  minor: boolean
  rolls: Roll[]
  /** The event of a move's hit, for its damage calc. */
  hit?: number
  /** Of several things, each named beside its outcomes. */
  named?: boolean
}
/** Moves that land turns after they're made, so not in the battle they were made in. */
const DELAYED = new Set(['futuresight', 'doomdesire'])
/** Whether a hit took anything: not one a Disguise did. */
const took = (e: LogEvent) => e.type === '-damage' && e.hp !== e.before
const lines = computed(() => {
  const { events, rolls, after } = props.step
  const own = rolls.filter((r) => r.own && !isQuiet(r))
  const said = linesOf(
    events,
    after,
    props.upTo ?? events.length,
    new Set(playing.value ? [] : own.map((r) => r.line)),
    new Set(rolls.filter((r) => !r.own).map((r) => r.line)),
  )
  if (playing.value) return said.map((l): Line => ({ ...l, key: `line${l.events[0]}`, rolls: [] }))
  const out: Line[] = []
  // A roll with a line of its own goes before the event it came before.
  const left = [...own]
  const ownBefore = (i: number) => {
    while (left.length && left[0]!.line <= i) {
      const r = left.shift()!
      out.push({ key: r.key, text: rollName(r, after, true), minor: r.line > 0, rolls: [r] })
    }
  }
  for (const l of said) {
    ownBefore(l.events[0]!)
    const on = rolls.filter((r) => !r.own && l.events.includes(r.line))
    out.push({
      key: on[0]?.key ?? `line${l.events[0]}`,
      text: l.text,
      minor: l.minor,
      move: l.move,
      hp: l.hp,
      ko: l.ko,
      rolls: on,
      hit: on.find((r) => r.kind === 'damage' && !DELAYED.has(r.move!) && took(events[r.line]!))?.line,
    })
  }
  ownBefore(events.length)
  const quiet = rolls.filter(isQuiet)
  if (quiet.length) out.push({ key: 'quiet', text: quietText(quiet), minor: false, rolls: quiet, named: true })
  return out
})
const changed = computed(() => props.step.rolls.filter((r) => r.set).length)

/** A turn before the last folds to its heading, until it's opened. */
const unfolded = shallowRef(props.latest)
watch(
  () => props.latest,
  (on) => (unfolded.value = on),
)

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

const chosen = (r: Roll) => r.options.find((o) => o.value === r.value)!
</script>

<template>
  <section class="step">
    <div class="head">
      <h3>
        <button type="button" class="fold" :aria-expanded="unfolded || playing" @click="unfolded = !unfolded">
          {{ title }}
          <span v-if="changed && !unfolded" class="tag">{{ t('sim.changed', { n: changed }) }}</span>
          <ChevronDown class="arrow" :size="16" aria-hidden="true" />
        </button>
      </h3>
      <span v-if="!playing" class="acts">
        <button
          v-if="canBack"
          type="button"
          class="reset"
          :aria-label="`${t('sim.goBack')}: ${title}`"
          @click="!busy && emit('back')"
        >
          {{ t('sim.goBack') }}
        </button>
        <button type="button" class="reset" @click="!busy && emit('watch')">{{ t('sim.watch') }}</button>
        <button v-if="canReroll" type="button" class="reset" @click="!busy && emit('reroll')">
          {{ t('sim.rollAgain') }}
        </button>
      </span>
    </div>
    <ul v-if="unfolded || playing" class="lines">
      <li v-for="l in lines" :key="l.key" :class="{ minor: l.minor, quiet: l.named }">
        <component
          :is="l.rolls.length ? 'button' : 'span'"
          class="line"
          v-bind="l.rolls.length ? { type: 'button', 'aria-expanded': isOpen(l) } : {}"
          @click="l.rolls.length && toggle(l)"
        >
          <span v-if="l.hp" class="hp" :class="l.hp.who.slice(0, 2)">
            <span class="who"><SimName :view="step.after" :mon="l.hp.who" /></span>
            <b v-if="l.hp.ko" class="ko">{{ t('calc.log.ko') }}</b>
            <span class="num">{{ l.hp.said }}</span>
            <span class="bar" aria-hidden="true">
              <span class="left" :style="{ width: `${Math.min(l.hp.from, l.hp.to)}%` }"></span>
              <span
                class="change"
                :class="{ gained: l.hp.to > l.hp.from }"
                :style="{ width: `${Math.abs(l.hp.from - l.hp.to)}%` }"
              ></span>
            </span>
            <span v-if="l.hp.notes.length || l.rolls.some((r) => r.set)" class="notes">
              <span v-for="x in l.hp.notes" :key="x" class="note">{{ x }}</span>
              <template v-for="r in l.rolls" :key="r.key">
                <span v-if="r.set" class="tag">{{ outcomeName(r, chosen(r), step.after) }}</span>
              </template>
            </span>
          </span>
          <span v-else class="said">
            <template v-if="l.move">
              <SimName :view="step.after" :mon="l.move.who" />
              <span class="move">
                <TypeIcon v-if="l.move.id in MOVES" :type="MOVES[l.move.id as MoveId].type" />
                <SimText
                  :text="
                    l.move.target && l.move.target !== l.move.who
                      ? t('sim.moveOn', { move: moveName(l.move.id), target: mark(l.move.target) })
                      : moveName(l.move.id)
                  "
                  :view="step.after"
                  bare
                />
              </span>
              <span v-if="l.move.priority" class="note">{{ t('sim.priority', { n: signed(l.move.priority) }) }}</span>
            </template>
            <template v-else-if="l.ko">
              <SimName :view="step.after" :mon="l.ko" />
              <b class="ko" :class="l.ko.slice(0, 2)">{{ t('calc.log.ko') }}</b>
            </template>
            <SimText v-else :text="l.text" :view="step.after" />
            <template v-for="r in l.rolls" :key="r.key">
              <span v-if="r.set" class="tag"
                >{{ l.named ? `${rollName(r, step.after)}: ` : '' }}{{ outcomeName(r, chosen(r), step.after) }}</span
              >
            </template>
          </span>
          <Pencil v-if="l.rolls.length" class="pencil" :size="12" aria-hidden="true" />
        </component>
        <div v-if="isOpen(l)" class="rolls">
          <p class="hint">{{ t('sim.roll.hint') }}</p>
          <template v-for="r in l.rolls" :key="r.key">
            <span v-if="l.named" class="name">{{ rollName(r, step.after) }}</span>
            <SimRoll :roll="r" :view="step.after" :busy @choose="(value) => emit('roll', r.key, value)" />
          </template>
          <SimCalc v-if="l.hit !== undefined" :members :step :at :event="l.hit" />
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.step {
  padding-bottom: 8px;
}
/* A strip across the panel: anywhere on it but its two buttons folds the turn. */
.head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  min-height: 34px;
  margin: 0 calc(-1 * var(--panel-pad)) 6px;
  padding: 0 var(--panel-pad);
  background: var(--panel-alt);
  border-bottom: 1px solid var(--line);
}
.step + .step .head {
  border-top: 1px solid var(--line);
}
.step:not(:has(.lines)) {
  padding: 0;
}
.step:not(:has(.lines)) .head {
  margin-bottom: 0;
  border-bottom: 0;
}
.head:has(.fold:hover) {
  background: var(--hover);
}
.fold {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0;
  font-weight: bold;
  text-align: left;
}
.fold::after {
  content: '';
  position: absolute;
  inset: 0;
}
.fold .arrow {
  position: absolute;
  right: var(--panel-pad);
}
.fold[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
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
  margin-top: 4px;
  font-weight: bold;
}
.lines > li.quiet {
  font-weight: normal;
  color: var(--muted);
}
.quiet .rolls {
  color: var(--text);
}
.lines > .minor {
  padding-left: 10px;
}
button {
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
/* A move and its type, never apart. */
.move {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.said {
  --icon-scale: 0.8;
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  min-width: 0;
}
.line {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 24px;
  padding: 2px 6px;
  text-align: left;
}
button.line:hover {
  background: var(--hover);
}
/* A change in HP: whose and the numbers, level down the turn, over its bar; how it landed under it. */
.hp {
  --side: var(--accent);
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 8px;
  min-width: 0;
}
.hp.p2 {
  --side: var(--opponent);
}
span.line:has(> .hp) {
  padding-right: 30px;
}
.bar {
  display: flex;
  flex: 0 0 100%;
  height: 6px;
  overflow: hidden;
  background: var(--groove);
}
.left {
  background: var(--side);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.18),
    inset 0 -1px 0 rgb(0 0 0 / 0.14);
}
.change {
  background: color-mix(in srgb, var(--text) 45%, var(--groove));
}
.change.gained {
  background: var(--good);
}
.num {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}
.notes {
  display: flex;
  flex: 0 0 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
}
.note {
  font-size: 0.85em;
  color: var(--muted);
}
.note::first-letter {
  text-transform: uppercase;
}
/* A knockout of an opponent is good for the reader, one of theirs bad. */
.ko {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  color: #ffffff;
  background: var(--opponent);
}
:is(.p2 .ko, .ko.p2) {
  background: #23803a;
}
.arrow,
.pencil {
  flex: none;
  margin-left: auto;
  color: var(--muted);
  opacity: 0.75;
}
.arrow {
  transition: transform 0.15s;
}
/* Centered under the turns' arrows. */
.pencil {
  margin-right: 2px;
}
.line:is(:hover, [aria-expanded='true']) .pencil {
  color: inherit;
  opacity: 1;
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
.hint {
  margin: 0;
  font-size: 0.85em;
  color: var(--muted);
}
.rolls {
  display: grid;
  gap: 6px;
  padding: 4px 6px 10px;
  font-weight: normal;
}
.acts {
  z-index: 1;
  margin-right: 20px;
  display: flex;
  flex: none;
  gap: 4px;
}
.reset {
  padding: 2px 4px;
  color: var(--muted);
  text-decoration: underline;
}
@media (max-width: 720px) {
  button.line,
  .fold,
  .reset {
    min-height: 34px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arrow {
    transition: none;
  }
}
</style>
