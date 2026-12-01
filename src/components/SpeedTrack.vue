<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import PokemonIcon from '@/components/PokemonIcon'

// The speed solver's answer drawn: a row per Pokémon on one Speed axis, three weights on one line: its whole range,
// Min− to Max+ at its modifiers whatever's worked out, a thin rail; the Speeds what's set of it leaves (`span`), a
// lighter bar in its side's color; where the order puts it (`fit`), solid, full height. One at a single Speed is a
// diamond, a line down the track at it, and the other's stretch where the order holds shaded across the rows. Its icon
// sits over where it is; the numbers are one row under it, the solid part's ends bold, the rail's muted, none twice.
export interface TrackRow {
  s: 'a' | 'b'
  id: PokemonId
  name: string
  whole: readonly [number, number]
  span: readonly [number, number]
  fit: readonly [number, number] | null
}
const props = defineProps<{ rows: readonly TrackRow[] }>()

const axis = computed(() => {
  const lo = Math.min(...props.rows.map((r) => r.whole[0]))
  const hi = Math.max(...props.rows.map((r) => r.whole[1]))
  const pad = Math.max(1, (hi - lo) * 0.02)
  return { from: lo - pad, to: hi + pad }
})
const x = (v: number) => ((v - axis.value.from) / (axis.value.to - axis.value.from)) * 100
const pos = (v: number) => `${x(v)}%`
const width = (r: readonly [number, number]) => `${Math.max(0, x(r[1]) - x(r[0]))}%`
const point = (r: TrackRow) => r.span[0] === r.span[1]

/** Labels closer than this, in percent of the track, are said as one (the solid part's), the rail's left out. */
const NEAR = 7
type Label = { at: number; text: string; strong: boolean; align: 'a-start' | 'a-mid' | 'a-end' }
/** A row's numbers, each end set outward from what it ends so two near ends don't run into each other. */
function labelsOf(r: TrackRow): Label[] {
  const out: Label[] = []
  const strong = point(r) ? ([r.span[0], r.span[0]] as const) : r.fit
  if (strong) {
    const [a, b] = strong
    if (a === b) out.push({ at: a, text: String(a), strong: true, align: 'a-mid' })
    else if (x(b) - x(a) < NEAR) out.push({ at: (a + b) / 2, text: `${a}–${b}`, strong: true, align: 'a-mid' })
    else
      out.push(
        { at: a, text: String(a), strong: true, align: 'a-end' },
        { at: b, text: String(b), strong: true, align: 'a-start' },
      )
  }
  for (const [v, align] of [
    [r.whole[0], 'a-end'],
    [r.whole[1], 'a-start'],
  ] as const)
    if (!strong?.some((y) => Math.abs(x(y) - x(v)) < NEAR)) out.push({ at: v, text: String(v), strong: false, align })
  return out
}
/** Its icon over where it is: the solid part's middle, else what's set leaves. */
const iconAt = (r: TrackRow) => {
  const [a, b] = r.fit ?? r.span
  return x((a + b) / 2)
}
/** The Speeds the rows are at alone: a line down the track at each. */
const guides = computed(() => props.rows.filter(point).map((r) => ({ s: r.s, at: r.span[0] })))
/** One at a single Speed, the other's stretch where the order holds shaded across the rows. */
const shade = computed(() => {
  if (guides.value.length !== 1) return null
  const other = props.rows.find((r) => !point(r))
  return other?.fit ? { s: other.s, range: other.fit } : null
})
</script>

<template>
  <figure class="track" :aria-label="t('reverse.track')">
    <figcaption class="title">{{ t('reverse.track') }}</figcaption>
    <div class="lanes">
      <div class="overlay" aria-hidden="true">
        <span
          v-if="shade"
          class="shade"
          :class="shade.s"
          :style="{ left: pos(shade.range[0]), width: width(shade.range) }"
        />
        <span v-for="g in guides" :key="g.s" class="guide" :class="g.s" :style="{ left: pos(g.at) }" />
      </div>
      <div v-for="r in rows" :key="r.s" class="row" :class="r.s" role="img" :aria-label="r.name">
        <PokemonIcon :id="r.id" class="who" :style="{ left: `${iconAt(r)}%` }" />
        <span class="rail" :style="{ left: pos(r.whole[0]), width: width(r.whole) }" />
        <template v-if="!point(r)">
          <span class="span" :style="{ left: pos(r.span[0]), width: width(r.span) }" />
          <span v-if="r.fit" class="fit" :style="{ left: pos(r.fit[0]), width: width(r.fit) }" />
        </template>
        <span v-else class="diamond" :class="{ out: !r.fit }" :style="{ left: pos(r.span[0]) }" />
        <span
          v-for="l in labelsOf(r)"
          :key="`${l.at}${l.text}`"
          class="label"
          :class="[l.align, { strong: l.strong }]"
          :style="{ left: pos(l.at) }"
          >{{ l.text }}</span
        >
      </div>
    </div>
  </figure>
</template>

<style scoped>
.track {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}
/* As the panel's heading, as the solver's question over it. */
.title {
  font-size: 1.125em;
  font-weight: bold;
}
/* Room at the sides for the rail's numbers, set outward from its ends. */
.lanes {
  position: relative;
  margin-inline: 28px;
}
.overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.guide {
  position: absolute;
  top: 6px;
  bottom: 6px;
  border-left: 1px solid var(--accent);
}
.guide.b {
  border-left: 1px dashed var(--opponent);
}
/* Where the order holds for the other one, shaded across the rows in its color. */
.shade {
  position: absolute;
  top: 6px;
  bottom: 6px;
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}
.shade.b {
  background: color-mix(in srgb, var(--opponent) 12%, transparent);
}
/* A row: its icon over its line, the line, the numbers under it. */
.row {
  --side: var(--accent);
  --line: 30px;
  position: relative;
  height: 54px;
}
.row.b {
  --side: var(--opponent);
}
.who {
  position: absolute;
  bottom: calc(100% - var(--line) + 6px);
  transform: translateX(-50%);
}
.rail,
.span,
.fit {
  position: absolute;
  top: var(--line);
  transform: translateY(-50%);
}
.rail {
  height: 2px;
  background: color-mix(in srgb, var(--text) 30%, transparent);
}
.span {
  height: 6px;
  background: color-mix(in srgb, var(--side) 45%, transparent);
}
.fit {
  height: 12px;
  background: var(--side);
  border: 2px solid var(--ink);
}
.diamond {
  position: absolute;
  top: var(--line);
  width: 14px;
  height: 14px;
  background: var(--side);
  border: 2px solid var(--ink);
  transform: translate(-50%, -50%) rotate(45deg);
}
.diamond.out {
  background: var(--panel);
}
.label {
  position: absolute;
  top: calc(var(--line) + 9px);
  padding-inline: 2px;
  color: var(--muted);
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.label.strong {
  color: var(--text);
  font-weight: bold;
}
.a-mid {
  transform: translateX(-50%);
}
.a-end {
  transform: translateX(-100%);
}
</style>
