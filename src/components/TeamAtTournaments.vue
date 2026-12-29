<script setup lang="ts">
import { computed } from 'vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import type { TournamentCategory } from '@/data/tournaments'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { formatCore } from '@/lib/teamFilters'
import {
  closestTeams,
  commonChange,
  largestCore,
  MIN_TEAMS,
  numbersOf,
  sortMons,
  usageOf,
  winRate,
} from '@/lib/teamStats'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's team at the tournaments (`useRegulationTeams`: the regulation's official events' teams, else its
// online ones'), a panel among its insights: a sentence saying how many teams have its Pokémon and how many all but
// one (or, with none, the most of them any have), its top cut and win rate beside every team's once enough have it,
// and the way to the Teams page with it, or the part of it teams have, as the core. Then those teams, the best placed
// first, each leading to that player's page at the event: the team in its own order, what a team hasn't grayed, then
// who it has instead; and over them, the change most teams made.
const props = defineProps<{
  /** The team's Pokémon, each as the tournaments count it (a Mega its own). */
  mons: readonly PokemonId[]
  teams: readonly TeamEntry[] | null
  category: TournamentCategory | null
  regulation: string | undefined
}>()

const FULL = 6
const SHOWN = 5
/** The most teams with the same six listed while others are close to it, so what they changed shows too. */
const SAME = 2
/** A win rate this far from half is good or bad; nearer, it says nothing. */
const LOPSIDED = 0.02

const ids = computed(() => [...new Set(props.mons)])
const full = computed(() => ids.value.length === FULL)

/** The teams with two of its Pokémon up, by how many of them they have, each the best placed first. */
const byShared = computed(() => {
  const out = new Map<number, TeamEntry[]>()
  if (!props.teams || ids.value.length < 2) return out
  for (const { team, shared } of closestTeams(props.teams, ids.value, 2)) {
    const list = out.get(shared)
    if (list) list.push(team)
    else out.set(shared, [team])
  }
  return out
})
/** The teams with all of it. */
const whole = computed(() => byShared.value.get(ids.value.length) ?? [])
/** The next ones: with all but one of it, or with no team having it all, the most any have. */
const near = computed(() => {
  for (let k = ids.value.length - 1; k >= 2; k--) {
    const teams = byShared.value.get(k)
    if (teams) return { k, teams }
    if (whole.value.length) break
  }
  return null
})
/** Whether those are told of: always for a full team; for a part of one, only while few teams have it all. */
const showNear = computed(() => !!near.value && (full.value || whole.value.length < SHOWN))

const sentence = computed(() => {
  const k = ids.value.length
  const n = whole.value.length
  const has =
    n === 0
      ? t('builder.tournaments.haveNone', { k })
      : n === 1
        ? t('builder.tournaments.haveOne', { k })
        : t('builder.tournaments.have', { n: n.toLocaleString(), k })
  if (!near.value || !showNear.value) return has
  const m = near.value.teams.length
  const params = { n: m.toLocaleString(), k: near.value.k }
  const rest = n
    ? t(m === 1 ? 'builder.tournaments.moreOne' : 'builder.tournaments.more', params)
    : t(m === 1 ? 'builder.tournaments.partOne' : 'builder.tournaments.part', params)
  return `${has} ${rest}`
})

/** Its top cut and win rate, and every team's, once enough teams have it. */
const numbers = computed(() => {
  if (!props.teams || whole.value.length < MIN_TEAMS) return null
  const its = numbersOf(whole.value, props.teams.length)!
  const all = numbersOf(props.teams, props.teams.length)!
  return { cut: its.cut / its.n, allCut: all.cut / all.n, rate: winRate(its), allRate: winRate(all) }
})
const rateClass = (rate: number) => (rate >= 0.5 + LOPSIDED ? 'good' : rate <= 0.5 - LOPSIDED ? 'bad' : undefined)

/** The change most teams made to a full team. */
const change = computed(() => {
  if (!full.value || near.value?.k !== FULL - 1) return null
  const c = commonChange(near.value.teams, ids.value)
  return c && { ...c, rate: c.teams.length >= MIN_TEAMS ? winRate(numbersOf(c.teams, c.teams.length)!) : null }
})

const usage = computed(() => new Map([...usageOf(props.teams ?? []).keys()].map((id, i) => [id, i] as const)))
const rows = computed(() => {
  const close = showNear.value ? near.value!.teams : []
  const same = whole.value.slice(0, full.value ? Math.max(SAME, SHOWN - close.length) : SHOWN)
  const mine = new Set(ids.value)
  return [...same, ...close].slice(0, SHOWN).map((team) => {
    const has = new Set(team.team.map(([p]) => p))
    const out = ids.value.filter((id) => !has.has(id))
    const others = sortMons(
      [...has].filter((id) => !mine.has(id)),
      usage.value,
    )
    return { team, out: new Set(out), others, read: readOut(out, others) }
  })
})
const names = (list: readonly PokemonId[]) => list.map((id) => refName(pokemon(id))).join(', ')
/** What the icons say, for a screen reader. */
function readOut(out: readonly PokemonId[], others: readonly PokemonId[]) {
  if (full.value && out.length) return t('builder.tournaments.instead', { in: names(others), out: names(out) })
  if (full.value) return ''
  const parts = [out.length && t('builder.tournaments.without', { names: names(out) }), names(others)]
  return parts.filter(Boolean).join('. ')
}

/** The Teams page with it as the core, or with the part of it that teams have; none with no two of it on any. */
const toTeams = computed(() => {
  const core = whole.value.length ? ids.value : props.teams && largestCore(props.teams, ids.value)?.mons
  if (!core) return null
  return {
    name: 'teams',
    query: { core: formatCore(core.map((id) => ({ id }))), ...(props.category === 'online' && { cat: 'online' }) },
  }
})
</script>

<template>
  <section class="panel banded slanted at-tournaments">
    <h2 class="band">{{ t('builder.section.tournaments') }}</h2>
    <p v-if="ids.length < 2" class="muted">{{ t('builder.tournaments.needTwo') }}</p>
    <p v-else-if="!category" class="muted">{{ t('builder.tournaments.none') }}</p>
    <p v-else-if="!teams" class="muted">{{ t('builder.tournaments.loading') }}</p>
    <div v-else class="body">
      <div class="top">
        <div>
          <p class="sentence">{{ sentence }}</p>
          <p v-if="regulation" class="source">
            {{
              t(category === 'online' ? 'builder.tournaments.ofOnline' : 'builder.tournaments.of', {
                n: teams.length.toLocaleString(),
                reg: regulation,
              })
            }}
          </p>
          <p v-if="numbers" class="numbers">
            <span
              >{{ t('teams.col.topCut') }} <b>{{ percent(numbers.cut) }}</b
              >, {{ t('builder.tournaments.allTeams', { share: percent(numbers.allCut) }) }}</span
            >
            <span v-if="numbers.rate !== null && numbers.allRate !== null"
              >{{ t('teams.col.winRate') }} <b :class="rateClass(numbers.rate)">{{ percent(numbers.rate) }}</b
              >, {{ t('builder.tournaments.allTeams', { share: percent(numbers.allRate) }) }}</span
            >
          </p>
        </div>
        <AppLink v-if="toTeams" class="to-teams" :to="toTeams">{{ t('builder.tournaments.toTeams') }} ›</AppLink>
      </div>
      <template v-if="rows.length">
        <h3 class="part-strip">
          {{ t(showNear ? 'builder.tournaments.closest' : 'builder.tournaments.bestPlaced') }}
        </h3>
        <p v-if="change" class="change">
          <span class="change-label">{{ t('builder.tournaments.change') }}</span>
          <span class="change-mons">
            <PokemonIcon :id="change.out" :scale="0.9" /><b>{{ refName(pokemon(change.out)) }}</b>
            <span class="arrow">→</span>
            <PokemonIcon :id="change.in" :scale="0.9" /><b>{{ refName(pokemon(change.in)) }}</b>
          </span>
          <span class="change-numbers"
            >{{ t('teams.ofTeams', { n: change.teams.length.toLocaleString() })
            }}<template v-if="change.rate !== null"
              >, {{ t('builder.tournaments.winRate', { share: percent(change.rate) }) }}</template
            ></span
          >
        </p>
        <ul class="rows" :class="{ part: !full }">
          <li v-for="{ team, out, others, read } in rows" :key="`${team.event.id}:${team.placing}`">
            <AppLink
              class="row"
              :to="{ name: 'tournamentPlayer', params: { id: team.event.id, placing: String(team.placing) } }"
            >
              <span class="mons">
                <PokemonIcon v-for="id in ids" :key="id" :id :scale="0.9" :class="{ out: out.has(id) }" />
                <template v-if="!full && others.length">
                  <span class="plus" aria-hidden="true">+</span>
                  <PokemonIcon v-for="id in others" :key="id" :id :scale="0.9" />
                </template>
              </span>
              <span v-if="full" class="instead" :aria-hidden="out.size ? 'true' : undefined">
                <template v-if="out.size">
                  <span class="arrow">→</span>
                  <PokemonIcon v-for="id in others" :key="id" :id :scale="0.9" />
                  <b v-if="others.length === 1">{{ names(others) }}</b>
                </template>
                <span v-else class="muted">{{ t('builder.tournaments.all', { n: ids.length }) }}</span>
              </span>
              <span v-if="read" class="read-out">{{ read }}</span>
              <span class="who">
                <span class="player">{{ team.player }}</span>
                {{ ' ' }}
                <span class="field">{{
                  t('builder.tournaments.placing', { n: team.placing, of: team.event.players.toLocaleString() })
                }}</span>
                <span class="event"
                  >{{ team.event.name }}<span class="record-in"> · {{ team.wins }}–{{ team.losses }}</span></span
                >
              </span>
              <span class="record">{{ team.wins }}–{{ team.losses }}</span>
              <span class="go" aria-hidden="true">›</span>
            </AppLink>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style scoped>
.at-tournaments:has(.rows) {
  padding-bottom: 0;
}
.body {
  container-type: inline-size;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 20px;
  padding-bottom: 14px;
}
.top p {
  margin: 0;
}
.top .sentence {
  font-size: 1.1em;
  font-weight: bold;
}
.top .source {
  margin-top: 4px;
  font-size: 0.85em;
  color: var(--muted);
}
.top .numbers {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 28px;
  margin-top: 10px;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.numbers b {
  font-size: 1.09em;
  color: var(--text);
}
.numbers .good {
  color: var(--good);
}
.numbers .bad {
  color: var(--bad);
}
.to-teams {
  font-weight: bold;
  white-space: nowrap;
}
.body > .part-strip {
  --strip-gap: 0px;
}
.arrow {
  color: var(--muted);
}
.change {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 6px var(--panel-pad);
  border-bottom: 1px solid var(--line);
}
.change-label,
.change-numbers {
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.change-mons {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.change-mons .arrow {
  margin: 0 4px 0 6px;
}
/* Rows across the panel, a hairline between. */
.rows {
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 0;
  list-style: none;
}
.rows > li + li {
  border-top: 1px solid var(--line);
}
.row {
  display: grid;
  grid-template-columns: auto 206px minmax(0, 1fr) auto auto;
  gap: 0 16px;
  align-items: center;
  min-height: 46px;
  padding: 4px var(--panel-pad);
  color: inherit;
  text-decoration: none;
}
/* The last one's fill cut with the panel's corner. */
.rows > li:last-child .row {
  clip-path: var(--slant-foot);
}
.part .row {
  grid-template-columns: auto minmax(0, 1fr) auto auto;
}
.row:hover {
  background: var(--hover);
}
.row:hover .player {
  text-decoration: underline;
}
/* The whole row leads to a page, as a link's own does. */
.go {
  font-size: 1.2em;
  font-weight: bold;
  color: var(--link);
}
.row:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.mons,
.instead {
  display: inline-flex;
  align-items: center;
}
/* What the team hasn't. */
.mons .out {
  opacity: 0.5;
  filter: grayscale(1);
}
.plus {
  padding: 0 8px;
  font-weight: bold;
  color: var(--muted);
}
.instead {
  gap: 4px;
  line-height: 1.2;
}
.read-out {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.player {
  font-weight: bold;
  color: var(--link);
}
.field,
.event {
  font-size: 0.92em;
  color: var(--muted);
}
.event {
  display: block;
}
.record-in {
  display: none;
  white-space: nowrap;
}
.record {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* Narrow: the Pokémon on a line, the player and the event under them, the record after the event's name. */
@container (max-width: 680px) {
  .row,
  .part .row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 2px 4px;
    padding-block: 7px;
  }
  .part .mons,
  .who {
    grid-column: 1 / 3;
  }
  .go {
    grid-row: 1 / 3;
    grid-column: 3;
  }
  .row .sheet-icon {
    zoom: 0.89;
  }
  .plus {
    padding: 0 4px;
  }
  .instead {
    gap: 2px;
    font-size: 0.86em;
  }
  .record {
    display: none;
  }
  .record-in {
    display: inline;
  }
  .change-mons {
    order: 1;
    flex-basis: 100%;
  }
}
/* The smallest phones: smaller icons, for the name after them to fit. */
@container (max-width: 325px) {
  .row .sheet-icon {
    zoom: 0.76;
  }
}
</style>
