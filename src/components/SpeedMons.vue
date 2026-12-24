<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { useElementSize } from '@vueuse/core'
import { pokemon } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { META_LINKS } from '@/lib/links'
import type { MetaSpeed } from '@/lib/metaSpeeds'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// The meta's most used Pokémon under a Pokémon's Speeds (`SpeedSpread`'s slot, on its axis: `lo`, `span`), each its icon
// over its most common Speed, stacked down where they'd overlap, the more used nearer the axis; a line down them at the
// Pokémon's own most common Speed (`mine`), those slower than it on its side's wash, those faster on the other's. One past
// the axis's end is at it, marked so. Each
// leads to its meta page, its name and Speed on hover.
const props = defineProps<{ mons: readonly MetaSpeed[]; lo: number; span: number; mine: number }>()

const ICON = 40
const NEAR = 34
const ROW = 44
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const x = (speed: number) => ((speed - props.lo) / props.span) * width.value
const placed = computed(() => {
  if (!width.value) return []
  const rows: number[][] = []
  return props.mons.map((m) => {
    const at = Math.min(Math.max(x(m.speed), ICON / 2), width.value - ICON / 2)
    let row = rows.findIndex((r) => r.every((o) => Math.abs(o - at) >= NEAR))
    if (row < 0) row = rows.push([]) - 1
    rows[row]!.push(at)
    return {
      ...m,
      at,
      row,
      past: x(m.speed) > width.value,
      tone: m.speed < props.mine ? 'slower' : m.speed > props.mine ? 'faster' : 'tie',
    }
  })
})
const height = computed(() => (Math.max(0, ...placed.value.map((p) => p.row)) + 1) * ROW)
const tip = (m: MetaSpeed) =>
  t(m.estimated ? 'usageMon.monSpeedAbout' : 'usageMon.monSpeed', { name: refName(pokemon(m.id)), speed: m.speed })
const route = useRoute()
const metaLinks = inject(META_LINKS, null)
const meta = computed(() => metaLinks?.() ?? route.query.meta)
</script>

<template>
  <div ref="box" class="speed-mons" :style="{ height: `${height}px`, '--mine': `${x(mine)}px` }">
    <ul>
      <li v-for="m in placed" :key="m.id" :class="m.tone" :style="{ left: `${m.at}px`, top: `${m.row * ROW}px` }">
        <AppLink
          v-tip:group="tip(m)"
          :to="{ name: 'metaPokemon', params: { id: m.id }, query: { meta } }"
          :aria-label="tip(m)"
          ><PokemonIcon :id="m.id" /><span class="speed"
            >{{ m.estimated ? '~' : '' }}{{ m.speed }}{{ m.past ? ' ▸' : '' }}</span
          ></AppLink
        >
      </li>
    </ul>
  </div>
</template>

<style scoped>
.speed-mons {
  --icon-scale: 1;
  position: relative;
  padding: 2px 0;
  box-sizing: content-box;
  background: linear-gradient(
    to right,
    color-mix(in srgb, var(--accent) 9%, transparent) var(--mine),
    color-mix(in srgb, var(--opponent) 9%, transparent) var(--mine)
  );
}
/* Its own most common Speed. */
.speed-mons::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--mine);
  border-left: 2px dashed color-mix(in srgb, var(--text) 45%, transparent);
  translate: -50% 0;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  position: absolute;
  width: 40px;
  margin-top: 2px;
  translate: -50% 0;
}
li:hover {
  z-index: 1;
}
a {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-decoration: none;
  color: inherit;
}
.speed {
  font-size: 0.7em;
  font-weight: bold;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.slower .speed {
  color: var(--accent);
}
.faster .speed {
  color: var(--bad);
}
</style>
