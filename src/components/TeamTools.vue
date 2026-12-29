<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { eventOf, type Slot } from '@/data/tournaments'
import { t } from '@/i18n'
import { useTeams } from '@/composables/useTeams'
import { teamPaste } from '@/lib/pokepaste'
import { memberFromSlot } from '@/lib/team'
import TeamActions from '@/components/TeamActions.vue'

// What to do with a tournament team, under its sets (`TeamActions`): share it, its link its player's page there, or
// open it in the team builder, saved there as a team of its own under its player and event, its sets as the team list
// has them (no stat points).
const props = defineProps<{
  team: Slot[]
  /** The event's ID. */
  event: string
  player: string
  placing: number
  wins: number
  losses: number
}>()
const router = useRouter()
const { create } = useTeams()
const eventName = computed(() => eventOf(props.event)?.name ?? '')
const link = computed(() => {
  const page = { name: 'tournamentPlayer', params: { id: props.event, placing: String(props.placing) } }
  return new URL(router.resolve(page).href, location.origin).href
})
/** A name without its emoji: on a team's tab or in the list, an event's star reads as a control. */
const plain = (name: string) =>
  name
    .replace(/(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)\uFE0F?\u200D?/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
function openTeam() {
  create(
    t('builder.fromTournament', { player: plain(props.player) || props.player, event: plain(eventName.value) }),
    props.team.slice(0, 6).map(memberFromSlot),
  )
  void router.push({ name: 'teamBuilder' })
}
</script>

<template>
  <TeamActions
    :team
    :link
    :paste="teamPaste(team)"
    :title="player"
    :subtitle="`#${placing} · ${wins}–${losses} · ${eventName}`"
    :file="`${player} ${eventName}`"
    @open="openTeam"
  />
</template>
