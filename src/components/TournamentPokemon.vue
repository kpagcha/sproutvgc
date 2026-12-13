<script setup lang="ts">
import { computed } from 'vue'
import { available, pokemon } from '@/data/dex'
import { locale, t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { pokemonStatsOf, type TeamsPokemonStat } from '@/lib/teamStats'
import { medalOf, type Day, type PokemonStat } from '@/lib/tournamentStats'
import type { TeamsWho } from '@/lib/teamWindow'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import PokemonStatsPanel from '@/components/PokemonStatsPanel.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// The tournaments' Pokémon tab (`/meta/tournaments/pokemon`): the Pokémon on the teams of a window of events, as an
// event's Pokémon tab has them (`PokemonStatsPanel`), over every event the window takes. Which teams count is the Teams
// page's choice (`useTeamsWindow`: `?w=`, `?cat=`, `?who=`, remembered as last left), so the two pages count the same
// teams. Win rates from the players' records. Each Pokémon leads to its cores on the Teams page; its best placing to
// that player's page at the event.

const { query, resetIncluded, window, categories, who, pool, shownEvents, loading, windowTeams, total, span, regs } =
  useTeamsWindow()

const DAY_OF: Record<TeamsWho, Day> = { all: 'all', day2: 'day2', topcut: 'cut' }
const stats = computed(() => pokemonStatsOf(windowTeams.value))

/** The Teams page with the same teams, its core this Pokémon; its meta page when the dex hasn't it. */
const to = (s: PokemonStat): NamedLocation => {
  if (!available(pokemon(s.id))) return { name: 'metaPokemon', params: { id: s.id } }
  const kept = Object.fromEntries(
    (['w', 'cat', 'who'] as const).flatMap((k) => (typeof query.value[k] === 'string' ? [[k, query.value[k]]] : [])),
  )
  return { name: 'teams', query: { ...kept, core: s.id } }
}
const best = (s: PokemonStat) => {
  const x = (s as TeamsPokemonStat).bestTeam
  return {
    label: `#${x.placing}`,
    to: { name: 'tournamentPlayer', params: { id: x.event.id, placing: String(x.placing) } },
    medal: x.stage === 2 ? medalOf(x.placing) : undefined,
    who: x.player,
    tip: t('tournaments.bestAt', { player: x.player, event: x.event.name }),
  }
}
const unfoldKey = computed(() => `tournamentsPokemon:${String(query.value.w ?? '')}`)
const count = (n: number) => n.toLocaleString(locale.value)
</script>

<template>
  <div>
    <p v-if="shownEvents.length" class="span-line">
      <span class="fact"
        ><strong class="num">{{ count(shownEvents.length) }}</strong>
        {{ t('teams.facts.events', { n: shownEvents.length }) }}</span
      >
      <span class="fact"
        ><strong class="num">{{ count(total) }}</strong> {{ t('teams.facts.teams', { n: total }) }}</span
      >
      <span class="fact muted">{{ span }}</span>
      <span class="fact tag">{{ t('teams.facts.regulation', { reg: regs }) }}</span>
    </p>
    <PokemonStatsPanel
      :class="{ 'meta-stale': loading && total }"
      :stats
      :day="DAY_OF[who]"
      :to
      :best
      :loading="loading && !total"
      :loading-text="t('teams.loading')"
      :unfold-key
      :pokemon-tip="t('tournaments.toCoresTip')"
    >
      <template #choice>
        <TeamsWindow
          v-model:window="window"
          v-model:categories="categories"
          v-model:who="who"
          :events="pool"
          :shown="shownEvents"
          :teams="total"
          @reset="resetIncluded"
        />
      </template>
    </PokemonStatsPanel>
    <p v-if="!shownEvents.length" class="muted">{{ t('teams.noEvents') }}</p>
  </div>
</template>

<style scoped>
/* The window in a line of facts, as the Teams page has it. */
.span-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 18px;
  margin: 0 0 12px;
}
.fact strong {
  font-size: 1.15em;
}
.tag {
  padding: 0 6px;
  border: 1px solid var(--border-strong);
  font-size: 0.85em;
}
</style>
