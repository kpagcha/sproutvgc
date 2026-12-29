<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { BROUGHT } from '@/lib/team'
import BroughtIcons from '@/components/BroughtIcons.vue'
import PokemonIcon from '@/components/PokemonIcon'

// On a panel of the team builder, beside its title: which Pokémon it counts, the whole team or those brought, a button
// that opens into the team's six (`BroughtIcons`) in its own place (on phones across its title's row), over nothing the panel says, to pick them there as in
// the strip at the page's top. Closed by its arrow, a press outside it or Escape. None for a team that's brought whole.
const props = defineProps<{ slots: readonly { slot: number; id: PokemonId }[] }>()
const brought = defineModel<readonly number[]>({ required: true })

const picked = computed(() => props.slots.filter((s) => brought.value.includes(s.slot)))
const shown = computed(() => props.slots.length > BROUGHT || picked.value.length > 0)
const names = computed(() => picked.value.map((s) => refName(pokemon(s.id))).join(', '))

const open = shallowRef(false)
const root = useTemplateRef<HTMLElement>('root')
async function set(on: boolean, focus = true) {
  open.value = on
  await nextTick()
  if (focus) root.value?.querySelector<HTMLElement>(on ? '.mon:not(:disabled)' : '.counts')?.focus()
}
function onPointerDown(e: PointerEvent) {
  if (!root.value?.contains(e.target as Node)) void set(false, false)
}
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void set(false)
function unlisten() {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKey)
}
watch(open, (on) => {
  unlisten()
  if (!on) return
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(unlisten)
</script>

<template>
  <span v-if="shown || open" ref="root" class="brought-menu">
    <button v-if="!open" type="button" class="counts" aria-expanded="false" @click="set(true)">
      <template v-if="picked.length">
        <span class="sr-only">{{ t('builder.bring.picked', { names }) }}</span>
        <span class="icons"><PokemonIcon v-for="s in picked" :id="s.id" :key="s.slot" :scale="0.75" /></span>
      </template>
      <template v-else>
        <span class="all long">{{ t('builder.bring.allMons', { n: slots.length }) }}</span>
        <span class="all short">{{ t('builder.bring.all', { n: slots.length }) }}</span>
        <b>{{ t('builder.bring.pick', { n: BROUGHT }) }}</b>
      </template>
      <ChevronDown class="arrow" :size="14" aria-hidden="true" />
    </button>
    <span v-else class="picks">
      <BroughtIcons v-model="brought" :slots />
      <button
        type="button"
        class="close"
        aria-expanded="true"
        :aria-label="t('builder.bring.done')"
        @click="set(false)"
      >
        <ChevronDown class="arrow up" :size="14" aria-hidden="true" />
      </button>
    </span>
  </span>
</template>

<style scoped>
.brought-menu {
  display: inline-flex;
  height: 30px;
  font-size: calc(12px * var(--text-scale, 1));
  font-weight: normal;
  letter-spacing: 0;
  text-transform: none;
}
.counts {
  display: flex;
  gap: 7px;
  align-items: center;
  padding: 0 7px 0 9px;
  font: inherit;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.counts:hover,
.close:hover {
  background: var(--hover);
}
.counts:active {
  box-shadow: var(--sunk);
}
.counts:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.close:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.all,
.arrow {
  color: var(--muted);
}
.short {
  display: none;
}
.icons {
  display: flex;
  margin: 0 -2px;
}
/* Open: the six where the button was, its arrow in the same place, turned. */
.picks {
  display: flex;
}
.close {
  display: flex;
  align-items: center;
  padding: 0 7px;
  background: var(--cell);
  border: 1px solid var(--ink);
  border-left: 0;
  cursor: pointer;
}
.up {
  transform: rotate(180deg);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (max-width: 720px) {
  .brought-menu {
    height: 34px;
  }
  .long {
    display: none;
  }
  .short {
    display: inline;
  }
  /* The six across the title's row, in place of it: there's no room for both. The panel says which row
     (`position`). */
  .picks {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 1;
    height: 34px;
  }
  .picks > .mons {
    flex: 1;
    min-width: 0;
  }
  .picks :deep(.mon) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
}
</style>
