<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import type { TeamEntry } from '@/data/teams'
import type { TournamentEvent } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { beforeLabel, weeksLabel } from '@/lib/monEvents'
import { pokemonStatsOf, usageOf, type TeamsPokemonStat } from '@/lib/teamStats'
import { medalOf, usageMovers, type Day, type PokemonStat } from '@/lib/tournamentStats'
import { windowBefore, type TeamsWho } from '@/lib/teamWindow'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import BandTabs, { LIFT } from '@/components/BandTabs.vue'
import PokemonStatsPanel from '@/components/PokemonStatsPanel.vue'
import TournamentFilters from '@/components/TournamentFilters.vue'
import UsageMovers from '@/components/UsageMovers.vue'
import SectionNav from '@/components/SectionNav.vue'
import SideLayout from '@/components/SideLayout.vue'

// The tournaments' Pokémon tab (`/meta/tournaments/pokemon`): the Pokémon on the teams of a window of events, as an
// event's Pokémon tab has them, over every event the window takes: their usage and win rates (`PokemonStatsPanel`), and
// the trends, the latest week against the one before or the window against the one before it (`windowBefore`,
// `UsageMovers`); not the off-meta standouts, which over many
// events would fill with one-off top cuts. Which teams count is the tournaments' tabs' filters (`TournamentFilters`,
// `useTeamsWindow`: `?w=`, `?cat=`, `?min=`, `?who=`, remembered as last left), the Teams page's choice too, so they all
// count the same teams. Win rates from the teams' matches, byes left out. Each Pokémon leads to its page at the
// tournaments, over the same events (`TournamentMonView`); its best placing to that player's page at the event. The
// tabs stuck to the top as the page scrolls, on phones too, the row of links to its panels under them (`SectionNav`), as
// the rankings have them.

defineProps<{ tabs: { value: string; label: string; to: NamedLocation }[] }>()

// The events before the window, whose teams load with its own; set once the window's known.
const beforeEvents = shallowRef<readonly TournamentEvent[]>([])
const {
  query,
  kept,
  resetIncluded,
  window,
  categories,
  minPlayers,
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

/** Its page at the tournaments (`TournamentMonView`), over the same events. */
const to = (s: { id: PokemonId }): NamedLocation => ({
  name: 'tournamentMon',
  params: { id: s.id },
  query: kept.value,
})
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

// The trends: each Pokémon's usage against the events before (`windowBefore`), the same teams (whose).
const before = computed(() => windowBefore(window.value, shownEvents.value, pool.value))
watch(before, (b) => (beforeEvents.value = b.events), { immediate: true })
const beforeTeams = computed(() => teamsOf(before.value.events))
const movers = computed(() => {
  const n = beforeTeams.value.length
  if (!n || !stats.value.length) return null
  const share = new Map([...usageOf(beforeTeams.value)].map(([id, k]) => [id, k / n]))
  if (!before.value.weeks) return usageMovers(new Map(stats.value.map((s) => [s.id, s.usage])), share)
  const now = teamsOf(before.value.now)
  if (!now.length) return null
  return usageMovers(new Map([...usageOf(now)].map(([id, k]) => [id, k / now.length])), share)
})
const moversAbout = computed(() => {
  if (!movers.value) return t('tournaments.moversNone')
  return t('tournaments.moversAbout', { before: beforeLabel(before.value) })
})

/** Its panels, as the row of links at its top lists them: the usage, and the trends once there are Pokémon. */
const sections = computed(() => [
  { id: 'sec-pokemon', label: t('tournaments.pokemonStatsHead') },
  ...(stats.value.length ? [{ id: 'sec-movers', label: t('tournaments.movers') }] : []),
])
/** What's stuck to the top: the tabs, less what slides off as they stick (`LIFT`), and the row of links tucked 3px
 * under them; for the side column and a panel scrolled to to land under them. */
const box = { box: 'border-box' } as const
const bandTabs = useTemplateRef<{ band: HTMLElement | null }>('bandTabs')
const sectionNav = useTemplateRef<{ $el: HTMLElement }>('sectionNav')
const { height: tabsHeight } = useElementSize(() => bandTabs.value?.band, undefined, box)
const { height: navHeight } = useElementSize(() => sectionNav.value?.$el, undefined, box)
const stuckTabs = computed(() => tabsHeight.value - LIFT)
const bandHeight = computed(() => stuckTabs.value + navHeight.value - 3)
</script>

<template>
  <div :style="{ '--tabs-h': `${stuckTabs}px`, '--band-height': `${bandHeight}px` }">
    <!-- The tabs, and under them its panels as a row of links, the one being read marked, stuck to the top. -->
    <BandTabs ref="bandTabs" bare sticky no-bar :label="t('tournaments.pages')" current="pokemon" :tabs />
    <SectionNav ref="sectionNav" attached no-bar :sections />
    <!-- The usage, and beside it from 1100px the trends. -->
    <SideLayout>
      <section id="sec-pokemon" class="panel banded section">
        <h2 class="band">{{ t('tournaments.pokemonStatsHead') }}</h2>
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
          :pokemon-tip="t('tournaments.toMonTip')"
        >
          <template #choice>
            <TournamentFilters
              v-model:window="window"
              align="left"
              v-model:categories="categories"
              v-model:min-players="minPlayers"
              v-model:who="who"
              :events="pool"
              :shown="shownEvents"
              :teams="total"
              @reset="resetIncluded"
            />
          </template>
        </PokemonStatsPanel>
        <p v-if="!shownEvents.length && !loading" class="muted">{{ t('teams.noEvents') }}</p>
      </section>
      <template v-if="stats.length" #side>
        <UsageMovers
          id="sec-movers"
          class="section"
          :movers
          :about="moversAbout"
          :weeks="weeksLabel(before)"
          :to="(r) => to(r)"
        />
      </template>
    </SideLayout>
  </div>
</template>

<style scoped>
/* Its panels, landed on from the row of links under that row. */
.section {
  scroll-margin-top: calc(var(--band-height, 0px) + 12px);
}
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
