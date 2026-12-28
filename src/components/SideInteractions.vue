<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { t } from '@/i18n'
import type { SideInfo } from '@/lib/interactions'
import InfoRows from '@/components/InfoRows.vue'

// `strip`: its heading, on a strip across the page's panel, which folds it when there's nothing key in it.
defineProps<{ info: SideInfo; strip?: string }>()

// The key interactions up front; the rest collapsed, with the less common ones at the bottom. Whether it's open is
// remembered across visits (and shared by every side).
const OPEN_KEY = 'sproutvgc.info.other'
function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}
const open = ref(readOpen())
function onToggle(e: Event) {
  open.value = (e.target as HTMLDetailsElement).open
  try {
    localStorage.setItem(OPEN_KEY, open.value ? '1' : '0')
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
}
</script>

<template>
  <h3 v-if="strip && info.major.length" class="part-strip">{{ strip }}</h3>
  <InfoRows v-if="info.major.length" :rows="info.major" />
  <details
    v-if="info.other.length || info.minor.length || info.more.length"
    class="less"
    :class="{ folding: strip && !info.major.length }"
    :open="open"
    @toggle="onToggle"
  >
    <summary v-if="strip && !info.major.length" class="part-strip">
      <h3>{{ strip }}</h3>
      <ChevronDown :size="16" class="fold-chev" aria-hidden="true" />
    </summary>
    <summary v-else class="muted">{{ t('info.other') }}</summary>
    <InfoRows v-if="info.other.length" :rows="info.other" />
    <div v-if="info.minor.length || info.more.length" :class="{ more: info.other.length }">
      <p v-if="info.other.length" class="muted">{{ t('info.less') }}</p>
      <InfoRows v-if="info.minor.length" :rows="info.minor" />
      <InfoRows v-if="info.more.length" :rows="info.more" />
    </div>
  </details>
</template>

<style scoped>
.less:not(.folding) {
  font-size: calc(12px * var(--text-scale));
}
.info + .less {
  margin-top: 10px;
}
.info + .info {
  margin-top: 6px;
}
.less:not(.folding) summary {
  cursor: pointer;
  width: fit-content;
}
.less:not(.folding)[open] summary {
  margin-bottom: 8px;
}
.more {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--border);
}
.more p {
  margin: 0 0 6px;
}
/* Folded, its strip is the foot of its panel. */
:root:root:root:root .look .folding:not([open]) > .part-strip {
  margin-bottom: calc(-1 * var(--panel-pad));
  border-bottom: 0;
}
</style>
