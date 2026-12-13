<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { available, pokemon, type PokemonId } from '@/data/dex'
import type { TeamEntry } from '@/data/teams'
import type { TournamentEvent } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { pokemonStatsOf, usageOf, type TeamsPokemonStat } from '@/lib/teamStats'
import { medalOf, usageMovers, type Day, type PokemonStat } from '@/lib/tournamentStats'
import { windowBefore, type TeamsWho } from '@/lib/teamWindow'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import BandTabs from '@/components/BandTabs.vue'
import PokemonStatsPanel from '@/components/PokemonStatsPanel.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'
import UsageMovers from '@/components/UsageMovers.vue'
import SideLayout from '@/components/SideLayout.vue'

// The tournaments' Pokémon tab (`/meta/tournaments/pokemon`): the Pokémon on the teams of a window of events, as an
// event's Pokémon tab has them, over every event the window takes: their usage and win rates (`PokemonStatsPanel`), and
// the trends against the window before (`windowBefore`, `UsageMovers`); not the off-meta standouts, which over many
// events would fill with one-off top cuts. Which teams count is the Teams page's choice (`useTeamsWindow`: `?w=`, `?cat=`, `?who=`, remembered as last left),
// so the two pages count the same teams. Win rates from the players' records. Each Pokémon leads to its cores on the
// Teams page; its best placing to that player's page at the event.

defineProps<{ tabs: { value: string; label: string; to: NamedLocation }[] }>()

// The events before the window, whose teams load with its own; set once the window's known.
const beforeEvents = shallowRef<readonly TournamentEvent[]>([])
const {
  query,
  resetIncluded,
  window,
  categories,
  who,
  pool,
  shownEvents,
  loading,
  windowTeams,
  teamsOf,
  total,
  span,
  regs,
} = useTeamsWindow(() => beforeEvents.value)

const DAY_OF: Record<TeamsWho, Day> = { all: 'all', day2: 'day2', topcut: 'cut' }
const stats = computed(() => pokemonStatsOf(windowTeams.value))

/** The Teams page with the same teams, its core this Pokémon; its meta page when the dex hasn't it. */
const to = (s: { id: PokemonId }): NamedLocation => {
  if (!available(pokemon(s.id))) return { name: 'metaPokemon', params: { id: s.id } }
  const kept = Object.fromEntries(
    (['w', 'cat', 'who'] as const).flatMap((k) => (typeof query.value[k] === 'string' ? [[k, query.value[k]]] : [])),
  )
  return { name: 'teams', query: { ...kept, core: s.id } }
}
/** A team's placing: that player's page at the event, a medal in the top cut's top 8, whose it was and where. */
const placingOf = (x: TeamEntry) => ({
  label: `#${x.placing}`,
  to: { name: 'tournamentPlayer', params: { id: x.event.id, placing: String(x.placing) } },
  medal: x.stage === 2 ? medalOf(x.placing) : undefined,
  who: x.player,
  tip: t('tournaments.bestAt', { player: x.player, event: x.event.name }),
})
const best = (s: PokemonStat) => placingOf((s as TeamsPokemonStat).bestTeam)
const unfoldKey = computed(() => `tournamentsPokemon:${String(query.value.w ?? '')}`)
const count = (n: number) => n.toLocaleString(locale.value)

// The trends: each Pokémon's usage against the window before, the same teams (whose).
const before = computed(() => windowBefore(window.value, shownEvents.value, pool.value))
watch(before, (b) => (beforeEvents.value = b.events), { immediate: true })
const beforeTeams = computed(() => teamsOf(before.value.events))
const movers = computed(() => {
  const n = beforeTeams.value.length
  if (!n || !stats.value.length) return null
  const share = new Map([...usageOf(beforeTeams.value)].map(([id, k]) => [id, k / n]))
  return usageMovers(new Map(stats.value.map((s) => [s.id, s.usage])), share)
})
const moversAbout = computed(() => {
  const b = before.value
  if (!movers.value) return t('tournaments.moversNone')
  const against = b.regulation
    ? t('tournaments.trendBeforeReg', { reg: b.regulation })
    : b.events.length === 1
      ? b.events[0]!.name
      : t('tournaments.trendBefore', { n: b.events.length })
  return t('tournaments.moversAbout', { before: against })
})
</script>

<template>
  <!-- The usage, and beside it from 1100px the trends. -->
  <SideLayout>
    <section class="panel banded">
      <BandTabs :label="t('tournaments.pages')" current="pokemon" :tabs />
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
    </section>
    <template v-if="stats.length" #side>
      <UsageMovers
        :movers
        :about="moversAbout"
        :to="(r) => (r.usage ? to(r) : { name: 'metaPokemon', params: { id: r.id } })"
      />
    </template>
  </SideLayout>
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
