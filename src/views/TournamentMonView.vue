<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { useRoute } from 'vue-router'
import { available, pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { POKEMON, splitForme } from '@/data/pokemon'
import type { TeamEntry } from '@/data/teams'
import type { Standing } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import { buildsAndMates } from '@/lib/teamFilters'
import { betterPlaced, CORE_SIZES, MIN_TEAMS, numbersOf, topCores, usageOf, winRate } from '@/lib/teamStats'
import { medalOf } from '@/lib/tournamentStats'
import { formatCategories, formatWindow } from '@/lib/teamWindow'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import BuildCards from '@/components/BuildCards.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SideLayout from '@/components/SideLayout.vue'
import StandingRow from '@/components/StandingRow.vue'
import SectionNav from '@/components/SectionNav.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// A Pokémon at the tournaments (`/meta/tournaments/pokemon/:id`, from the tournaments' Pokémon tab): over the events the
// Teams page's choice takes (`useTeamsWindow`: `?w=`, `?cat=`, `?who=`, remembered as last left), its usage, teams,
// win rate (the players' records), top cut and best placing; its builds and teammates on its teams (`buildsAndMates`, as
// an event's standings filtered by it have them), its best-placed teams; and beside them its most common cores (each
// the way to the Teams page with it) and its usage at each event.

const route = useRoute()
const id = computed(() => String(route.params.id) as PokemonId)
const known = computed(() => !!POKEMON[id.value])

const {
  query,
  resetIncluded,
  window,
  categories,
  minPlayers,
  who,
  pool,
  shownEvents,
  loading,
  windowTeams,
  total,
  span,
  regs,
} = useTeamsWindow()

/** Its teams of those counted. */
const teams = computed(() => windowTeams.value.filter((x) => x.team.some(([p]) => p === id.value)))
const numbers = computed(() => numbersOf(teams.value, total.value))
const rate = computed(() => (numbers.value && numbers.value.n >= MIN_TEAMS ? winRate(numbers.value) : null))
/** The share of all the teams counted that made the top cut, its own against it. */
const fieldCut = computed(() => windowTeams.value.filter((x) => x.stage === 2).length / (total.value || 1))

const term = computed(() => ({ kind: 'pokemon' as const, id: id.value }))
const TOP = 10
const detail = computed(() => buildsAndMates(teams.value, term.value, TOP))

/** Its best-placed teams, the best first. */
const BEST = 8
const best = computed(() =>
  [...teams.value].sort((a, b) => (betterPlaced(a, b) ? -1 : betterPlaced(b, a) ? 1 : 0)).slice(0, BEST),
)
const standingOf = (x: TeamEntry): Standing & { placing: number } => ({
  placing: x.placing,
  player: x.player,
  country: x.country,
  wins: x.wins,
  losses: x.losses,
  ...(x.stage >= 1 ? { day2: true as const } : {}),
  ...(x.stage === 2 ? { topCut: true as const } : {}),
  team: x.team,
})
const marked = (slot: Standing['team'][number]) => slot[0] === id.value

/** Its most common cores with it, of the size picked (2, its teammates, unless another is): their share of its teams;
 * each shown by the rest of its Pokémon, it being in every one. */
const CORES = 10
const coreSize = ref('2')
const coreSizes = CORE_SIZES.map((n) => ({ value: String(n), label: String(n) }))
const order = computed(() => new Map([...usageOf(windowTeams.value).keys()].map((p, i) => [p, i])))
const cores = computed(() =>
  topCores(teams.value, Number(coreSize.value), teams.value.length, order.value, 400)
    .filter((c) => c.mons.includes(id.value))
    .slice(0, CORES)
    .map((c) => ({ ...c, mons: [id.value, ...c.mons.filter((p) => p !== id.value)] })),
)

/** Its teams at each event of the window it was brought to, the latest first, and their share of the event's teams. */
const perEvent = computed(() => {
  const all = new Map<string, number>()
  const mine = new Map<string, number>()
  for (const x of windowTeams.value) all.set(x.event.id, (all.get(x.event.id) ?? 0) + 1)
  for (const x of teams.value) mine.set(x.event.id, (mine.get(x.event.id) ?? 0) + 1)
  return shownEvents.value
    .filter((e) => all.get(e.id) && mine.get(e.id))
    .map((e) => ({ event: e, usage: mine.get(e.id)! / all.get(e.id)!, teams: mine.get(e.id)! }))
})
const topUsage = computed(() => Math.max(0.01, ...perEvent.value.map((x) => x.usage)))
/** The latest `EVENTS_TOP` until unfolded, remembered for the visit (`useUnfolded`). */
const EVENTS_TOP = 10
const eventsAll = useUnfolded(() => `tournamentMon:events:${id.value}`)
const eventsShown = computed(() => (eventsAll.value ? perEvent.value : perEvent.value.slice(0, EVENTS_TOP)))

/** The window's choice, kept on the way to the Teams page. */
const kept = computed(() =>
  Object.fromEntries(
    (['w', 'cat', 'who'] as const).flatMap((k) => (typeof query.value[k] === 'string' ? [[k, query.value[k]]] : [])),
  ),
)
const teamsWith = (mons: readonly PokemonId[]): NamedLocation => ({
  name: 'teams',
  query: { ...kept.value, core: mons.join(',') },
})
/** The events picked, for a build's page to count the same (the window named even when it's the default, so that page
 * doesn't put back another last left). */
const windowQuery = computed(() => ({
  w: formatWindow(window.value) ?? 'recent',
  cat: formatCategories(categories.value),
  who: who.value === 'all' ? undefined : who.value,
}))

const name = computed(() => splitForme(id.value, refName(pokemon(id.value))))
const monName = (p: PokemonId) => refName(pokemon(p))
// Its sections, as the row of links at its top lists them: those it shows.
const sections = computed(() => [
  ...(detail.value.builds.length ? [{ id: 'sec-builds', label: t('tournamentMon.builds') }] : []),
  { id: 'sec-best', label: t('tournamentMon.best') },
  { id: 'sec-cores', label: t('tournamentMon.cores') },
  { id: 'sec-events', label: t('tournamentMon.events') },
])

const count = (n: number) => n.toLocaleString(locale.value)
</script>

<template>
  <div v-if="known">
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav v-if="numbers" :sections="sections" />
    <div class="panel heading">
      <div class="what">
        <h1 class="mon-title">
          <PokemonIcon :id /><span
            >{{ name.species }}<span v-if="name.forme" class="forme">{{ name.forme }}</span></span
          >
        </h1>
        <p class="muted kicker">{{ t('tournamentMon.kicker') }}</p>
        <p class="links">
          <AppLink v-if="available(pokemon(id))" :to="{ name: 'metaPokemon', params: { id } }"
            >{{ t('tournamentMon.toMeta') }} ›</AppLink
          >
          <AppLink :to="teamsWith([id])">{{ t('tournamentMon.toTeams') }} ›</AppLink>
        </p>
        <div class="window">
          <TeamsWindow
            v-model:window="window"
            v-model:categories="categories"
            v-model:min-players="minPlayers"
            v-model:who="who"
            :events="pool"
            :shown="shownEvents"
            :teams="total"
            @reset="resetIncluded"
          />
          <span v-if="shownEvents.length" class="muted small"
            >{{ span }} · {{ t('teams.facts.regulation', { reg: regs }) }}</span
          >
        </div>
      </div>
      <!-- Its numbers over the window, to the right of what it is. -->
      <div v-if="numbers && !(loading && !total)" class="stats" :class="{ 'meta-stale': loading }">
        <div class="stat">
          <span class="label muted">{{ t('tournamentMon.stat.usage') }}</span>
          <strong class="num">{{ percent(numbers.share) }}</strong>
          <span class="muted small">{{ t('tournamentMon.ofTeams', { n: count(numbers.n), of: count(total) }) }}</span>
        </div>
        <div class="stat">
          <span class="label muted">{{ t('tournamentMon.stat.winRate') }}</span>
          <strong class="num" :class="rate === null ? 'muted' : rate >= 0.5 ? 'up' : 'down'">{{
            rate === null ? '—' : percent(rate)
          }}</strong>
          <span class="muted small num">{{ count(numbers.wins) }}–{{ count(numbers.losses) }}</span>
        </div>
        <div class="stat">
          <span class="label muted">{{ t('tournamentMon.stat.cut') }}</span>
          <strong class="num">{{ percent(numbers.cut / numbers.n) }}</strong>
          <span class="muted small">{{ t('tournamentMon.fieldCut', { n: percent(fieldCut) }) }}</span>
        </div>
        <div class="stat">
          <span class="label muted">{{ t('tournamentMon.stat.best') }}</span>
          <AppLink
            :to="{
              name: 'tournamentPlayer',
              params: { id: numbers.best.event.id, placing: String(numbers.best.placing) },
            }"
            class="best-link"
          >
            <strong class="num placing" :class="numbers.best.stage === 2 ? medalOf(numbers.best.placing) : undefined"
              >#{{ numbers.best.placing }}</strong
            >
            <span class="small who">{{ numbers.best.player }}</span>
          </AppLink>
          <span class="muted small event">{{ numbers.best.event.name }}</span>
        </div>
      </div>
    </div>

    <p v-if="!shownEvents.length" class="panel muted">{{ t('teams.noEvents') }}</p>
    <p v-else-if="loading && !total" class="panel muted">{{ t('teams.loading') }}</p>
    <p v-else-if="!numbers" class="panel muted">{{ t('tournamentMon.none') }}</p>
    <template v-else>
      <SideLayout>
        <section v-if="detail.builds.length" id="sec-builds" class="panel banded">
          <h2 class="band">{{ t('tournamentMon.builds') }}</h2>
          <BuildCards
            :pokemon="id"
            :builds="detail.builds"
            :window="windowQuery"
            :remember="`tournamentMon:builds:${id}`"
          />
        </section>
        <section id="sec-best" class="panel banded">
          <h2 class="band">{{ t('tournamentMon.best') }}</h2>
          <ol class="best-teams">
            <li v-for="x in best" :key="`${x.event.id}:${x.placing}`">
              <StandingRow :s="standingOf(x)" :event="x.event.id" :open="false" :marked show-event dialog />
            </li>
          </ol>
          <p class="foot">
            <AppLink :to="teamsWith([id])">{{ t('tournamentMon.allTeams', { n: count(numbers.n) }) }} ›</AppLink>
          </p>
        </section>

        <template #side>
          <!-- Its most common cores of a size, each the way to the Teams page with it: of 2, its teammates. -->
          <section id="sec-cores" class="panel banded">
            <h2 class="band">{{ t('tournamentMon.cores') }}</h2>
            <SegmentedControl
              v-model="coreSize"
              class="core-size"
              :label="t('tournamentMon.coreSize')"
              :options="coreSizes"
            />
            <p v-if="!cores.length" class="muted small">{{ t('tournamentMon.noCores') }}</p>
            <ol v-else class="cores">
              <!-- Each a chip leading to the teams with it: the rest of its Pokémon, its share, an arrow. -->
              <li v-for="c in cores" :key="c.key">
                <AppLink
                  v-tip="c.mons.map(monName).join(' · ')"
                  :to="teamsWith(c.mons)"
                  class="core"
                  :aria-label="c.mons.map(monName).join(', ')"
                >
                  <span class="core-mons"><PokemonIcon v-for="p in c.mons.slice(1)" :id="p" :key="p" /></span>
                  <span class="num small">{{ percent(c.numbers.share) }}</span>
                  <ChevronRight :size="14" class="go" aria-hidden="true" />
                </AppLink>
              </li>
            </ol>
          </section>
          <!-- Its usage at each event, the latest first. -->
          <section id="sec-events" class="panel banded">
            <h2 class="band">{{ t('tournamentMon.events') }}</h2>
            <ol class="events">
              <li v-for="x in eventsShown" :key="x.event.id">
                <!-- Its name, and its size under it. -->
                <span class="event-what">
                  <AppLink
                    :to="{ name: 'tournament', params: { id: x.event.id }, query: { f: `pokemon:${id}` } }"
                    class="event-name small"
                    >{{ x.event.name }}</AppLink
                  >
                  <span class="muted size">{{ t('tournaments.players', { n: count(x.event.players) }) }}</span>
                </span>
                <!-- Its teams there, the bar their share of the event's. -->
                <span class="num small meter" :style="{ '--share': x.usage / topUsage }">{{
                  x.teams === 1 ? t('tournamentMon.oneTeam') : t('tournamentMon.nTeams', { n: count(x.teams) })
                }}</span>
              </li>
            </ol>
            <MoreToggle
              v-if="perEvent.length > EVENTS_TOP"
              v-model:all="eventsAll"
              :n="perEvent.length"
              :top="EVENTS_TOP"
            />
          </section>
        </template>
      </SideLayout>
    </template>
  </div>
  <div v-else class="panel">
    <p class="muted">{{ t('tournamentMon.unknown') }}</p>
    <AppLink :to="{ name: 'tournamentsPokemon' }">{{ t('title.tournamentsPokemon') }} ›</AppLink>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
h1.mon-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 0;
}
.mon-title .forme {
  margin-left: 8px;
  padding: 0 6px;
  font-size: 0.6em;
  font-weight: normal;
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 3px;
  vertical-align: middle;
}
.kicker {
  margin: 0 0 6px;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0 0 10px;
  font-weight: bold;
}
.window {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}
/* Its numbers, a block each, as many to a row as fit. */
/* What it is and the window at its left, its numbers at its right, a block each in a row; where they don't fit beside
   it, under it. */
.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 32px;
}
.what {
  min-width: 0;
}
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(7rem, max-content));
  gap: 12px 24px;
}
@media (max-width: 720px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  /* A long event or player name cut short rather than widening its block. */
  max-width: 13rem;
}
.stat .label {
  font-size: 0.8em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.stat strong {
  font-size: 1.5em;
}
.stat .up {
  color: var(--good);
}
.stat .down {
  color: var(--bad);
}
.best-link {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  color: inherit;
}
.placing {
  padding: 0 4px;
}
.who,
.event {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.best-link:hover .who {
  color: var(--accent);
}
.best-teams {
  margin: 0;
  padding: 0;
  list-style: none;
}
.best-teams li + li {
  border-top: 1px solid var(--border);
}
.foot {
  margin: 8px 0 0;
  font-weight: bold;
}
/* Room above a section scrolled to for the row of links stuck to the top. */
section {
  scroll-margin-top: 48px;
}
/* Its cores and its events: a row each, what it is, then its number. */
.core-size {
  margin-bottom: 10px;
}
.cores,
.events {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cores li,
.events li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
/* A core, a chip leading to its teams: a row each in the column, side by side on phones. Its share and arrow kept
   whole, the icons giving way. */
.cores li {
  display: block;
}
.core {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 1px 4px 1px 2px;
  color: inherit;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.core:hover {
  border-color: var(--accent);
}
.core:hover .num,
.core:hover .go {
  color: var(--accent);
}
.core-mons {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.core .num {
  flex: none;
}
.go {
  flex: none;
  color: var(--muted);
}
@media (max-width: 720px) {
  .cores {
    flex-direction: row;
    flex-wrap: wrap;
  }
  .core-mons {
    flex: none;
  }
}
.event-what {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.size {
  font-size: 0.75em;
}
.event-name {
  min-width: 0;
  overflow: hidden;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.event-name:hover {
  color: var(--accent);
}
/* Its teams at an event, a bar along the bottom for their share of its teams, against its highest. */
.meter {
  position: relative;
  flex: none;
  min-width: 3.5rem;
  padding-bottom: 4px;
  text-align: right;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
}
.meter::before {
  right: 0;
  height: 1px;
  background: var(--border);
}
.meter::after {
  width: calc(100% * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
</style>
