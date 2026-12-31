<script setup lang="ts">
import { ChevronDown, Plus } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { refName } from '@/i18n/refName'
import PokemonIcon from '@/components/PokemonIcon'

// What opens a drawer's picking (the speed pages', `SpeedPickDrawer`): drawn as a field, the one picked's icon and name
// in it and an arrow at its end, or none picked a plus and what it asks for in a dashed box, as the damage calculator's
// (`CalcSide`'s `pick-mon`). With `find`, it adds to what a list shows rather than picking one: drawn as the site's search
// box, with the key the page opens it with (`hotkey`) hinted at in it, where there's a keyboard.
defineProps<{ id: PokemonId | null; placeholder: string; find?: boolean; hotkey?: string }>()
</script>

<template>
  <button type="button" class="pick-field" :class="{ empty: !id && !find, find }" :aria-keyshortcuts="hotkey">
    <PokemonIcon v-if="id" :id />
    <Plus v-else-if="!find" class="who" :size="18" aria-hidden="true" />
    <span class="pick-name">{{ id ? refName(pokemon(id)) : placeholder }}</span>
    <ChevronDown v-if="id" class="caret" :size="16" aria-hidden="true" />
    <kbd v-if="hotkey" class="hotkey" aria-hidden="true">{{ hotkey }}</kbd>
  </button>
</template>

<style scoped>
.pick-field {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 36px;
  padding: 2px 8px 2px 4px;
  font: inherit;
  font-weight: bold;
  color: inherit;
  text-align: left;
  background: var(--panel);
  border: 1px solid var(--border-strong, var(--border));
  cursor: pointer;
}
.pick-field:hover,
.pick-field:focus-visible {
  background: var(--panel-alt);
}
.pick-field.empty {
  gap: 8px;
  padding: 6px 12px;
  color: var(--muted);
  border: 2px dashed var(--border);
}
.pick-field.empty:hover,
.pick-field.empty:focus-visible {
  color: var(--link);
  background: var(--panel);
  border-color: var(--link);
}
/* As the site's search box, its placeholder muted. */
.pick-field.find {
  padding: 6px 8px;
  font-weight: normal;
  color: var(--muted);
  background: var(--panel-alt);
}
.pick-field.find:hover {
  background: var(--hover);
}
.hotkey {
  flex: none;
  min-width: 18px;
  padding: 2px 4px;
  font:
    11px/1 Verdana,
    sans-serif;
  text-align: center;
  border: 1px solid var(--border);
  border-radius: 2px;
}
@media (hover: none) and (pointer: coarse) {
  .hotkey {
    display: none;
  }
}
.who {
  flex: none;
}
.pick-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.caret {
  flex: none;
  color: var(--muted);
}
</style>
