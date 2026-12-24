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

// The meta's most used Pokémon over a Pokémon's Speeds (`SpeedSpread`'s slot, on its axis: `lo`, `span`), each its icon
// at its most common Speed, piled up from the axis where they'd overlap, over its marks (`bars`) rather than hiding them,
// the more used the lower; a line up through them at the Pokémon's own most common Speed (`mine`), the plot behind
// those slower than it on its side's wash, behind those faster on the other's. One past the axis's end is at it, marked
// so. Each leads to its meta page, its name and Speed on hover.
const props = defineProps<{
  mons: readonly MetaSpeed[]
  lo: number
  span: number
  mine: number
  bars: readonly { speed: number; height: number }[]
}>()

const ICON = 40
const NEAR = 34
const ROW = 41
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const x = (speed: number) => ((speed - props.lo) / props.span) * width.value
const placed = computed(() => {
  if (!width.value) return []
  const put: { at: number; y: number }[] = []
  const tallest = props.bars.map((b) => ({ at: x(b.speed), h: b.height }))
  return props.mons.map((m) => {
    const at = Math.min(Math.max(x(m.speed), ICON / 2), width.value - ICON / 2)
    // The lowest place clear of the marks under it and of those already there.
    let y = Math.max(3, ...tallest.filter((b) => Math.abs(b.at - at) < NEAR / 2).map((b) => b.h + 1))
    for (const o of put.filter((o) => Math.abs(o.at - at) < NEAR).sort((a, b) => a.y - b.y))
      if (y < o.y + ROW && y + ROW > o.y) y = o.y + ROW
    put.push({ at, y })
    return {
      ...m,
      at,
      y,
      past: x(m.speed) > width.value,
      tone: m.speed < props.mine ? 'slower' : m.speed > props.mine ? 'faster' : 'tie',
    }
  })
})
const height = computed(() => Math.max(64, ...placed.value.map((p) => p.y + ROW)) + 2)
const tip = (m: MetaSpeed) =>
  t(m.estimated ? 'usageMon.monSpeedAbout' : 'usageMon.monSpeed', { name: refName(pokemon(m.id)), speed: m.speed })
const route = useRoute()
const metaLinks = inject(META_LINKS, null)
const meta = computed(() => metaLinks?.() ?? route.query.meta)
</script>

<template>
  <div ref="box" class="speed-mons" :style="{ height: `${height}px`, '--mine': `${x(mine)}px` }">
    <ul>
      <li v-for="m in placed" :key="m.id" :class="m.tone" :style="{ left: `${m.at}px`, bottom: `${m.y}px` }">
        <AppLink
          data-over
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
  z-index: 1;
  translate: -50% 0;
}
li:hover {
  z-index: 2;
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
