<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import type { Slot } from '@/data/tournaments'
import CopyPaste from '@/components/CopyPaste.vue'
import OpenInBuilder from '@/components/OpenInBuilder.vue'
import ShareTeamImage from '@/components/ShareTeamImage.vue'

// What to do with a tournament team, under its sets at their right: copy it as a paste (`CopyPaste`), share it as an
// image (`ShareTeamImage`, given what the image says: `image`) or open it in the team builder (`OpenInBuilder`, saved
// there as `name`). On phones, one row across, each button its icon over a short label.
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
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
}
/* Their icons level, a label wrapping on the narrowest. */
.team-tools.phone :deep(> .btn) {
  flex-direction: column;
  justify-content: flex-start;
  gap: 3px;
  min-height: 48px;
  padding: 5px 4px;
  font-size: 0.8125em;
  line-height: 1.2;
  text-align: center;
  white-space: normal;
}
.team-tools.phone :deep(> .btn > svg) {
  width: 18px;
  height: 18px;
}
/* The columns set the button's width: no room kept for the copy's other labels. */
.team-tools.phone :deep(.labels > :not(.shown)) {
  display: none;
}
</style>
