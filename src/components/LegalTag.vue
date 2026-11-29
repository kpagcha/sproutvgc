<script setup lang="ts">
import { t } from '@/i18n'

// In a family's data (every regulation of it added up, "All of Regulation M"), a Pokémon legal in only some of them:
// how many, in short, and which on hover. Its usage is over all of their battles, so it reads low: the tag says why.
const props = defineProps<{ legalIn: readonly string[]; regulations: readonly string[] }>()
const tip = () => t('meta.legalInTip', { regs: props.legalIn.join(', '), total: props.regulations.length })
</script>

<template>
  <span v-tip="tip()" class="legal-tag" :aria-label="t('meta.legalIn', { regs: legalIn.join(', ') })">{{
    t('meta.legalInShort', { n: legalIn.length, total: regulations.length })
  }}</span>
</template>

<style scoped>
/* Small and quiet after the name, dashed: a caveat on its numbers, not news. */
.legal-tag {
  flex: none;
  padding: 0 4px;
  font-size: 0.75em;
  line-height: 1.5;
  color: var(--muted);
  border: 1px dashed currentColor;
  white-space: nowrap;
}
</style>
