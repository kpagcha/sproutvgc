<script setup lang="ts">
import { ref } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { t } from '@/i18n'
import { copy } from '@/lib/clipboard'

// A damage calc's line, to share: in a box, the way to copy it an icon in its top right corner, the text kept clear of it.
const props = defineProps<{ text: string }>()
const copied = ref(false)
async function share() {
  copied.value = await copy(props.text)
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="desc-row">
    <code class="desc">{{ text }}</code>
    <button
      v-tip.brief="copied ? t('calc.copied') : t('calc.copy')"
      type="button"
      class="copy"
      :class="{ copied }"
      :aria-label="copied ? t('calc.copied') : t('calc.copy')"
      @click="share"
    >
      <component :is="copied ? Check : Copy" :size="14" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.desc-row {
  position: relative;
}
.copy {
  position: absolute;
  top: 3px;
  right: 3px;
  display: flex;
  padding: 3px;
  color: var(--muted);
  background: var(--panel-alt);
  border: 1px solid transparent;
  cursor: pointer;
}
.copy:hover {
  color: var(--text);
  border-color: var(--border);
}
.copy.copied {
  color: var(--good);
}
.desc {
  display: block;
  min-width: 0;
  padding: 4px 32px 4px 6px;
  font-size: 0.95em;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  overflow-wrap: anywhere;
}
</style>
