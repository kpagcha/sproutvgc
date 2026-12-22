<script setup lang="ts">
import { computed, provide, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { available, pokemon, type PokemonId } from '@/data/dex'
import { percent, regulationSnapshot } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import { buildOfParam, isSetOf, listed, type Slot, type Standing } from '@/data/tournaments'
import { locale, t, tSlots } from '@/i18n'
import { refName } from '@/i18n/refName'
import { META_LINKS } from '@/lib/links'
import { betterPlaced, MIN_TEAMS, numbersOf, winRate, type TeamNumbers } from '@/lib/teamStats'
import { medalOf } from '@/lib/tournamentStats'
import { formatWindow, MIN_PLAYERS } from '@/lib/teamWindow'
import { useGradualRows } from '@/composables/useGradualRows'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import CheckChip from '@/components/CheckChip.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SectionNav from '@/components/SectionNav.vue'
import StandingRow from '@/components/StandingRow.vue'
import TeamSets from '@/components/TeamSets.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// One of a Pokémon's builds (`/meta/pokemon/:id/build?b=`, `buildParam`: the same item, ability, nature and moves), at
// the tournaments the Teams page's choice takes (`useTeamsWindow`: `?w=`, `?cat=`, `?who=`; its links name the events
// their builds were counted from, an older link's `?reg=` read as that regulation's): the build as a set's card, how its
// teams did beside it as the Pokémon's page at the tournaments has its numbers (its teams and their share of the
// Pokémon's, win rate, top cut, best placing, each against the Pokémon's with any build), and every team that ran it,
// the best finishes first (the top cut by placing, then by record, the latest event first), each a standings row
// (`StandingRow`) naming its event, unfolding to its whole sets, the build marked; the first `TOP` until unfolded. From
// the teams' index, no standings loaded. Not among the pages meant to be found: there are thousands.
const route = useRoute()
const id = computed(() => String(route.params.id) as PokemonId)
const build = computed(() => buildOfParam(String(route.query.b ?? '')))
const exists = computed(() => available(pokemon(id.value)) && !!build.value)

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
  span,
  regs,
} = useTeamsWindow(undefined, (q) =>
  typeof q.reg === 'string' && q.reg && q.w == null
    ? { w: formatWindow({ kind: 'regulation', regulation: q.reg }), reg: undefined }
    : null,
)

// Its links to meta pages open on the data of the latest event's regulation, the one its teams were played on.
const regulation = computed(() => shownEvents.value[0]?.regulation)
const metaOf = computed(() => (regulation.value ? regulationSnapshot(regulation.value)?.id : undefined))
provide(META_LINKS, () => metaOf.value)

// Official, unofficial or both, a chip each beside the window's button (one always on), the window's own choice.
const withOfficial = computed({
  get: () => categories.value.includes('official'),
  set: (on) => (categories.value = on ? ['official', ...categories.value.filter((c) => c !== 'official')] : ['online']),
})
const withOnline = computed({
  get: () => categories.value.includes('online'),
  set: (on) => (categories.value = on ? [...categories.value.filter((c) => c !== 'online'), 'online'] : ['official']),
})

const marked = (slot: Slot) => !!build.value && isSetOf(slot, id.value, build.value)

/** The teams with the Pokémon from a team list, and those with the build among them, the furthest first. */
const teams = computed(() => {
  const b = build.value
  const all: TeamEntry[] = []
  const ran: TeamEntry[] = []
  for (const x of windowTeams.value) {
    const slot = x.team.find((s) => s[0] === id.value && listed(s))
    if (!slot) continue
    all.push(x)
    if (b && isSetOf(slot, id.value, b)) ran.push(x)
  }
  const rate = (x: TeamEntry) => x.wins / (x.wins + x.losses || 1)
  ran.sort(
    (x, y) =>
      Number(y.stage === 2) - Number(x.stage === 2) ||
      (x.stage === 2 ? x.placing - y.placing : 0) ||
      rate(y) - rate(x) ||
      y.wins - x.wins ||
      y.event.date.localeCompare(x.event.date) ||
      x.placing - y.placing,
  )
  return { all, ran }
})
/** How its teams did, and the Pokémon's with any build. */
const own = computed(() => numbersOf(teams.value.ran, teams.value.all.length))
const any = computed(() => numbersOf(teams.value.all, windowTeams.value.length))
const rateOf = (n: TeamNumbers) => (n.n >= MIN_TEAMS ? winRate(n) : null)
const rateText = (n: TeamNumbers) => {
  const r = rateOf(n)
  return r === null ? '—' : percent(r)
}
const rateClass = (n: TeamNumbers) => {
  const r = rateOf(n)
  return r === null ? 'muted' : r >= 0.5 ? 'up' : 'down'
}
/** Its best-placed team (`betterPlaced`), as the Pokémon's page has it. */
const best = computed(() =>
  teams.value.ran.reduce<TeamEntry | null>((b, x) => (!b || betterPlaced(x, b) ? x : b), null),
)

/** The build as a set's card. */
const slot = computed<Slot | null>(() =>
  build.value ? [id.value, build.value.item, build.value.ability, build.value.nature, build.value.moves] : null,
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
const keyOf = (x: TeamEntry) => `${x.event.id}:${x.placing}`

// The teams, the first `TOP` until unfolded; unfolded, drawn a chunk a frame. A team unfolded to its sets by its key.
const TOP = 20
const showAll = useUnfolded(() => `buildTeams:${id.value}:${String(route.query.b ?? '')}`)
const shown = computed(() => (showAll.value ? teams.value.ran : teams.value.ran.slice(0, TOP)))
const drawn = useGradualRows(shown)
const open = shallowRef(new Set<string>())
function toggle(key: string) {
  const next = new Set(open.value)
  if (!next.delete(key)) next.add(key)
  open.value = next
}
const count = (n: number) => n.toLocaleString(locale.value)

// Its sections, as the row of links at its top lists them: the build and how it did, and its teams once there are any.
const sections = computed(() => [
  { id: 'sec-build', label: t('metaBuild.build') },
  ...(teams.value.ran.length ? [{ id: 'sec-teams', label: t('metaBuild.teams') }] : []),
])
</script>

<template>
  <template v-if="exists">
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav :sections />
    <section id="sec-build" class="panel">
      <h1 class="title">
        <PokemonIcon :id="id" />
        <span
          ><template v-for="(part, i) in tSlots('metaBuild.title')" :key="i"
            ><template v-if="typeof part === 'string'">{{ part }}</template
            ><AppLink v-else :to="{ name: 'metaPokemon', params: { id }, query: { meta: metaOf } }">{{
              refName(pokemon(id))
            }}</AppLink></template
          ></span
        >
      </h1>
      <p class="links">
        <AppLink :to="{ name: 'tournamentMon', params: { id }, query: kept }">{{ t('metaBuild.toMon') }} ›</AppLink>
      </p>
      <div class="window">
        <TeamsWindow
          v-model:window="window"
          v-model:categories="categories"
          v-model:min-players="minPlayers"
          v-model:who="who"
          :events="pool"
          :shown="shownEvents"
          :teams="windowTeams.length"
          @reset="resetIncluded"
        />
        <span class="cats">
          <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" :disabled="!withOnline" />
          <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" :disabled="!withOfficial" />
          <select
            v-if="withOnline"
            v-model="minPlayers"
            class="search compact"
            :aria-label="t('tournaments.minPlayers')"
          >
            <option v-for="n in MIN_PLAYERS" :key="n" :value="n">
              {{ n === '0' ? t('tournaments.anySizeOnline') : t('tournaments.minPlayersOnline', { n }) }}
            </option>
          </select>
        </span>
        <span v-if="shownEvents.length" class="muted small"
          >{{ span }} · {{ t('teams.facts.regulation', { reg: regs }) }}</span
        >
      </div>
      <div class="build-head">
        <div class="build-card"><TeamSets v-if="slot" :team="[slot]" /></div>
        <p v-if="!shownEvents.length" class="muted">{{ t('teams.noEvents') }}</p>
        <p v-else-if="loading && !windowTeams.length" class="muted">{{ t('metaBuild.loading') }}</p>
        <p v-else-if="!own || !any" class="muted">{{ t('metaBuild.none') }}</p>
        <!-- How its teams did, a block each as the Pokémon's page at the tournaments has them, its teams with any build
             under each. -->
        <div v-else class="stats" :class="{ 'meta-stale': loading }">
          <div class="stat">
            <span class="label muted">{{ t('metaBuild.teamsStat') }}</span>
            <strong class="num">{{ count(own.n) }}</strong>
            <span class="muted small">{{ t('metaBuild.ofIts', { n: percent(own.share), of: count(any.n) }) }}</span>
          </div>
          <div class="stat">
            <span class="label muted">{{ t('metaBuild.winRate') }}</span>
            <strong class="num" :class="rateClass(own)">{{ rateText(own) }}</strong>
            <span class="muted small">{{ t('metaBuild.vs', { value: rateText(any) }) }}</span>
          </div>
          <div class="stat">
            <span class="label muted">{{ t('metaBuild.topCut') }}</span>
            <strong class="num">{{ percent(own.cut / own.n) }}</strong>
            <span class="muted small">{{ t('metaBuild.vs', { value: percent(any.cut / any.n) }) }}</span>
          </div>
          <div v-if="best" class="stat">
            <span class="label muted">{{ t('metaBuild.best') }}</span>
            <AppLink
              :to="{ name: 'tournamentPlayer', params: { id: best.event.id, placing: String(best.placing) } }"
              class="best-link"
            >
              <strong class="num placing" :class="best.stage === 2 ? medalOf(best.placing) : undefined"
                >#{{ best.placing }}</strong
              >
              <span class="small who">{{ best.player }}</span>
            </AppLink>
            <span class="muted small event">{{ best.event.name }}</span>
          </div>
        </div>
      </div>
    </section>

    <section v-if="teams.ran.length" id="sec-teams" class="panel banded">
      <h2 class="band">{{ t('metaBuild.teams') }}</h2>
      <ol class="teams">
        <li v-for="x in drawn" :key="keyOf(x)" v-memo="[x, open.has(keyOf(x)), build, locale]" class="team-row">
          <StandingRow
            :s="standingOf(x)"
            :event="x.event.id"
            :open="open.has(keyOf(x))"
            :marked
            show-event
            @toggle="toggle(keyOf(x))"
          />
        </li>
      </ol>
      <MoreToggle v-model:all="showAll" :n="teams.ran.length" :top="TOP" />
    </section>
  </template>
  <div v-else class="panel">
    <p>{{ t('metaBuild.none') }}</p>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.title a {
  color: inherit;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0 0 10px;
  font-weight: bold;
}
.cats {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
/* The online events' size, as the tournaments' timeline has it. */
.compact.search {
  width: auto;
  margin: 0;
  padding: 3px 4px;
  line-height: 1.1;
  font-size: 0.875em;
  border-width: 1px;
  box-shadow: var(--hard-sm);
}
.window {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}
/* The build's card, and beside it (on phones, under it) how its teams did. */
.build-head {
  display: grid;
  grid-template-columns: minmax(0, 22rem) minmax(0, 1fr);
  align-items: start;
  gap: 16px 24px;
  margin-top: 12px;
}
.build-card :deep(.sets) {
  grid-template-columns: minmax(0, 1fr);
  padding: 0 0 4px;
}
/* Its numbers, a block each in a row, as the Pokémon's page at the tournaments has them. */
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
  gap: 12px 24px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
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
/* A medal's border and padding (3px) taken back, so its number and the line under it sit level with the other blocks',
   and its line 0.3em shorter than the text's 1.45, for its shadow to clear the line under it. */
.placing.medal {
  line-height: 1.15;
  margin-block: calc(0.15em - 3px);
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
/* Room above a section scrolled to for the row of links stuck to the top. */
section {
  scroll-margin-top: 48px;
}
.teams {
  margin: 0;
  padding: 0;
  list-style: none;
}
.team-row + .team-row {
  border-top: 1px solid var(--border);
}
@media (max-width: 720px) {
  .build-head {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
