<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { ChevronRight, X } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import ModalDialog from '@/components/ModalDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// The Pokémon found on a tiers page, when too many for a row of chips (`FOUND_INLINE` there): one button, their icons
// fanned out and how many, opening a dialog of them, each a tile with its cross letting it go (`locate`, a tap on its
// name finding its row, closing the dialog), and Remove all at its foot.
const props = defineProps<{ ids: readonly PokemonId[]; mine?: PokemonId | null; locate?: boolean }>()
const emit = defineEmits<{ remove: [id: PokemonId]; clear: []; locate: [id: PokemonId] }>()
const open = shallowRef(false)
// None left (the last let go, or all of them): nothing to show.
watch(
  () => props.ids.length,
  (n) => n || (open.value = false),
)
const FAN = 4
const name = (id: PokemonId) => refName(pokemon(id))
function find(id: PokemonId) {
  if (!props.locate) return
  open.value = false
  emit('locate', id)
}
function clear() {
  open.value = false
  emit('clear')
}
</script>

<template>
  <button type="button" class="btn small found-stack" aria-haspopup="dialog" @click="open = true">
    <span class="fan" aria-hidden="true">
      <span v-for="id in ids.slice(0, FAN)" :key="id" class="fan-icon"><PokemonIcon :id /></span>
    </span>
    <span>{{ t('speed.foundCount', { n: ids.length }) }}</span>
    <ChevronRight :size="14" aria-hidden="true" />
  </button>
  <ModalDialog v-model:open="open" :label="t('speed.foundLabel')">
    <div class="panel banded found-card">
      <div class="band">
        <span>{{ t('speed.foundCount', { n: ids.length }) }}</span>
        <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
      <ul class="tiles">
        <li v-for="id in ids" :key="id" class="tile" :class="{ mine: id === mine }">
          <component
            :is="locate ? 'button' : 'span'"
            :type="locate ? 'button' : undefined"
            class="tile-name"
            :aria-label="locate ? t('speed.vsLocate') : undefined"
            @click="find(id)"
          >
            <PokemonIcon :id /><span class="label">{{ name(id) }}</span>
          </component>
          <button
            type="button"
            class="tile-remove"
            :aria-label="t('speed.unfind', { name: name(id) })"
            @click="emit('remove', id)"
          >
            <X :size="14" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <div class="foot">
        <button type="button" class="btn small" @click="clear">{{ t('speed.unfindAll') }}</button>
      </div>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Their icons fanned out, each over the one before, then how many. */
.found-stack {
  gap: 6px;
  font-weight: bold;
}
.fan {
  display: inline-flex;
  align-items: center;
  height: 24px;
}
.fan-icon {
  display: inline-flex;
  margin-right: -16px;
  transition: transform 0.15s;
}
.fan-icon:last-child {
  margin-right: 0;
}
.found-stack:hover .fan-icon:nth-child(odd) {
  transform: translateY(-2px);
}
@media (prefers-reduced-motion: reduce) {
  .fan-icon {
    transition: none;
  }
}

.found-card {
  display: flex;
  flex-direction: column;
  width: min(520px, calc(100vw - 32px));
  min-height: 0;
  margin: 0;
}
:root:root .found-card.banded > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 0;
  font-weight: bold;
}
.close {
  min-height: 0;
  padding: 2px 4px;
}
/* The tiles, as many to a row as fit, scrolling when they don't fit the screen. */
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 6px;
  min-height: 0;
  max-height: min(60vh, 480px);
  margin: 12px calc(-1 * var(--panel-pad)) 0 0;
  padding: 0 var(--panel-pad) 0 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.tile {
  display: flex;
  min-width: 0;
  border: 1px solid var(--border);
  background: var(--bg);
}
.tile.mine {
  border-color: var(--accent);
}
.tile-name,
.tile-remove {
  display: inline-flex;
  align-items: center;
  font: inherit;
  font-size: 0.9em;
  color: var(--text);
  background: none;
  border: none;
}
.tile-name {
  flex: 1;
  min-width: 0;
  gap: 2px;
  padding: 2px 6px 2px 0;
  text-align: left;
}
button.tile-name {
  cursor: pointer;
}
button.tile-name:hover,
.tile-remove:hover {
  background: var(--hover);
}
.label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tile-remove {
  flex: none;
  padding: 0 8px;
  border-left: 1px solid var(--border);
  cursor: pointer;
}
.foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
</style>
