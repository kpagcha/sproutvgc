<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { SquarePen } from '@lucide/vue'
import type { Slot } from '@/data/tournaments'
import { t } from '@/i18n'
import type { Points } from '@/lib/team'
import ShareTeam from '@/components/ShareTeam.vue'

// What to do with a team that isn't the reader's, under its sets at their right: share it (`ShareTeam`: its link, a
// paste, an image, a button each, one Share button on phones) or open it in the team builder (`open`: whose page it is saves it there). On phones, half the row
// each. A tournament team's (`TeamTools`) and one shared by link (`SharedTeamView`).
defineProps<{
  team: Slot[]
  points?: readonly (Points | null)[]
  link: string
  paste: string
  title: string
  subtitle?: string
  file: string
}>()
defineEmits<{ open: [] }>()
const phone = useMediaQuery('(max-width: 560px)')
</script>

<template>
  <div class="team-tools" :class="{ phone }">
    <ShareTeam :team :points :link :paste :title :subtitle :file />
    <button
      type="button"
      class="btn open-builder"
      :aria-label="phone ? t('builder.openTeam') : undefined"
      @click="$emit('open')"
    >
      <SquarePen :size="14" aria-hidden="true" />{{ t(phone ? 'builder.openTeamShort' : 'builder.openTeam') }}
    </button>
  </div>
</template>

<style scoped>
.team-tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding-inline: 4px;
}
.open-builder {
  font-size: 0.875em;
  font-weight: bold;
}
.team-tools.phone :deep(> .btn) {
  flex: 1 1 0;
  min-height: 38px;
  padding-inline: 4px;
}
</style>
