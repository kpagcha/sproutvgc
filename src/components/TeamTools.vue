<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { Slot } from '@/data/tournaments'
import CopyPaste from '@/components/CopyPaste.vue'
import OpenInBuilder from '@/components/OpenInBuilder.vue'
import ShareTeamImage from '@/components/ShareTeamImage.vue'

// What to do with a tournament team, under its sets at their right: copy it as a paste (`CopyPaste`), share it as an
// image (`ShareTeamImage`, given what the image says: `image`) or open it in the team builder (`OpenInBuilder`, saved
// there as `name`). On phones, one row across, each button its icon and a short label.
defineProps<{
  team: Slot[]
  name: string
  image?: { title: string; subtitle: string; file: string }
}>()
const phone = useMediaQuery('(max-width: 560px)')
</script>

<template>
  <div class="team-tools" :class="{ phone }">
    <CopyPaste :team :short="phone" />
    <ShareTeamImage v-if="image" :team v-bind="image" />
    <OpenInBuilder :team :name :short="phone" />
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
.team-tools.phone {
  flex-wrap: nowrap;
  gap: 6px;
}
/* Across the row, each as wide as its label needs, the room left shared; a label wrapping on the narrowest. */
.team-tools.phone :deep(> .btn) {
  flex: 1 1 auto;
  min-height: 38px;
  padding: 4px;
  font-size: 0.8125em;
  line-height: 1.2;
  white-space: normal;
}
.team-tools.phone :deep(> .btn > svg) {
  flex: none;
}
.team-tools.phone :deep(.labels) {
  text-align: left;
}
/* Room kept for "Copied", so copying moves nothing, not for the longer failure. */
.team-tools.phone :deep(.labels > :last-child:not(.shown)) {
  display: none;
}
</style>
