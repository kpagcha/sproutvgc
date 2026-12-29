<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import { wholePct } from '@/components/calcKo'
import { effectName, rollName } from '@/lib/sim/words'
import type { BattleView, Dealt, Roll } from '@/lib/sim/types'
import { useSimShown } from '@/composables/useSimSettings'

// A damage roll before the turn's played: its 16 rolls as a scale, the least on the left, those that knock out in color, the one
// it has standing taller (none while it's to come out at random), yellow once it's the reader's; dragged, tapped or by the arrow keys. After it, what that one takes, or
// the one under the mouse. When they all take the same (a Focus Sash, a sure knockout), a note says so, the roll still there to set.
const props = defineProps<{
  roll: Roll
  view: BattleView
  busy: boolean
  random: boolean
  /** Without what it takes nor which knock out: how high it is alone. */
  plain?: boolean
  dealt?: Record<string, Dealt>
}>()
const emit = defineEmits<{ choose: [value: string | null] }>()

/** From the least: the engine counts down from the most, 0. */
const LAST = 15
const steps = Array.from({ length: LAST + 1 }, (_, i) => String(LAST - i))
/** Where it's being dragged, until it's let go of. */
const held = shallowRef<number | null>(null)
watch(
  () => props.roll,
  () => {
    held.value = null
    sent = null
  },
)
const takes = computed(() => (props.plain ? undefined : props.dealt))
const at = computed(() => held.value ?? LAST - Number(props.roll.value))
const now = computed(() => takes.value?.[steps[at.value]!])
/** What every roll takes, when it's the same. */
const same = computed(() => {
  const all = steps.map((v) => takes.value?.[v])
  const first = all[0]
  if (!first || all.some((d) => d?.hp !== first.hp || d.ko !== first.ko)) return null
  return { ...first, by: all.find((d) => d?.by)?.by }
})
/** Whether it's known which one it'll be. */
const settled = computed(() => !props.random || props.roll.set || held.value !== null)
const shown = useSimShown()
const lost = (d: Dealt | undefined) => (d ? `−${wholePct(d.pct)}%` : '')
const lostHp = (d: Dealt | undefined) => (d && shown.value.hp ? t('sim.roll.hp', { n: d.hp }) : '')
const said = computed(() =>
  !settled.value
    ? t('sim.rolls.random')
    : t('sim.roll.damage', { pct: 85 + at.value }) +
      (now.value
        ? `: ${[lost(now.value), lostHp(now.value)].filter(Boolean).join(', ')}${now.value.ko ? `, ${t('calc.log.ko')}` : ''}`
        : ''),
)
/** The step under the mouse, the one a press would set: the browser's own handle, unseen, is this wide. */
const HANDLE = 16
const over = shallowRef<number | null>(null)
function point(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const { left, width } = (e.target as HTMLElement).getBoundingClientRect()
  const share = (e.clientX - left - HANDLE / 2) / (width - HANDLE)
  over.value = Math.round(Math.min(1, Math.max(0, share)) * LAST)
}
/** The one said after the scale: under the mouse, when that isn't the one it has. */
const peeked = computed(() => held.value === null && over.value !== null && !(settled.value && over.value === at.value))
const saidAt = computed(() => (peeked.value ? over.value! : at.value))
const saidOf = computed(() => takes.value?.[steps[saidAt.value]!])
/** Set already, while the turn's played again with it. */
let sent: string | null = null
/** Let go of, or pressed where it stands: set there, the one it has too. */
function set(e: Event) {
  const value = steps[Number((e.target as HTMLInputElement).value)]!
  if (props.busy || value === sent || (value === props.roll.value && props.roll.set)) {
    if (value !== sent) held.value = null
    return
  }
  sent = value
  emit('choose', value)
}
</script>

<template>
  <div class="damage" :class="[roll.target?.slice(0, 2), { chosen: roll.set || held !== null }]">
    <span class="end">{{ plain || same ? t('sim.roll.lowest') : lost(dealt?.[LAST]) }}</span>
    <span class="scale">
      <span
        v-for="(v, i) in steps"
        :key="v"
        class="step"
        :class="{ kos: takes?.[v]?.ko, now: settled && i === at, over: i === over }"
        aria-hidden="true"
      ></span>
      <input
        type="range"
        min="0"
        :max="LAST"
        :value="at"
        :aria-label="rollName(roll, view)"
        :aria-valuetext="said"
        @input="held = Number(($event.target as HTMLInputElement).value)"
        @change="set"
        @click="set"
        @pointermove="point"
        @pointerleave="over = null"
        @keydown.enter.space.prevent="set"
      />
    </span>
    <span class="end">{{ plain || same ? t('sim.roll.highest') : lost(dealt?.[0]) }}</span>
    <span class="now-is" :class="{ peeked }" aria-hidden="true">
      <template v-if="settled || peeked || same">
        <b>{{ plain ? t('sim.odds.damage.is', { pct: 85 + saidAt }) : lost(saidOf) }}</b>
        <b v-if="saidOf?.ko" class="ko">{{ t('calc.log.ko') }}</b>
        <span v-else-if="lostHp(saidOf)" class="hp">{{ lostHp(saidOf) }}</span>
      </template>
      <span v-else class="unset">{{ t('sim.rolls.random') }}</span>
    </span>
    <button type="button" class="reset" :class="{ idle: !roll.set }" @click="!busy && emit('choose', null)">
      {{ t('sim.reset') }}
    </button>
  </div>
  <span v-if="same" class="note">{{
    same.by ? t('sim.roll.sameBy', { what: effectName(same.by) }) : t('sim.roll.same')
  }}</span>
</template>

<style scoped>
.damage {
  --ko: var(--opponent);
  display: flex;
  flex: 1 0 100%;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  font-variant-numeric: tabular-nums;
}
.damage.p2 {
  --ko: #23803a;
}
.end {
  min-width: 3.3em;
  font-size: 0.85em;
  color: var(--muted);
}
.end:first-child {
  text-align: right;
}
.scale {
  position: relative;
  display: flex;
  flex: 1 1 128px;
  gap: 1px;
  align-items: center;
  height: 24px;
}
.step {
  flex: 1;
  height: 10px;
  background: color-mix(in srgb, var(--text) 32%, var(--cell));
}
.step.over {
  height: 16px;
}
.step.kos {
  background: var(--ko);
}
.step.now {
  height: 22px;
  background: var(--text);
}
.chosen .step.now {
  background: var(--sel);
  outline: 1px solid var(--ink);
}
/* Over the scale, unseen: the browser's own, for dragging and the keyboard. */
input {
  position: absolute;
  inset: -4px -2px;
  width: calc(100% + 4px);
  height: calc(100% + 8px);
  margin: 0;
  cursor: pointer;
  opacity: 0;
  touch-action: pan-y;
}
.scale:hover .step:not(.kos, .now) {
  background: color-mix(in srgb, var(--text) 45%, var(--cell));
}
.scale:has(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
/* What it takes, as wide whatever it says. */
.now-is {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: 6px;
  width: 7.8em;
  white-space: nowrap;
}
.hp {
  font-size: 0.82em;
  color: color-mix(in srgb, var(--muted) 85%, var(--panel));
}
.peeked > b:not(.ko) {
  font-weight: normal;
  color: var(--muted);
}
/* Under the scale, across. */
.note {
  flex: 1 0 100%;
  font-size: 0.85em;
  color: var(--muted);
}
.ko {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  color: #ffffff;
  background: var(--ko);
}
.reset {
  padding: 2px 0;
  font: inherit;
  font-size: 0.92em;
  color: var(--muted);
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
}
.reset.idle {
  visibility: hidden;
}
/* What it takes over the scale, for that to have the row. */
@media (max-width: 720px) {
  .damage {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 2px 6px;
  }
  .now-is {
    grid-row: 1;
    grid-column: 1 / 3;
    width: auto;
  }
  .reset {
    grid-row: 1;
    grid-column: 3;
    padding-block: 6px;
  }
  .scale {
    height: 34px;
  }
  /* With no pointer to raise one, they look to be tapped as they are. */
  .step {
    height: 16px;
  }
  .step:not(.kos, .now) {
    background: color-mix(in srgb, var(--text) 45%, var(--cell));
  }
  .step.now {
    height: 26px;
  }
}
</style>
