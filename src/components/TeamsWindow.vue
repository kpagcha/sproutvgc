<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarRange, ChevronDown, X } from '@lucide/vue'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { DEFAULT_MIN, type MinPlayers, type TeamWindow, type TeamsWho } from '@/lib/teamWindow'
import { windowLabel } from '@/composables/useTeamsWindow'
import ModalDialog from '@/components/ModalDialog.vue'
import TeamsWindowFields from '@/components/TeamsWindowFields.vue'

// Which teams a page of the tournaments' teams counts (the Teams page, a Pokémon's and a build's pages there), a button
// saying it in short opening a dialog of it all (`TeamsWindowFields`): the tournaments' category, the online ones'
// size, whose teams and the window. Each change applies at once.

const props = defineProps<{
  /** Every event of the categories picked, the latest first, to pick from. */
  events: readonly TournamentEvent[]
  /** The events the window takes, for its summary. */
  shown: readonly TournamentEvent[]
  /** How many teams that is. */
  teams: number
}>()
const window = defineModel<TeamWindow>('window', { required: true })
const categories = defineModel<TournamentCategory[]>('categories', { required: true })
const who = defineModel<TeamsWho>('who', { required: true })
const minPlayers = defineModel<MinPlayers>('minPlayers', { required: true })
const emit = defineEmits<{ reset: [] }>()

const open = ref(false)
const category = computed(() => (categories.value.length === 2 ? 'both' : categories.value[0]!))
const withOnline = computed(() => categories.value.includes('online'))
/** The window, in a few words. */
const summary = computed(() => windowLabel(window.value, props.events))
</script>

<template>
  <div class="teams-window">
    <button
      type="button"
      class="btn small quiet toggle"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="open = !open"
    >
      <CalendarRange :size="16" aria-hidden="true" />
      <span class="parts">
        <span class="what">{{ summary }}</span>
        <span class="what muted"><span class="sep" aria-hidden="true">· </span>{{ t(`teams.cat.${category}`) }}</span>
        <span v-if="withOnline && minPlayers !== DEFAULT_MIN" class="what muted"
          ><span class="sep" aria-hidden="true">· </span
          >{{ minPlayers === '0' ? t('teams.anySize') : t('teams.minPlayers', { n: minPlayers }) }}</span
        >
        <span v-if="who !== 'all'" class="what muted"
          ><span class="sep" aria-hidden="true">· </span>{{ t(`teams.who.${who}`) }}</span
        >
      </span>
      <ChevronDown :size="14" class="chevron" :class="{ open }" aria-hidden="true" />
    </button>
    <ModalDialog v-model:open="open" :label="t('teams.window.title')">
      <div class="panel banded window-card">
        <div class="band">
          <span>{{ t('teams.window.title') }}</span>
          <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
        <TeamsWindowFields
          v-model:window="window"
          v-model:cats="categories"
          v-model:who="who"
          v-model:min-players="minPlayers"
          categories
          :events
          :shown
          :teams
          @reset="emit('reset')"
        />
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.toggle {
  gap: 6px;
  font-weight: normal;
  max-width: 100%;
  height: auto;
  text-align: left;
}
/* The parts wrapping onto another line where they don't fit, a part's separator going with it; a part wraps within
   itself only when it alone doesn't fit. */
.parts {
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.4em;
  min-width: 0;
}
.what {
  white-space: normal;
}
.sep {
  color: var(--muted);
}
.chevron {
  flex: none;
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
:global(:root:root .modal-dialog > .window-card) {
  max-width: 560px;
  margin: 0;
}
:root:root .window-card > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
