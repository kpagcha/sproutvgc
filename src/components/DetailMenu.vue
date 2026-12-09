<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { X } from '@lucide/vue'
import { t } from '@/i18n'
import type { Negatable } from '@/lib/filterGroups'
import type { Detail, Term } from '@/lib/searchTerms'
import DetailList from '@/components/DetailList.vue'
import ModalDialog from '@/components/ModalDialog.vue'

// A Pokémon filter's details, on a list of teams (`FilterSearch`, `FilterGroups`): its trigger (the slot) opens a
// drop-down of the items, abilities and moves its sets run to narrow it to a build (`DetailList`). Closed by a press
// outside it or Escape. On phones a dialog over the page instead, as a drop-down there would run past the screen and
// close as the page scrolls to it; there its trigger has no tooltip, tapping it opening what it'd say.
defineProps<{
  term: Negatable<Term>
  candidates: () => readonly Detail[]
  /** How many of the list there'd be with the filter as given. */
  count: (term: Term) => number
  /** The trigger's label, for its tooltip and screen readers. */
  label: string
}>()
const emit = defineEmits<{ change: [term: Term] }>()

const open = ref(false)
const phone = useMediaQuery('(max-width: 899px)')
const hover = useMediaQuery('(hover: hover)')
const root = useTemplateRef<HTMLElement>('root')
function onPointerDown(e: PointerEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open.value = false)
// Opened, moved left by as much as it'd run past the screen's right edge (a chip near the end of its line, on a phone).
const pop = useTemplateRef<HTMLElement>('pop')
const shift = ref(0)
watch(open, async (on) => {
  if (phone.value) return
  if (on) {
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    shift.value = 0
    await nextTick()
    const right = pop.value?.getBoundingClientRect().right ?? 0
    shift.value = Math.max(0, right - (document.documentElement.clientWidth - 8))
  } else {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKey)
  }
})
onBeforeUnmount(() => (open.value = false))
</script>

<template>
  <span ref="root" class="detail-menu">
    <button
      v-tip="hover ? label : undefined"
      type="button"
      class="trigger"
      :class="{ open }"
      :aria-expanded="open"
      :aria-label="label"
      @click.stop="open = !open"
    >
      <slot />
    </button>
    <ModalDialog v-if="phone" v-model:open="open" :label>
      <div class="panel banded detail-card" @click.stop>
        <div class="band">
          <span>{{ label }}</span>
          <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
        <div class="card-body"><DetailList :term :candidates :count @change="emit('change', $event)" /></div>
      </div>
    </ModalDialog>
    <div v-else-if="open" ref="pop" class="pop" :style="shift ? { left: `${-shift}px` } : undefined" @click.stop>
      <DetailList :term :candidates :count @change="emit('change', $event)" />
    </div>
  </span>
</template>

<style scoped>
.detail-menu {
  position: relative;
  display: inline-flex;
}
.trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px dashed var(--border-strong);
  cursor: pointer;
}
.trigger:hover,
.trigger.open {
  border-bottom-color: var(--accent);
}
/* Under the trigger, over the page, as the term options under a search box are: an ink-framed card on a hard shadow,
   its sections one under another, scrolling when long. */
.pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  width: max-content;
  min-width: 200px;
  max-width: min(280px, calc(100vw - 32px));
  max-height: 320px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px 8px;
  font-size: 0.875rem;
  font-weight: normal;
  line-height: 1.3;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard);
  cursor: default;
  /* Type badges at their desktop size on phones too, as small as the text. */
  --icon-scale: 1;
}
/* On phones, the dialog's card: its band naming what it's for, then the list, scrolling when long. */
.detail-card {
  display: flex;
  flex-direction: column;
  max-height: 80dvh;
  margin: 0;
  font-weight: normal;
  text-align: left;
}
:root:root .detail-card.banded > .band {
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
.card-body {
  min-height: 0;
  padding-top: 10px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
