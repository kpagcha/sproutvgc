<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { eventsIn, loadTeams, type TeamEntry } from '@/data/teams'
import { LIVE_EVENTS, UPCOMING, type TournamentCategory, type TournamentEvent } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import { topCores, usageOf } from '@/lib/teamStats'
import { DEFAULT_WINDOW, eventsOfWindow, RECENT_DAYS } from '@/lib/teamWindow'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import LiveTag from '@/components/LiveTag.vue'
import PokemonIcon from '@/components/PokemonIcon'

// The tournaments at a glance, beside the Events timeline (`TournamentsView`): the events under way and who leads them,
// the next one to come, and over the recent events of the latest regulation (the Teams page's default window,
// `DEFAULT_WINDOW`, of the timeline's categories) the most used Pokémon and the most common cores of three, each the
// way to its page. From 1100px a column of panels (`SideLayout`'s), not banded, each headed by a small label;
// narrower, one panel over the timeline, its parts side by side where they fit; on phones, where the timeline matters
// most, folded to one line (the event under way, the most used Pokémon) that unfolds it, left as last left.

const props = defineProps<{ category: 'official' | 'online' | 'both'; minPlayers: string }>()

const wide = useMediaQuery('(min-width: 1100px)')
const phone = useMediaQuery('(max-width: 720px)')

/** Unfolded on phones, remembered. */
const OPEN_KEY = 'sproutvgc.tournaments.glance'
function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}
const open = ref(readOpen())
function toggle() {
  open.value = !open.value
  try {
    if (open.value) localStorage.setItem(OPEN_KEY, '1')
    else localStorage.removeItem(OPEN_KEY)
  } catch {
    // Unfolded for this visit alone.
  }
}
const folded = computed(() => phone.value && !open.value)
/** The event under way named on the folded line: the first not over yet, else the first. */
const liveFirst = computed(() => LIVE_EVENTS.find((e) => !e.live.completed) ?? LIVE_EVENTS[0])
/** How many of the most used the folded line shows. */
const LINE_TOP = 6

const categories = computed((): TournamentCategory[] =>
  props.category === 'both' ? ['official', 'online'] : [props.category],
)
const pool = computed(() =>
  eventsIn(categories.value).filter((e) => e.category !== 'online' || e.players >= Number(props.minPlayers)),
)
const shown = computed(() => eventsOfWindow(DEFAULT_WINDOW, pool.value))
const regulation = computed(() => shown.value[0]?.regulation)

// The teams of the window's events, a regulation and category at a time.
const loaded = shallowRef(new Map<string, TeamEntry[]>())
const keysOf = (events: readonly TournamentEvent[]) => [...new Set(events.map((e) => `${e.category}:${e.regulation}`))]
watch(
  () => keysOf(shown.value),
  (keys) => {
    for (const key of keys) {
      if (loaded.value.has(key)) continue
      const [category, reg] = key.split(':') as [TournamentCategory, string]
      void loadTeams(category, reg).then((teams) => {
        loaded.value = new Map(loaded.value).set(key, teams)
      })
    }
  },
  { immediate: true },
)
const loading = computed(() => keysOf(shown.value).some((k) => !loaded.value.has(k)))
function teamsOf(events: readonly TournamentEvent[]) {
  const ids = new Set(events.map((e) => e.id))
  return keysOf(events).flatMap((k) => (loaded.value.get(k) ?? []).filter((x) => ids.has(x.event.id)))
}
const teams = computed(() => teamsOf(shown.value))
const usage = computed(() => {
  const n = teams.value.length
  return new Map([...usageOf(teams.value)].map(([id, k]) => [id, n ? k / n : 0]))
})

/** The most used, the most first. */
const TOP = 12
const top = computed(() => [...usage.value].slice(0, TOP).map(([id, share]) => ({ id, share })))
/** The most common cores of three. */
const CORES = 6
const order = computed(() => new Map([...usage.value.keys()].map((p, i) => [p, i])))
const cores = computed(() => topCores(teams.value, 3, teams.value.length, order.value, CORES))

/** The window, named in full on the way to the pages it leads to, so they don't put back another one last left. */
const kept = computed(() => ({
  w: 'recent',
  cat: props.category === 'official' ? undefined : props.category,
  min: props.category !== 'official' && props.minPlayers !== '20' ? props.minPlayers : undefined,
}))
const allPokemon = computed((): NamedLocation => ({ name: 'tournamentsPokemon', query: kept.value }))
const monTo = (id: PokemonId): NamedLocation => ({ name: 'tournamentMon', params: { id }, query: kept.value })
const coreTo = (mons: readonly PokemonId[]): NamedLocation => ({
  name: 'teams',
  query: { ...kept.value, core: mons.join(',') },
})

const next = computed(() => UPCOMING[0])
const date = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(locale.value, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
const monName = (id: PokemonId) => refName(pokemon(id))
const count = (n: number) => n.toLocaleString(locale.value)
</script>

<template>
  <div class="summary">
    <!-- The next event, and the way to all those to come: a panel of its own, always shown, a line or two. -->
    <section v-if="next" class="panel next">
      <h2 class="label">{{ t('tournaments.summary.next') }}</h2>
      <a :href="next.info ?? next.url" target="_blank" rel="noopener" class="name">{{ next.name }} ↗</a>
      <span class="small muted"
        >{{ date(next.date) }}<template v-if="next.type"> · {{ t(`tournaments.type.${next.type}`) }}</template> ·
        <CountryFlag :code="next.country"
      /></span>
      <AppLink :to="{ name: 'upcomingTournaments' }" class="to-upcoming small"
        >{{ t('tournaments.toUpcoming', { n: count(UPCOMING.length) }) }} ›</AppLink
      >
    </section>
    <div class="rest" :class="{ 'panel strip': !wide, folded }">
      <!-- On phones, a line that unfolds the rest: the event under way, and the most used Pokémon. -->
      <button
        v-if="phone"
        type="button"
        class="glance"
        :aria-expanded="open"
        :aria-label="t('tournaments.summary.glance')"
        @click="toggle"
      >
        <span v-if="liveFirst" class="glance-live">
          <LiveTag :live="liveFirst.live" :teams-in="liveFirst.teams >= liveFirst.players" short class="small" />
          <span class="glance-name small">{{ liveFirst.name }}</span>
        </span>
        <span v-else class="label glance-label">{{ t('tournaments.summary.top') }}</span>
        <span v-if="!loading" class="glance-mons" aria-hidden="true">
          <PokemonIcon v-for="m in top.slice(0, LINE_TOP)" :id="m.id" :key="m.id" />
        </span>
        <ChevronDown :size="16" class="glance-chevron" :class="{ up: open }" aria-hidden="true" />
      </button>
      <template v-if="!folded">
        <!-- The events under way, and who leads each. -->
        <section v-if="LIVE_EVENTS.length" :class="[wide ? 'panel' : 'part', 'live-part']">
          <h2 class="label">{{ t('tournaments.summary.live') }}</h2>
          <ul class="list">
            <li v-for="e in LIVE_EVENTS" :key="e.id" class="live">
              <AppLink :to="{ name: 'tournament', params: { id: e.id } }" class="name">{{ e.name }}</AppLink>
              <LiveTag :live="e.live" :teams-in="e.teams >= e.players" short class="small" />
              <span v-if="e.live.leader" class="small leader"
                ><span class="muted">{{ t('tournaments.leader') }}</span> {{ e.live.leader.player }}
                <span class="muted num">{{ e.live.leader.wins }}–{{ e.live.leader.losses }}</span></span
              >
              <span v-if="e.live.leader?.team.length" class="team">
                <PokemonIcon v-for="(p, i) in e.live.leader.team" :id="p" :key="i" />
              </span>
            </li>
          </ul>
        </section>
        <!-- The most used Pokémon of the recent events, each its usage under it. -->
        <section v-if="shown.length" :class="[wide ? 'panel' : 'part', 'wide-part']">
          <h2 class="label">{{ t('tournaments.summary.top') }}</h2>
          <p class="small muted line">
            {{ t('tournaments.summary.window', { weeks: RECENT_DAYS / 7, reg: regulation ?? '' }) }}
          </p>
          <p v-if="loading" class="small muted">{{ t('teams.loading') }}</p>
          <template v-else>
            <ol class="top">
              <li v-for="m in top" :key="m.id">
                <AppLink v-tip="monName(m.id)" :to="monTo(m.id)" class="top-mon" :aria-label="monName(m.id)">
                  <PokemonIcon :id="m.id" />
                  <span class="num small">{{ percent(m.share) }}</span>
                </AppLink>
              </li>
            </ol>
            <AppLink :to="allPokemon" class="foot small">{{ t('tournaments.summary.allPokemon') }} ›</AppLink>
          </template>
        </section>
        <!-- The most common cores of three, each the way to its teams. -->
        <section v-if="!loading && cores.length" :class="wide ? 'panel' : 'part'">
          <h2 class="label">{{ t('tournaments.summary.cores') }}</h2>
          <ol class="list cores">
            <li v-for="c in cores" :key="c.key">
              <AppLink
                v-tip="c.mons.map(monName).join(' · ')"
                :to="coreTo(c.mons)"
                class="core"
                :aria-label="c.mons.map(monName).join(', ')"
              >
                <span class="core-mons"><PokemonIcon v-for="p in c.mons" :id="p" :key="p" /></span>
                <span class="num small">{{ percent(c.numbers.share) }}</span>
                <ChevronRight :size="14" class="go" aria-hidden="true" />
              </AppLink>
            </li>
          </ol>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* From 1100px, the panels one under the other, the events under way first; narrower, the next event's panel, then
   the rest in one panel. */
.summary {
  display: flex;
  flex-direction: column;
}
/* In the column, no room under its last panel; over the timeline, the panels' own room under them. */
.rest:not(.strip) > :last-child {
  margin-bottom: 0;
}
.rest:not(.strip) {
  display: contents;
}
.rest:not(.strip) > .live-part {
  order: -1;
}
/* The next event: its label, name, when and where, and the way to all those to come, wrapping as they need; in the
   column, a line each. */
.next {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
}
.next .label {
  margin: 0;
}
.to-upcoming {
  margin-left: auto;
  font-weight: bold;
  white-space: nowrap;
}
@media (min-width: 1100px) {
  .next {
    flex-direction: column;
    align-items: flex-start;
  }
  .next .label {
    margin-bottom: 2px;
  }
  .to-upcoming {
    margin: 4px 0 0;
  }
}
p {
  margin: 0;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.name {
  font-weight: bold;
}
.line {
  margin: 2px 0 6px;
}
.foot {
  display: inline-block;
  margin-top: 6px;
  font-weight: bold;
}
/* An event under way: its name, where it's at, who leads and their six. */
.live {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.live + .live {
  padding-top: 6px;
  border-top: 1px solid var(--border);
}
.team {
  display: flex;
}
/* The most used, four to a row: its icon, its usage under it. */
.top {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.top-mon {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2px 0;
  color: inherit;
}
.top-mon:hover {
  color: var(--accent);
  background: var(--hover);
  text-decoration: none;
}
/* A core, a chip leading to its teams, as a Pokémon's page has them. */
.core {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 1px 4px 1px 2px;
  color: inherit;
  background: var(--panel-alt);
  border: 1px solid var(--border);
}
.core:hover {
  border-color: var(--accent);
  text-decoration: none;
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
/* Narrower than 1100px: one panel over the timeline, its parts side by side where they fit, the most used across a
   whole row of their own; on phones one under the other, each compact. */
.strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 12px 20px;
}
.strip .wide-part {
  grid-column: 1 / -1;
}
.strip .top {
  grid-template-columns: repeat(auto-fill, minmax(3rem, 1fr));
}
.label {
  margin: 0 0 4px;
  font-size: 0.8em;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
/* On phones, the line that unfolds the rest: across the panel, the event under way cut short where it runs out of room,
   then as many of the most used as fit; folded, the panel no taller than it. */
.glance {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: none;
  box-shadow: none;
  cursor: pointer;
}
.glance-live {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 60%;
}
.glance-live > :first-child {
  flex: none;
}
.glance-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: bold;
}
.glance-label {
  flex: none;
  margin: 0;
}
.glance-mons {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.glance-chevron {
  flex: none;
  margin-left: auto;
  color: var(--muted);
  transition: transform 0.15s ease-out;
}
.glance-chevron.up {
  transform: rotate(180deg);
}
.glance:hover .glance-chevron {
  color: var(--accent);
}
:root:root .summary.strip.folded {
  padding-block: 4px;
}
/* On phones, the cores as chips, side by side; the parts one under the other, a rule between each, and under the line
   that unfolds them. */
@media (max-width: 720px) {
  .strip:not(.folded) > .glance {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border);
  }
  .strip .part + .part {
    padding-top: 10px;
    border-top: 1px solid var(--border);
  }
  .strip {
    gap: 10px;
  }
  .strip .cores {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  .strip .core-mons {
    flex: none;
  }
}
</style>
