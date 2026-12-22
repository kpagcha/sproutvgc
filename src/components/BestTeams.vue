<script setup lang="ts">
import type { PokemonId } from '@/data/dex'
import type { TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { eventDate } from '@/lib/monEvents'
import { medalOf } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import PokemonIcon from '@/components/PokemonIcon'

// A Pokémon's best-placed teams, on its meta page, a compact row each: the placing, the player, the event, and their six,
// it in full and its teammates faded; leading to the player's page there. Where it's narrow, the six under the rest.
export interface BestTeam {
  event: TournamentEvent
  placing: number
  /** Whether the placing is in the top cut, for its medal. */
  stage: 0 | 1 | 2
  player: string
  country: string
  team: readonly PokemonId[]
}
defineProps<{
  id: PokemonId
  teams: readonly BestTeam[]
  /** Each event's regulation named, when the page doesn't say it. */
  regulations?: boolean
}>()
</script>

<template>
  <ol class="list">
    <li v-for="x in teams" :key="`${x.event.id}:${x.placing}`">
      <AppLink :to="{ name: 'tournamentPlayer', params: { id: x.event.id, placing: String(x.placing) } }" class="row">
        <span class="placing num" :class="x.stage === 2 ? medalOf(x.placing) : undefined">#{{ x.placing }}</span>
        <span class="who">
          <span class="player"><CountryFlag :code="x.country" />{{ x.player }}</span>
          <span class="event muted small"
            >{{ x.event.name }} ·
            <template v-if="regulations">{{ t('meta.regulation', { reg: x.event.regulation }) }} · </template
            ><time :datetime="x.event.date">{{ eventDate(x.event.date) }}</time></span
          >
        </span>
        <span class="six">
          <PokemonIcon v-for="(p, i) in x.team" :key="i" :id="p" :class="{ faded: p !== id }" />
        </span>
      </AppLink>
    </li>
  </ol>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
  container-type: inline-size;
}
.row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 10px;
  padding: 4px 6px;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--border);
}
.row:hover {
  background: var(--hover);
}
.row:hover .player {
  text-decoration: underline;
}
.placing {
  font-weight: bold;
}
.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.player {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: bold;
  color: var(--link);
}
.six {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.six .faded {
  opacity: 0.45;
}
/* Narrow, the six under the rest, across the whole width. */
@container (max-width: 640px) {
  .row {
    grid-template-columns: auto minmax(0, 1fr);
    padding: 6px 0;
  }
  .six {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
</style>
