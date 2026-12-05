<script setup lang="ts">
import { t } from '@/i18n'
import { slotAt, type Dial } from '@/lib/speedDial'
import EffectTag from '@/components/EffectTag'
import type { StatId } from '@/data/pokemon'

// A nature effect's chip (`src/lib/speedDial.ts`): its name and its points in short over a thin points bar, 0 to 32
// (filled over what does it, a tick at each point only tying, a dot at one build's points), a ghost (plain on a soft
// background) so it's one thing rather than text and a drawing loose on the panel. Its color is its side's, `--side`,
// from where it is; in a grid, its column `--col`. Its label over unseen sizers, the widest it can say, so a column of
// them keeps its width whatever it reads. `interactive`: a button, hovered or focused lighting what it says on the
// map (`light`), tapped pinning it (`pin`); `on` while pinned. `stat`: the stat its nature effect is on, Speed unless given
// (the damage solver's strips). `compact`: its name and points alone on one line, no points bar nor sizers, a tighter
// ghost (the damage solver's strips' readout, where the strip over it is the scale).
const props = defineProps<{ d: Dial; interactive?: boolean; on?: boolean; stat?: StatId; compact?: boolean }>()
const emit = defineEmits<{ light: [on: boolean]; pin: [] }>()
const LABEL_SIZERS = [
  ['28–29', '=30–31'],
  [t('reverse.map.pts', { from: 31, to: 32 }), ''],
] as const
const span = (from: number, to: number) => ({ left: `${slotAt(from)}%`, width: `${slotAt(to + 1) - slotAt(from)}%` })
const mid = (p: number) => ({ left: `${(slotAt(p) + slotAt(p + 1)) / 2}%` })
const light = (on: boolean) => props.interactive && emit('light', on)
</script>

<template>
  <component
    :is="interactive ? 'button' : 'span'"
    :type="interactive ? 'button' : undefined"
    class="dial"
    :class="{ out: d.out, interactive, on, compact }"
    :style="{ '--col': d.column, '--col-phone': d.column - 1 }"
    :role="interactive ? undefined : 'img'"
    :aria-label="d.aria"
    :aria-pressed="interactive ? !!on : undefined"
    @mouseenter="light(true)"
    @mouseleave="light(false)"
    @focus="light(true)"
    @blur="light(false)"
    @click="interactive && emit('pin')"
  >
    <span class="dial-top" aria-hidden="true"
      ><EffectTag :effect="d.effect" :stat="stat" /><span class="stack dial-label"
        ><span
          ><b>{{ d.label }}</b
          ><span v-if="d.tie" class="muted dial-tie">{{ d.tie }}</span></span
        ><span v-for="w in compact ? [] : LABEL_SIZERS" :key="w[0]" class="sizer"
          ><b>{{ w[0] }}</b
          ><span v-if="w[1]" class="dial-tie">{{ w[1] }}</span></span
        ></span
      ></span
    >
    <span v-if="!compact" class="strip" aria-hidden="true">
      <span v-for="(r, k) in d.runs" :key="k" class="run" :class="r.fit" :style="span(r.from, r.to)" />
      <span v-for="p in d.ties" :key="`t${p}`" class="tie-tick" :style="mid(p)" />
      <span v-if="d.needle" class="needle" :class="d.needle.fit" :style="mid(d.needle.at)" />
    </span>
  </component>
</template>

<style scoped>
.dial {
  grid-column: var(--col);
  display: inline-flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  padding: 3px 10px 5px 8px;
  font: inherit;
  color: inherit;
  text-align: left;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--text) 6%, transparent);
  border: none;
}
.dial.interactive {
  cursor: pointer;
}
/* Compact: one line, its name and points, a tighter ghost. */
.dial.compact {
  display: inline-flex;
  flex-direction: row;
  padding: 1px 7px;
}
.dial.interactive:hover {
  background: color-mix(in srgb, var(--text) 10%, transparent);
}
.dial.interactive:focus-visible {
  outline: 2px solid var(--side);
  outline-offset: 1px;
}
/* Pinned on the map: outlined in ink, as the tickets. */
.dial.on {
  box-shadow: inset 0 0 0 1px var(--ink);
}
.dial-top {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* On phones, a narrow column: its points under its nature's tag where both don't fit on one line. */
@media (max-width: 720px) {
  .dial-top {
    flex-wrap: wrap;
    row-gap: 2px;
  }
}
/* The points bar: a faint track, 0 to 32 points, what does it in a softened side's color. */
.strip {
  position: relative;
  height: 3px;
  background: color-mix(in srgb, var(--text) 10%, transparent);
}
.run {
  position: absolute;
  top: 0;
  bottom: 0;
}
.run.fits {
  background: color-mix(in srgb, var(--side) 65%, var(--panel));
}
/* A Speed read: the points giving it, in the color of how it goes. */
.run.tie {
  background: color-mix(in srgb, var(--text) 55%, transparent);
}
.run.no {
  background: var(--dial-no, color-mix(in srgb, var(--text) 35%, transparent));
}
/* A point only tying: a short tick across the strip, muted. */
.tie-tick {
  position: absolute;
  top: 50%;
  width: 1.5px;
  height: 7px;
  translate: -50% -50%;
  background: color-mix(in srgb, var(--text) 55%, transparent);
}
/* Its points given, or a Speed read: a dot on the strip at them. */
.needle {
  position: absolute;
  top: 50%;
  width: 6px;
  height: 6px;
  translate: -50% -50%;
  border-radius: 50%;
  background: var(--dial-no, color-mix(in srgb, var(--text) 45%, transparent));
}
.needle.fits {
  background: var(--side);
}
.needle.tie {
  background: var(--text);
}
.stack {
  display: inline-grid;
}
.stack > * {
  grid-area: 1 / 1;
}
.sizer {
  visibility: hidden;
}
.dial.out .dial-label b {
  color: var(--muted);
  font-weight: normal;
}
.dial-label > * {
  white-space: nowrap;
}
.dial-tie {
  margin-left: 4px;
  font-size: 0.875em;
}
</style>
