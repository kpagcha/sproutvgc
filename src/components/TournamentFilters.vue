<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ListFilter, X } from '@lucide/vue'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { DEFAULT_MIN, isDefaultWindow, type MinPlayers, type TeamWindow, type TeamsWho } from '@/lib/teamWindow'
import CheckChip from '@/components/CheckChip.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import TeamsWindowFields from '@/components/TeamsWindowFields.vue'

// The tournaments' tabs' filters (Events, Pokémon, Players), the same on each and remembered (`useTeamsWindow`): the
// Official and Other checkboxes always in sight, the rest (the online events' size, whose teams, the window) tucked
// under the filter icon, a drop-down of them (`TeamsWindowFields`); on phones a dialog, the checkboxes in it too. A dot
// on the icon while anything tucked away isn't as it is by default.

const { defaultMin = DEFAULT_MIN } = defineProps<{
  /** Every event of the categories picked, the latest first, to pick from. */
  events: readonly TournamentEvent[]
  /** The events the window takes. */
  shown: readonly TournamentEvent[]
  /** How many teams that is, where they're counted. */
  teams?: number
  /** The drop-down from the icon's left edge, where the filters start their row (the Pokémon tab's), rather than from
   * its right, into the column it's in. */
  align?: 'left' | 'right'
  /** The online events' size by default, where it's the page's own. */
  defaultMin?: MinPlayers
}>()
const window = defineModel<TeamWindow>('window', { required: true })
const categories = defineModel<TournamentCategory[]>('categories', { required: true })
const who = defineModel<TeamsWho>('who', { required: true })
const minPlayers = defineModel<MinPlayers>('minPlayers', { required: true })
const emit = defineEmits<{ reset: [] }>()

// One always on: the last one on, turned off, turns the other on.
const withOfficial = computed({
  get: () => categories.value.includes('official'),
  set: (on: boolean) => (categories.value = on ? ['official', 'online'] : ['online']),
})
const withOnline = computed({
  get: () => categories.value.includes('online'),
  set: (on: boolean) => (categories.value = on ? ['official', 'online'] : ['official']),
})
/** Something tucked away set otherwise than by default. */
const changed = computed(
  () => !isDefaultWindow(window.value) || (withOnline.value && minPlayers.value !== defaultMin) || who.value !== 'all',
)
const phone = useMediaQuery('(max-width: 720px)')
const open = ref(false)
const label = computed(() => t(changed.value ? 'tournaments.filtersChanged' : 'tournaments.filters'))
</script>

<template>
  <div class="tournament-filters">
    <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" />
    <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" />
    <template v-if="phone">
      <button
        type="button"
        class="filter-toggle"
        :class="{ open, changed }"
        :aria-expanded="open"
        aria-haspopup="dialog"
        :aria-label="label"
        @click="open = true"
      >
        <ListFilter :size="16" aria-hidden="true" /><span v-if="changed" class="dot" aria-hidden="true" />
      </button>
      <ModalDialog v-model:open="open" :label="t('tournaments.filters')">
        <div class="panel banded filters-card">
          <div class="band">
            <span>{{ t('tournaments.filters') }}</span>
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
            :default-min="defaultMin"
            @reset="emit('reset')"
          />
        </div>
      </ModalDialog>
    </template>
    <OptionsMenu v-else v-model:open="open" :title="t('tournaments.filters')" :align>
      <template #button="{ toggle }">
        <button
          v-tip="t('tournaments.filters')"
          type="button"
          class="filter-toggle"
          :class="{ open, changed }"
          :aria-expanded="open"
          :aria-label="label"
          @click="toggle"
        >
          <ListFilter :size="16" aria-hidden="true" /><span v-if="changed" class="dot" aria-hidden="true" />
        </button>
      </template>
      <template #default="{ close }">
        <button type="button" class="pop-close" :aria-label="t('picker.close')" @click="close">
          <X :size="14" aria-hidden="true" />
        </button>
        <TeamsWindowFields
          v-model:window="window"
          v-model:cats="categories"
          v-model:who="who"
          v-model:min-players="minPlayers"
          class="pop-fields"
          quiet
          :events
          :shown
          :teams
          :default-min="defaultMin"
          @reset="emit('reset')"
        />
      </template>
    </OptionsMenu>
  </div>
</template>

<style scoped>
.tournament-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* The icon alone, muted until pointed at or open, as a panel's options' button; in the accent once set. */
.filter-toggle {
  position: relative;
  display: inline-flex;
  padding: 3px;
  color: var(--muted);
  background: none;
  border: 1px solid transparent;
  border-radius: 3px;
  box-shadow: none;
  cursor: pointer;
}
.filter-toggle:hover,
.filter-toggle.open {
  color: var(--text);
  border-color: var(--border);
}
.filter-toggle.changed {
  color: var(--accent);
}
/* Something set: a dot at the icon's top right, ringed in the panel's color so it stands off the icon. */
.dot {
  position: absolute;
  top: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background: var(--accent);
  border: 2px solid var(--panel);
  border-radius: 50%;
}
/* Its close, faint, at the drop-down's top right, clear of the first setting's row. */
.pop-close {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: none;
  opacity: 0.6;
  cursor: pointer;
}
.pop-close:hover,
.pop-close:focus-visible {
  color: var(--text);
  opacity: 1;
}
/* In the drop-down, as wide as its settings need, no wider than the screen; its first row clear of the close. */
.pop-fields {
  width: min(480px, calc(100vw - 32px));
  padding-right: 18px;
}
:global(:root:root .modal-dialog > .filters-card) {
  max-width: 560px;
  margin: 0;
}
:root:root .filters-card > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
