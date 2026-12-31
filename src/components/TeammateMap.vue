<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { useElementSize } from '@vueuse/core'
import { available, pokemon, type PokemonId } from '@/data/dex'
import { shareText } from '@/data/meta'
import { POKEMON, splitForme } from '@/data/pokemon'
import { TYPE_COLORS } from '@/data/typeColors'
import { refName } from '@/i18n/refName'
import { META_LINKS } from '@/lib/links'
import { treemap } from '@/lib/treemap'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// A Pokémon's teammates as a grid filling the panel, each cell as large as its share of its teams (`treemap`), tinted
// in its types' colors (two, a half each, cut across), the most common first: its icon, name (its forme under it; in the smallest cells, on hover alone) and share,
// leading to its meta page, as `TeammateList`'s rows do. Those the dex hasn't, or with no share, left out.
const props = defineProps<{
  mates: readonly { id: PokemonId; share?: number }[]
  /** Its shares told as how many of this many sets (`shareText`), when they're too few for percentages. */
  of?: number
}>()

const shown = computed(() =>
  props.mates
    .filter((x) => x.share && available(pokemon(x.id)))
    .map((x) => ({ id: x.id, share: x.share!, ...splitForme(x.id, refName(pokemon(x.id))) })),
)
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
/** Wide, a low band; narrower, taller, for the smallest cells to hold a name. */
const height = computed(() => (width.value > 720 ? 250 : width.value > 480 ? 320 : 440))
const cells = computed(() => {
  if (!width.value) return []
  const rects = treemap(
    shown.value.map((x) => x.share),
    width.value,
    height.value,
  )
  return shown.value.map((x, i) => {
    const r = rects[i]!
    const [a, b] = POKEMON[x.id].types
    return {
      ...x,
      large: r.w >= 150 && r.h >= 110,
      small: r.w < 100 || r.h < 92,
      tiny: r.w < 72 || r.h < 72,
      flat: r.h < 52,
      style: {
        left: `${r.x}px`,
        top: `${r.y}px`,
        width: `${r.w}px`,
        height: `${r.h}px`,
        '--a': TYPE_COLORS[a!],
        '--b': TYPE_COLORS[b ?? a!],
      },
    }
  })
})
const route = useRoute()
const metaLinks = inject(META_LINKS, null)
const meta = computed(() => metaLinks?.() ?? route.query.meta)
</script>

<template>
  <ul ref="box" class="teammate-map" :style="{ height: `${height}px` }">
    <li v-for="x in cells" :key="x.id" class="spot" :style="x.style">
      <AppLink
        :to="{ name: 'metaPokemon', params: { id: x.id }, query: { meta } }"
        class="cell"
        :class="{ large: x.large, small: x.small, flat: x.flat }"
        v-tip:group="x.tiny ? refName(pokemon(x.id)) : false"
        :aria-label="`${refName(pokemon(x.id))}, ${shareText(x.share, of)}`"
      >
        <PokemonIcon :id="x.id" :scale="x.large ? 1.5 : x.small ? 0.75 : 1" />
        <span v-if="!x.tiny" class="name">{{ x.species }}</span>
        <span v-if="x.forme && !x.tiny" class="forme muted">{{ x.forme }}</span>
        <span class="share">{{ shareText(x.share, of) }}</span>
      </AppLink>
    </li>
  </ul>
</template>

<style scoped>
.teammate-map {
  /* The icons at their desktop size on phones too: their bigger ones leave the names no room. */
  --icon-scale: 1;
  position: relative;
  margin: 0;
  padding: 0;
  list-style: none;
}
.spot {
  position: absolute;
  padding: 2px;
}
.cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow: hidden;
  padding: 2px;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  color: var(--text);
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--a) 32%, var(--panel)) 50%,
    color-mix(in srgb, var(--b) 32%, var(--panel)) 50%
  );
  border: 1px solid var(--border);
}
.cell:is(:hover, :focus-visible) {
  border-color: var(--accent);
}
.cell:hover .name {
  text-decoration: underline;
}
.name {
  max-width: 100%;
  overflow: hidden;
  font-weight: bold;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.forme {
  font-size: 0.8em;
}
.share {
  font-variant-numeric: tabular-nums;
}
.large {
  font-size: 1.15em;
}
.small {
  font-size: 0.8em;
}
/* Too low for its share under its icon: beside it. */
.flat {
  flex-direction: row;
  gap: 4px;
}
</style>
