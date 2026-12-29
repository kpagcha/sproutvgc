<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// A shelf at an end of a tiers' ladder (`SpeedOdds`, `TierLadder`): those yours is all but always ahead of, or behind,
// folded to their icons over their one number, a tap measuring yours against one (`pick`; its page still opens in a new
// tab). Its heading folds and unfolds it (`toggle`); unfolded, the ladder draws their rows after it.
defineProps<{
  label: string
  /** Who's ahead: its wash. */
  side: 'yours' | 'theirs'
  rows: readonly {
    key: string
    id: PokemonId
    species: string
    forme?: string
    /** The number under its icon. */
    speed?: number
    label?: string
    boost?: boolean
  }[]
  open: boolean
}>()
const emit = defineEmits<{ toggle: []; pick: [event: MouseEvent, key: string] }>()
const canHover = window.matchMedia('(hover: hover)').matches
const nameOf = (r: { species: string; forme?: string }) => [r.species, r.forme].filter(Boolean).join(' ')
</script>

<template>
  <li class="shelf" :class="side">
    <button type="button" class="shelf-head" :aria-expanded="open" @click="emit('toggle')">
      <strong>{{ label }}</strong
      ><span class="count">{{ rows.length }}</span
      ><ChevronDown :size="18" class="chevron" :class="{ open }" aria-hidden="true" />
    </button>
    <div v-if="!open" class="shelf-mons">
      <AppLink
        v-for="r in rows"
        :key="r.key"
        v-tip:shelf="canHover && nameOf(r)"
        :to="{ name: 'metaPokemon', params: { id: r.id } }"
        class="shelf-mon no-lift"
        :class="{ boost: r.boost }"
        :aria-label="`${nameOf(r)}, ${r.label ?? r.speed}`"
        @click.capture="emit('pick', $event, r.key)"
        ><PokemonIcon :id="r.id" /><span class="num" aria-hidden="true">{{ r.label ?? r.speed }}</span></AppLink
      >
    </div>
  </li>
</template>

<style scoped>
/* Washed in the color of who's ahead, their count beside their name, its arrow folding them. */
.shelf {
  margin-inline: calc(-1 * var(--panel-pad));
  padding: 2px var(--panel-pad) 8px;
  border-top: 1px solid var(--line);
}
.shelf.theirs {
  background: color-mix(in srgb, var(--opponent) 9%, var(--panel));
}
.shelf.yours {
  background: color-mix(in srgb, var(--accent) 9%, var(--panel));
}
.shelf-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 38px;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.shelf:has(.shelf-head[aria-expanded='true']) {
  padding-bottom: 2px;
}
.count {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.chevron {
  flex: none;
  transition: rotate 0.15s;
}
/* Its arrow right after its name, in the text's color, so it reads as what opens the shelf. */
.shelf-head:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.chevron.open {
  rotate: 180deg;
}
.shelf-mons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
  gap: 2px;
}
.shelf-mon {
  display: grid;
  justify-items: center;
  padding: 1px 0 3px;
  color: var(--text);
}
.shelf-mon:hover {
  text-decoration: none;
  background: var(--hover);
}
.shelf-mon.boost {
  outline: 1px dashed var(--muted);
  outline-offset: -1px;
}
.shelf-mon .num {
  font-size: 0.85em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
:is(.shelf-head, .shelf-mon):focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
