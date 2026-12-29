<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef } from 'vue'
import { Pencil } from '@lucide/vue'
import { t } from '@/i18n'
import type { SideId } from '@/lib/sim/types'
import { SIDE_NAME_MAX, useSideNames } from '@/composables/useSideNames'

// A side's name on its band, a button turning into a box to change it: Enter or leaving it keeps it, Escape doesn't.
const props = defineProps<{ side: SideId }>()
const { names, rename } = useSideNames()
const draft = shallowRef<string | null>(null)
const box = useTemplateRef<HTMLInputElement>('box')
const button = useTemplateRef<HTMLButtonElement>('button')
async function edit() {
  draft.value = names.value[props.side]
  await nextTick()
  box.value?.select()
}
/** `focus`, by the keyboard: back on the button, rather than nowhere. */
async function close(keep: boolean, focus = false) {
  if (draft.value === null) return
  if (keep) rename(props.side, draft.value)
  draft.value = null
  if (!focus) return
  await nextTick()
  button.value?.focus({ preventScroll: true })
}
</script>

<template>
  <h3>
    <input
      v-if="draft !== null"
      ref="box"
      v-model="draft"
      type="text"
      :maxlength="SIDE_NAME_MAX"
      :aria-label="t('sim.renameSide')"
      @keydown.enter.prevent="close(true, true)"
      @keydown.esc.prevent.stop="close(false, true)"
      @blur="close(true)"
    />
    <button v-else ref="button" type="button" @click="edit">
      <span>{{ names[side] }}</span
      ><Pencil :size="12" aria-hidden="true" /><span class="sr-only">{{ t('sim.renameSide') }}</span>
    </button>
  </h3>
</template>

<style scoped>
/* Whole, what's on its side going on to the next line. */
h3 {
  flex: 1 0 auto;
  max-width: 100%;
  margin: 0;
  font-size: 1em;
}
button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-height: 22px;
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
button > span:first-child {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
button :deep(svg) {
  flex: none;
  opacity: 0.75;
}
button:hover :deep(svg) {
  opacity: 1;
}
input {
  width: min(100%, 14em);
  height: 22px;
  padding: 0 4px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--ink);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 720px) {
  button,
  input {
    min-height: 30px;
  }
  /* Smaller, an iPhone zooms in on it. */
  input {
    font-size: 16px;
  }
}
</style>
