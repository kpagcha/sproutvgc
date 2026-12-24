<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { useElementSize, useMediaQuery, useWindowSize } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { available, pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { POKEMON, splitForme } from '@/data/pokemon'
import type { TeamEntry } from '@/data/teams'
import { loadEventUsage, loadOnlineEvents, type EventUsage, type Standing } from '@/data/tournaments'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import { eventRows, monBefore, trendOf, type MonNumbers } from '@/lib/monEvents'
import { buildsAndMates } from '@/lib/teamFilters'
import { betterPlaced, CORE_SIZES, numbersOf, topCores, usageOf } from '@/lib/teamStats'
import { formatCategories, formatWindow, regulationOf } from '@/lib/teamWindow'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import AppLink from '@/components/AppLink'
import BuildCards from '@/components/BuildCards.vue'
import MonEvents from '@/components/MonEvents.vue'
import MonStats from '@/components/MonStats.vue'
import MonTrend from '@/components/MonTrend.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SideLayout from '@/components/SideLayout.vue'
import SectionNav from '@/components/SectionNav.vue'
import SkeletonBone from '@/components/SkeletonBone.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StandingRow from '@/components/StandingRow.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// A Pokémon at the tournaments (`/meta/tournaments/pokemon/:id`, from the tournaments' Pokémon tab): over the events the
// Teams page's choice takes (`useTeamsWindow`: `?w=`, `?cat=`, `?who=`, remembered as last left), its usage, teams,
// win rate, top cut and best placing; its builds and teammates on its teams (`buildsAndMates`, as
// an event's standings filtered by it have them) and its best-placed teams; and beside them its most
// common cores (each the way to the Teams page with it). First, its usage over the events (`monEvents.ts`): a chart of every one there is,
// those of the window marked (`MonTrend`), and a row for each of the window's, against the events before it (`MonEvents`). While it loads, the whole
// page is laid out with placeholders, and shows once everything it counts is in, so nothing moves (`pending`).

const route = useRoute()
const id = computed(() => String(route.params.id) as PokemonId)
const known = computed(() => !!POKEMON[id.value])

const {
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
  total,
  span,
  regs,
} = useTeamsWindow()

/** Its teams of those counted. */
const teams = computed(() => windowTeams.value.filter((x) => x.team.some(([p]) => p === id.value)))
/** The share of all the teams counted that made the top cut, its own against it. */
const fieldCut = computed(() => windowTeams.value.filter((x) => x.stage === 2).length / (total.value || 1))
const numbers = computed<MonNumbers | null>(() => {
  const x = numbersOf(teams.value, total.value)
  return x && { ...x, total: total.value, cut: x.cut / x.n, fieldCut: fieldCut.value }
})

// Every event's few numbers, for its trend: the online ones' only once they count. Null until those that count are in,
// so nothing is set against half of them.
const officialUsage = shallowRef<Record<string, EventUsage> | null>(null)
const onlineUsage = shallowRef<Record<string, EventUsage> | null>(null)
/** A failed load counts as no numbers: the page shows without its trend rather than never. */
const loadUsage = (c?: 'online') => loadEventUsage(c).catch((): Record<string, EventUsage> => ({}))
void loadUsage().then((u) => (officialUsage.value = u))
/** Whether the online events are known: until then, the window lacks those of its own. */
const onlineListed = ref(false)
const online = computed(() => categories.value.includes('online'))
watch(
  online,
  (on) => {
    if (!on || onlineUsage.value) return
    void loadUsage('online').then((u) => (onlineUsage.value = u))
    void loadOnlineEvents()
      .catch(() => undefined)
      .then(() => (onlineListed.value = true))
  },
  { immediate: true },
)
const usage = computed(() => {
  if (!online.value) return officialUsage.value
  return officialUsage.value && onlineUsage.value ? { ...officialUsage.value, ...onlineUsage.value } : null
})
/** Whether some of what the page counts is still loading: teams, the online events, every event's numbers. */
const arriving = computed(() => loading.value || (online.value && !onlineListed.value) || !usage.value)
/** Whether it has all been in once: from then on, another choice of events shows over the last one's numbers. */
const ready = ref(false)
watch(
  arriving,
  (on) => {
    if (!on) ready.value = true
  },
  { immediate: true },
)
/** Whether the page shows placeholders: until all of it is in, or with no teams yet to show meanwhile. */
const pending = computed(() => !ready.value || (arriving.value && !total.value))
/** Its usage over the events before the window, as the Pokémon tab's trends have it. */
const before = computed(() =>
  usage.value ? monBefore(id.value, usage.value, window.value, shownEvents.value, pool.value, who.value) : null,
)
/** Its usage at each event of the window it was brought to, the latest first; and over every event there is, those of
 * the window marked. */
const rows = computed(() => (usage.value ? eventRows(id.value, usage.value, shownEvents.value, who.value) : []))
const trend = computed(() =>
  usage.value ? trendOf(id.value, usage.value, pool.value, new Set(shownEvents.value.map((e) => e.id)), who.value) : [],
)
const EVENTS_TOP = 5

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
 * each shown by the rest of its Pokémon, it being in every one. Those shown: `coresShown`. */
const CORES = 40
const coreSize = ref('2')
const coreSizes = CORE_SIZES.map((n) => ({ value: String(n), label: String(n) }))
const order = computed(() => new Map([...usageOf(windowTeams.value).keys()].map((p, i) => [p, i])))
const cores = computed(() =>
  topCores(teams.value, Number(coreSize.value), teams.value.length, order.value, 400)
    .filter((c) => c.mons.includes(id.value))
    .slice(0, CORES)
    .map((c) => ({ ...c, mons: [id.value, ...c.mons.filter((p) => p !== id.value)] })),
)
/** What's stuck to the top, the row of links, for the side column to stick under it. */
const sectionNav = useTemplateRef<{ $el: HTMLElement }>('sectionNav')
const { height: navHeight } = useElementSize(() => sectionNav.value?.$el, undefined, { box: 'border-box' })
/** How many cores are shown: beside the rest, as many as the window's height fits, stuck, with the panel's label, sizes
 * and foot; under it (narrower than `SideLayout`'s column), `CORES_NARROW`. */
const CORES_NARROW = 10
const CORES_MIN = 5
const wide = useMediaQuery('(min-width: 1100px)')
const { height: windowHeight } = useWindowSize()
const coresPanel = useTemplateRef<HTMLElement>('coresPanel')
const coresList = useTemplateRef<HTMLElement>('coresList')
const coresFit = ref(CORES_NARROW)
watch(
  [coresPanel, coresList, wide, windowHeight, navHeight],
  ([panel, list]) => {
    const row = (list?.firstElementChild as HTMLElement | null | undefined)?.offsetHeight
    if (!wide.value) coresFit.value = CORES_NARROW
    else if (panel && list && row) {
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0
      // The column's room (`SideLayout`): 12px over and under it, and 8px for its panel's shadow.
      const room = windowHeight.value - navHeight.value - 32 - (panel.offsetHeight - list.offsetHeight)
      coresFit.value = Math.max(CORES_MIN, Math.floor((room + gap) / (row + gap)))
    }
  },
  { immediate: true, flush: 'post' },
)
const coresShown = computed(() => cores.value.slice(0, coresFit.value))

const teamsWith = (mons: readonly PokemonId[]): NamedLocation => ({
  name: 'teams',
  query: { ...kept.value, core: mons.join(',') },
})
/** Its cores of the size picked, on the Teams page. */
const allCores = computed<NamedLocation>(() => ({
  name: 'teams',
  query: { ...kept.value, core: id.value, view: 'cores', size: coreSize.value },
}))
/** The events picked, for a build's page to count the same (the window named even when it's the default, so that page
 * doesn't put back another last left). */
const windowQuery = computed(() => ({
  ...kept.value,
  w: formatWindow(window.value) ?? `reg-${regulationOf({ kind: 'regulation', regulation: '' }, pool.value)}`,
  cat: formatCategories(categories.value),
}))

const name = computed(() => splitForme(id.value, refName(pokemon(id.value))))
const monName = (p: PokemonId) => refName(pokemon(p))
// Its sections, as the row of links at its top lists them: those it shows.
const sections = computed(() => [
  { id: 'sec-events', label: t('tournamentMon.events') },
  ...(pending.value || detail.value.builds.length ? [{ id: 'sec-builds', label: t('tournamentMon.builds') }] : []),
  { id: 'sec-best', label: t('tournamentMon.best') },
  { id: 'sec-cores', label: t('tournamentMon.cores') },
])
</script>

<template>
  <div v-if="known" :style="{ '--band-height': `${navHeight}px` }">
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav v-if="pending || numbers" ref="sectionNav" :sections="sections" />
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
          <span v-if="pending" class="small"><SkeletonBone width="16rem" /></span>
          <span v-else-if="shownEvents.length" class="muted small"
            >{{ span }} · {{ t('teams.facts.regulation', { reg: regs }) }}</span
          >
        </div>
      </div>
      <!-- Its numbers over the window, to the right of what it is. -->
      <MonStats
        v-if="pending || numbers"
        :numbers="pending ? null : numbers"
        :before
        :class="{ 'meta-stale': !pending && loading }"
      />
    </div>

    <p v-if="!pending && !shownEvents.length" class="panel muted">{{ t('teams.noEvents') }}</p>
    <p v-else-if="!pending && !numbers" class="panel muted">{{ t('tournamentMon.none') }}</p>
    <SideLayout v-else :aria-busy="pending">
      <!-- Its usage over every event there is, those of the window marked, then a row for each of the window's. -->
      <section id="sec-events" class="panel banded">
        <h2 class="band">{{ t('tournamentMon.events') }}</h2>
        <template v-if="pending || !usage">
          <SkeletonBone height="200px" class="trend" />
          <SkeletonBone v-for="i in EVENTS_TOP" :key="i" height="32px" class="bone-row" />
        </template>
        <template v-else>
          <MonTrend v-if="trend.length > 1" :id :points="trend" class="trend" />
          <MonEvents
            v-if="rows.length"
            :id
            :rows
            :top="EVENTS_TOP"
            :remember="`tournamentMon:${id}`"
            :regulations="regs.includes(',')"
          />
        </template>
      </section>
      <section v-if="pending || detail.builds.length" id="sec-builds" class="panel banded">
        <h2 class="band">{{ t('tournamentMon.builds') }}</h2>
        <SkeletonBone v-if="pending" height="380px" />
        <BuildCards
          v-else
          :pokemon="id"
          :builds="detail.builds"
          :window="windowQuery"
          :remember="`tournamentMon:builds:${id}`"
        />
      </section>
      <section id="sec-best" class="panel banded">
        <h2 class="band">{{ t('tournamentMon.best') }}</h2>
        <template v-if="pending">
          <SkeletonBone v-for="i in BEST" :key="i" height="38px" class="bone-row" />
        </template>
        <ol v-else class="best-teams">
          <li v-for="x in best" :key="`${x.event.id}:${x.placing}`">
            <StandingRow :s="standingOf(x)" :event="x.event.id" :open="false" :marked show-event dialog />
          </li>
        </ol>
        <p class="foot">
          <AppLink :to="teamsWith([id])">{{ t('tournamentMon.allTeams') }} ›</AppLink>
        </p>
      </section>
      <!-- A plain panel, a small label heading it, as the Events tab's column: the bands are the main column's. -->
      <template #side>
        <!-- Its most common cores of a size, each the way to the Teams page with it: of 2, its teammates. -->
        <section id="sec-cores" ref="coresPanel" class="panel">
          <h2 class="side-label">{{ t('tournamentMon.cores') }}</h2>
          <SegmentedControl
            v-model="coreSize"
            class="core-size"
            :label="t('tournamentMon.coreSize')"
            :options="coreSizes"
          />
          <template v-if="pending">
            <SkeletonBone v-for="i in coresFit" :key="i" height="34px" class="bone-core" />
          </template>
          <p v-else-if="!cores.length" class="muted small">{{ t('tournamentMon.noCores') }}</p>
          <ol v-else ref="coresList" class="cores">
            <!-- Each a chip leading to the teams with it: the rest of its Pokémon, its share, an arrow. -->
            <li v-for="c in coresShown" :key="c.key">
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
          <p v-if="!pending && cores.length" class="foot">
            <AppLink :to="allCores">{{ t('tournamentMon.allCores') }} ›</AppLink>
          </p>
        </section>
      </template>
    </SideLayout>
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
/* What it is and the window at its left, its numbers at its right, a block each in a row; where they don't fit beside
   it, under it. */
.heading {
  --best-max: 16rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 32px;
}
.what {
  min-width: 0;
}
.side-label {
  margin: 0 0 6px;
  font-size: 0.8em;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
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
  scroll-margin-top: calc(var(--band-height, 36px) + 12px);
}
.trend {
  margin-bottom: 12px;
}
/* The rows to come, while they load. */
.bone-row + .bone-row {
  margin-top: 10px;
}
.bone-core + .bone-core {
  margin-top: 6px;
}
/* Its cores: a row each, what it is, then its number. */
.core-size {
  margin-bottom: 10px;
}
.cores {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cores li {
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
</style>
