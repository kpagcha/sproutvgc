<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import { parsePaste } from '@/lib/pokepaste'
import { isEmpty, type Member } from '@/lib/team'
import ModalDialog from '@/components/ModalDialog.vue'

// Load from paste: one Pokémon's set in Showdown's format, its first Pokémon read (`parsePaste`) and handed to the page
// (`load`), or said it couldn't be. The damage calculator's, the team builder's and the speed pages' pickers'. Or a whole team (`team`, handed over as
// `loadTeam`): the battle simulator's.
const open = defineModel<boolean>('open', { required: true })
defineProps<{ team?: boolean }>()
const emit = defineEmits<{ load: [member: Member]; loadTeam: [members: Member[]] }>()

const pasted = shallowRef('')
const failed = shallowRef(false)
watch(open, () => {
  pasted.value = ''
  failed.value = false
})
function load() {
  const read = parsePaste(pasted.value).members.filter((m) => !isEmpty(m))
  const first = read[0]
  if (!first) return void (failed.value = true)
  emit('load', first)
  emit('loadTeam', read)
  open.value = false
}
</script>

<template>
  <ModalDialog v-model:open="open" :label="t('calc.paste')">
    <div class="panel import">
      <h2>{{ t('calc.paste') }}</h2>
      <p class="muted">{{ t(team ? 'builder.importHint' : 'calc.pasteHint') }}</p>
      <textarea v-model="pasted" rows="10" spellcheck="false" :aria-label="t('calc.paste')"></textarea>
      <p v-if="failed" class="problem">{{ t('calc.pasteFailed') }}</p>
      <div class="actions">
        <button type="button" class="btn" @click="open = false">{{ t('builder.cancel') }}</button>
        <button type="button" class="btn primary" :disabled="!pasted.trim()" @click="load">
          {{ t('builder.importGo') }}
        </button>
      </div>
    </div>
  </ModalDialog>
</template>

<style scoped>
.import {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(480px, 100vw - 24px);
}
.import h2,
.import p {
  margin: 0;
}
.import textarea {
  width: 100%;
  font-family: ui-monospace, monospace;
  font-size: 0.9em;
}
.problem {
  color: var(--bad);
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
/* Smaller, an iPhone zooms in on it. */
@media (max-width: 720px) {
  .import textarea {
    font-size: 16px;
  }
}
</style>
