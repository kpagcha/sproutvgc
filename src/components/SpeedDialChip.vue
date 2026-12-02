<script setup lang="ts">
import { t } from '@/i18n'
import { arc, DIAL, type Dial } from '@/lib/speedDial'
import { MAX_POINTS } from '@/lib/stats'
import EffectTag from '@/components/EffectTag'

// A nature effect's chip (`src/lib/speedDial.ts`): its name, its dial, its points in short, a ghost (plain on a soft
// background) so it's one thing rather than text and a drawing loose on the panel. Its color is its side's, `--side`,
// from where it is; in a grid, its column `--col`. Its label over unseen sizers, the widest it can say, so a column of
// them keeps its width whatever it reads.
defineProps<{ d: Dial }>()
const LABEL_SIZERS = [
  ['28–29', '=30–31'],
  [t('reverse.map.pts', { from: 31, to: 32 }), ''],
] as const
</script>

<template>
  <span
    class="dial"
    :class="{ out: d.out }"
    :style="{ '--col': d.column, '--col-phone': d.column - 1 }"
    role="img"
    :aria-label="d.aria"
  >
    <EffectTag :effect="d.effect" aria-hidden="true" />
    <svg :viewBox="`0 0 ${DIAL.cx * 2} ${DIAL.cy + 3}`" class="dial-face" aria-hidden="true">
      <path :d="arc(0, MAX_POINTS)" class="track" />
      <path v-for="(r, k) in d.runs" :key="k" :d="arc(r.from, r.to)" :class="r.fit" />
      <line
        v-for="(k, j) in d.ties"
        :key="`t${j}`"
        :x1="k.from.x"
        :y1="k.from.y"
        :x2="k.to.x"
        :y2="k.to.y"
        class="tie-tick"
      />
      <circle v-if="d.needle" :cx="d.needle.tip.x" :cy="d.needle.tip.y" r="2.75" class="needle" :class="d.needle.fit" />
    </svg>
    <span class="stack dial-label" aria-hidden="true"
      ><span
        ><b>{{ d.label }}</b
        ><span v-if="d.tie" class="muted dial-tie">{{ d.tie }}</span></span
      ><span v-for="w in LABEL_SIZERS" :key="w[0]" class="sizer"
        ><b>{{ w[0] }}</b
        ><span v-if="w[1]" class="dial-tie">{{ w[1] }}</span></span
      ></span
    >
  </span>
</template>

<style scoped>
.dial {
  grid-column: var(--col);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 8px;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--text) 6%, transparent);
}
.dial-face {
  width: 26px;
  height: 15px;
  overflow: visible;
}
.dial-face path {
  fill: none;
  stroke-width: 3;
}
/* Quiet beside a chart: a faint track, what does it in a softened side's color, a tie's tick muted. */
.dial-face .track {
  stroke: color-mix(in srgb, var(--text) 10%, transparent);
}
/* A Speed read: the points giving it, in the color of how it goes. */
.dial-face path.tie {
  stroke: color-mix(in srgb, var(--text) 55%, transparent);
}
.dial-face path.no {
  stroke: var(--dial-no, color-mix(in srgb, var(--text) 35%, transparent));
}
.dial-face .fits {
  stroke: color-mix(in srgb, var(--side) 65%, var(--panel));
}
.dial-face .tie-tick {
  stroke: color-mix(in srgb, var(--text) 55%, transparent);
  stroke-width: 1.5;
}
/* Its points given, or a Speed read: a dot on the strip at them. */
.needle {
  fill: var(--dial-no, color-mix(in srgb, var(--text) 45%, transparent));
}
.needle.fits {
  fill: var(--side);
}
.needle.tie {
  fill: var(--text);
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
.dial-tie {
  margin-left: 4px;
  font-size: 0.875em;
}
</style>
