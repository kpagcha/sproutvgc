<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import type { TournamentCategory } from '@/data/tournaments'
import { t } from '@/i18n'
import { formatCore } from '@/lib/teamFilters'
import { closestTeams, largestCore, MIN_TEAMS, numbersOf, winRate, withCore } from '@/lib/teamStats'
import { useOpenState } from '@/composables/useOpenState'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's team at the tournaments (`useRegulationTeams`: the regulation's official events' teams, else its
// online ones'), a panel among its insights, as the Teams page's cores explorer has a core: how many teams brought its
// Pokémon together, their top cut and win rate; where no team had them all, the largest part of
// it that teams did. Then the teams closest to it, those with all of it or all but one, the best placed first, each
// leading to that player's page at the event; and the way to the Teams page with it as the core.
const props = defineProps<{
  /** The team's Pokémon, each as the tournaments count it (a Mega its own). */
  mons: readonly PokemonId[]
  teams: readonly TeamEntry[] | null
  category: TournamentCategory | null
  regulation: string | undefined
}>()
const { open, onToggle } = useOpenState('sproutvgc.builder.tournamentsOpen', true)
defineExpose({ open })

const ids = computed(() => [...new Set(props.mons)])
const SHOWN = 5

/** The team's Pokémon together, or the largest part of it teams brought: its Pokémon, its teams, whether it's all. */
const core = computed(() => {
  const teams = props.teams
  if (!teams || ids.value.length < 2) return null
  const all = withCore(
    teams,
    ids.value.map((id) => ({ id })),
  )
  if (all.length) return { mons: ids.value, teams: all, whole: true }
  const part = largestCore(teams, ids.value)
  return part && { ...part, whole: false }
})
const numbers = computed(() => (core.value && props.teams ? numbersOf(core.value.teams, props.teams.length) : null))
const rate = computed(() => (numbers.value && numbers.value.n >= MIN_TEAMS ? winRate(numbers.value) : null))
/** The teams with all of it, or all but one (three Pokémon up), the most first, then the best placed. */
const closest = computed(() => {
  const teams = props.teams
  const n = ids.value.length
  if (!teams || n < 2) return []
  return closestTeams(teams, ids.value, n >= 3 ? n - 1 : n).slice(0, SHOWN)
})
const yours = computed(() => new Set(ids.value))
const toTeams = computed(() => ({
  name: 'teams',
  query: {
    core: formatCore(ids.value.map((id) => ({ id }))),
    ...(props.category === 'online' && { cat: 'online' }),
  },
}))
const title = computed(() =>
  !core.value || core.value.whole
    ? ids.value.length === 6
      ? t('teams.core.exact')
      : t('builder.tournaments.together', { n: ids.value.length })
    : t('builder.tournaments.part', { n: core.value.mons.length }),
)
</script>

<template>
  <details class="panel banded balance" :open @toggle="onToggle">
    <summary>{{ t('builder.section.tournaments') }}</summary>
    <p v-if="regulation && category" class="muted small intro">
      {{
        t(category === 'online' ? 'builder.tournaments.ofOnline' : 'builder.tournaments.of', {
          n: (teams?.length ?? 0).toLocaleString(),
          reg: regulation,
        })
      }}
    </p>
    <p v-if="ids.length < 2" class="muted">{{ t('builder.tournaments.needTwo') }}</p>
    <p v-else-if="!category" class="muted">{{ t('builder.tournaments.none') }}</p>
    <p v-else-if="!teams" class="muted">{{ t('builder.tournaments.loading') }}</p>
    <template v-else>
      <!-- The team's numbers, as the Teams page's core's. -->
      <div class="core-numbers" :class="{ idle: !numbers }">
        <div class="cn-head">
          <span class="cn-title">{{ title }}</span>
          <span v-if="core && !core.whole" class="cn-mons">
            <PokemonIcon v-for="id in core.mons" :key="id" :id />
          </span>
        </div>
        <template v-if="numbers">
          <dl class="cn-grid">
            <div>
              <dt>{{ t('teams.col.teams') }}</dt>
              <dd class="num big">{{ numbers.n.toLocaleString() }}</dd>
              <dd class="num sub">{{ percent(numbers.share) }}</dd>
            </div>
            <div>
              <dt>{{ t('teams.col.topCut') }}</dt>
              <dd class="num big">{{ percent(numbers.cut / numbers.n) }}</dd>
              <dd class="num sub">{{ t('teams.ofTeams', { n: numbers.cut }) }}</dd>
            </div>
            <div>
              <dt>{{ t('teams.col.winRate') }}</dt>
              <dd class="num big" :class="rate === null ? 'muted' : rate >= 0.5 ? 'good' : 'bad'">
                {{ rate === null ? '—' : percent(rate) }}
              </dd>
              <dd class="num sub">{{ numbers.wins }}–{{ numbers.losses }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="muted small">{{ t('builder.tournaments.never') }}</p>
      </div>

      <!-- The teams closest to it: its Pokémon on them at full strength, the rest faded. -->
      <template v-if="closest.length">
        <h3 class="part-strip closest-head">{{ t('builder.tournaments.closest') }}</h3>
        <ul class="closest">
          <li v-for="c in closest" :key="`${c.team.event.id}:${c.team.placing}`">
            <AppLink
              class="closest-row"
              :to="{ name: 'tournamentPlayer', params: { id: c.team.event.id, placing: String(c.team.placing) } }"
            >
              <span class="six">
                <PokemonIcon v-for="([p], i) in c.team.team" :key="i" :id="p" :class="{ yours: yours.has(p) }" />
              </span>
              <span class="who">
                <span class="player">#{{ c.team.placing }} {{ c.team.player }}</span>
                <span class="muted small">{{ c.team.event.name }} · {{ c.team.wins }}–{{ c.team.losses }}</span>
              </span>
            </AppLink>
          </li>
        </ul>
      </template>
      <p class="to-teams">
        <AppLink :to="toTeams">{{ t('builder.tournaments.toTeams') }} ›</AppLink>
      </p>
    </template>
  </details>
</template>

<style scoped>
.balance > summary {
  cursor: pointer;
  font-family: var(--font-display, inherit);
  font-weight: bold;
}
.intro {
  margin: 0 0 10px;
}
.core-numbers {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cn-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.cn-title {
  font-size: 1.1em;
  font-weight: bold;
}
.cn-mons {
  display: inline-flex;
}
.cn-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.cn-grid > div + div {
  padding-left: 12px;
  border-left: 1px solid var(--line);
}
.cn-grid dt {
  font-size: 0.85em;
  color: var(--muted);
  white-space: nowrap;
}
.cn-grid dd {
  margin: 0;
}
.big {
  font-size: 1.4em;
  font-weight: bold;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.sub {
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.good {
  color: var(--good);
}
.bad {
  color: var(--bad);
}
.core-numbers + .closest-head {
  --strip-gap: 0px;
}
/* Rows across the panel, a hairline between. */
.closest {
  display: flex;
  flex-direction: column;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 0;
  list-style: none;
}
.core-numbers:has(+ .closest-head) {
  margin-bottom: 16px;
}
.closest > li {
  border-bottom: 1px solid var(--line);
}
.closest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 4px var(--panel-pad);
  color: inherit;
  text-decoration: none;
}
.closest-row:hover {
  background: var(--hover);
}
.closest-row:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.six {
  display: inline-flex;
  flex: none;
}
/* Yours at full strength, the rest of the team faded. */
.six > :not(.yours) {
  opacity: 0.35;
}
.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.player {
  font-weight: bold;
  color: var(--link);
}
.to-teams {
  margin: 12px 0 0;
  font-weight: bold;
}
</style>
