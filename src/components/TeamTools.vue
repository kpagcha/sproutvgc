<script setup lang="ts">
import { computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { eventOf, type Slot } from '@/data/tournaments'
import { t } from '@/i18n'
import OpenInBuilder from '@/components/OpenInBuilder.vue'
import ShareTournamentTeam from '@/components/ShareTournamentTeam.vue'

// What to do with a tournament team, under its sets at their right: share it (`ShareTournamentTeam`: its page's link, a
// paste, an image) or open it in the team builder (`OpenInBuilder`, saved there under its player and event). On phones,
// half the row each.
const props = defineProps<{
  team: Slot[]
  /** The event's ID. */
  event: string
  player: string
  placing: number
  wins: number
  losses: number
}>()
const eventName = computed(() => eventOf(props.event)?.name ?? '')
const phone = useMediaQuery('(max-width: 560px)')
</script>

<template>
  <div class="team-tools" :class="{ phone }">
    <ShareTournamentTeam v-bind="props" :event-name />
    <OpenInBuilder :team :name="t('builder.fromTournament', { player, event: eventName })" :short="phone" />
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
.team-tools.phone :deep(> .btn) {
  flex: 1 1 0;
  min-height: 38px;
  padding-inline: 4px;
}
</style>
