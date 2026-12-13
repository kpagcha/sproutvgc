<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { ChevronDown, Database } from '@lucide/vue'
import { datasetKey, defaultSnapshot, metaLabel, regulationLabel, selectedSnapshot } from '@/data/meta'
import { t } from '@/i18n'
import { metaLoading } from '@/composables/useMeta'
import MetaCard from '@/components/MetaCard.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import RegulationNews from '@/components/RegulationNews.vue'
import type { NewsKind } from '@/data/regulationNews'

// The meta's data shown, as a small button saying its regulation alone ("Regulation M-C") that opens its card (`MetaCard`) to see what it is and pick another, in a dialog over the page, on any
// screen (`ModalDialog`: closed by a press around it or Escape), its card scrolling when it's taller than the screen.
// On phones, the button is its icon alone (what it shows read out, and in the card), as the favorites' is. Its icon
// pulses while the data picked loads. Quiet, whatever's shown: it's beside the page's point. What the data is in full
// ("Showdown ladder · Sep 2026 · 1760+") is read out. Showing other data than the latest (an earlier month, another
// regulation's), its border and icon in the warning's color say so. A new regulation's stand-in (the regulation
// before's data, while it has none of its own) isn't old data but the latest there is: plain, a New tag after its name.
// With `news`, a new regulation's news beside it while it's telling it (`RegulationNews`, opening on that kind): what's
// new is about the regulation, as the button is.
defineProps<{ news?: NewsKind }>()
const open = ref(false)

const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = shallowRef(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onBeforeUnmount(() => {
  open.value = false
  phoneQuery.removeEventListener('change', onPhone)
})

const notLatest = computed(
  () =>
    !!selectedSnapshot.value &&
    !!defaultSnapshot.value &&
    datasetKey(selectedSnapshot.value) !== datasetKey(defaultSnapshot.value),
)
/** A new regulation's stand-in, the latest there is for it: marked as new rather than as old. */
const standIn = computed(() => !notLatest.value && !!selectedSnapshot.value?.standIn)
const dataset = computed(() => (selectedSnapshot.value ? regulationLabel(selectedSnapshot.value) : ''))
</script>

<template>
  <div v-if="selectedSnapshot" class="meta-dialog">
    <button
      type="button"
      class="btn small quiet toggle"
      :class="{ 'data-stale': notLatest }"
      :aria-expanded="open"
      aria-haspopup="dialog"
      :aria-label="
        t('meta.pick', { label: metaLabel(selectedSnapshot) }) +
        (notLatest
          ? ` (${t('meta.notLatest')})`
          : standIn
            ? ` (${t('news.tagGapTip', { reg: selectedSnapshot.regulation })})`
            : '')
      "
      :aria-busy="metaLoading"
      @click="open = !open"
    >
      <Database :size="16" class="icon" :class="{ 'meta-pulse': metaLoading }" aria-hidden="true" />
      <template v-if="!phone">
        <span class="dataset">{{ dataset }}</span>
      </template>
      <span v-if="standIn" class="news-tag" aria-hidden="true">{{ t('news.tag') }}</span>
      <ChevronDown :size="14" class="chevron" :class="{ open }" aria-hidden="true" />
    </button>
    <RegulationNews v-if="news" :kind="news" />
    <ModalDialog v-model:open="open" :label="t('meta.data')">
      <MetaCard class="meta-dialog-card" @close="open = false" />
    </ModalDialog>
  </div>
</template>

<style scoped>
.meta-dialog {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* On one line: the icon, the regulation (cut short when the row's tight), and the arrow. */
.toggle {
  position: relative;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  font-weight: normal;
}
.icon {
  flex: none;
}
.dataset {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chevron {
  flex: none;
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
/* Not the latest data: its border and icon in the warning's color, outlined even while quiet (over the quiet
   button's own border, `retro.css`'s, whose rules start with `:root:root`). */
:global(:root:root .btn.quiet.data-stale) {
  border-color: var(--warn);
}
.toggle.data-stale .icon {
  color: var(--warn);
}
/* On phones, its icon alone: as compact as the favorites' star. */
@media (max-width: 720px) {
  .toggle {
    gap: 4px;
    min-height: 0;
    padding: 3px 8px;
  }
}
/* The card, no wider than its rows need, in the middle of the screen: over the dialog's own width for what it holds. */
:global(:root:root .modal-dialog > .meta-dialog-card) {
  max-width: 440px;
}
</style>
