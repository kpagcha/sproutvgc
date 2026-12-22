<script setup lang="ts">
import { computed } from 'vue'
import { t, type MessageKey } from '@/i18n'
import { useAccount } from '@/composables/useAccount'
import type { SyncKey } from '@/lib/syncBus'

// A line where something synced is shown, only while it isn't syncing: offline, or the last round failed, with Try
// again. Nothing when all is well, nor signed out.
const props = defineProps<{ part: SyncKey }>()

const { sync, retrySync } = useAccount()
const problem = computed(() => {
  const s = sync.value?.status[props.part]
  return s === 'offline' || s === 'error' ? s : null
})
const MESSAGES: Record<SyncKey, Record<'offline' | 'error', MessageKey>> = {
  teams: { offline: 'builder.sync.offline', error: 'builder.sync.error' },
  favorites: { offline: 'favorites.sync.offline', error: 'favorites.sync.error' },
  'quiz.types': { offline: 'quiz.sync.offline', error: 'quiz.sync.error' },
  'quiz.speed': { offline: 'quiz.sync.offline', error: 'quiz.sync.error' },
}
</script>

<template>
  <p v-if="problem" class="sync-note muted">
    {{ t(MESSAGES[part][problem]) }}
    <button v-if="problem === 'error'" type="button" class="btn quiet small" @click="retrySync">
      {{ t('builder.sync.retry') }}
    </button>
  </p>
</template>

<style scoped>
.sync-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 8px 0 0;
  font-size: 0.85em;
}
</style>
