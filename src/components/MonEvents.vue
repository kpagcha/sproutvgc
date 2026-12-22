<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { createReusableTemplate } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { changeText, eventDate, shiftOf, type EventRow } from '@/lib/monEvents'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import MoreToggle from '@/components/MoreToggle.vue'

// A Pokémon's usage at some events, a row each (`EventRow`): the event, leading to its standings filtered to it, its
// usage there and its change against the events before, and the top cut's teams with it. On its meta page (the latest)
// and its page at the tournaments. The first `top` until unfolded (`MoreToggle`). The online events, many and small,
// folded under one row after the official ones, "Other events"; a row each when they're all there is.
const props = defineProps<{
  id: PokemonId
  rows: readonly EventRow[]
  top: number
  /** The key its lists are remembered unfolded under, for the visit (`useUnfolded`). */
  remember: string
  /** Its rows' regulation named, when the page doesn't say it. */
  regulations?: boolean
}>()

const official = computed(() => props.rows.filter((x) => x.event.category !== 'online'))
const online = computed(() => props.rows.filter((x) => x.event.category === 'online'))
/** Whether the online ones are folded under a row of their own. */
const folded = computed(() => !!official.value.length && !!online.value.length)
const items = computed(() => (official.value.length ? official.value : online.value))
const count = computed(() => items.value.length + (folded.value ? 1 : 0))
const all = useUnfolded(() => `${props.remember}:events`)
const otherOpen = useUnfolded(() => `${props.remember}:other`)
const shown = computed(() => (all.value ? items.value : items.value.slice(0, props.top)))
const otherShown = computed(() => folded.value && (all.value || count.value <= props.top))

/** One scale for every event's bar. */
const scale = computed(() => Math.max(...props.rows.flatMap((x) => [x.usage, x.before?.share ?? 0]), 0.0001))
const teamsText = (n: number) => (n === 1 ? t('usageMon.evTeam') : t('usageMon.evTeams', { n }))
const [DefineRow, ReuseRow] = createReusableTemplate<{ x: EventRow; sub: boolean }>()
</script>

<template>
  <div>
    <!-- An event's row: its name, date, place and its teams with it; its usage; its top cut's teams with it. -->
    <DefineRow v-slot="{ x, sub }">
      <div class="ev-row" :class="{ missed: !x.cut, 'ev-sub': sub }" role="row">
        <span role="cell" class="ev-what">
          <AppLink
            :to="{ name: 'tournament', params: { id: x.event.id }, query: { f: `pokemon:${id}` } }"
            class="ev-name"
            >{{ x.event.name }}</AppLink
          >
          <span class="muted small"
            ><time :datetime="x.event.date">{{ eventDate(x.event.date) }}</time> ·
            <template v-if="x.event.category === 'official'"><CountryFlag :code="x.event.country" /> · </template
            ><template v-if="regulations">{{ t('meta.regulation', { reg: x.event.regulation }) }} · </template
            >{{ teamsText(x.teams) }}</span
          >
        </span>
        <!-- Its usage there, the row's lead number, its change in points beside it, and under them a thin bar on one
             scale for every event, what it gained or lost since the events before in the good or bad color. -->
        <span
          v-tip="
            x.before
              ? t('usageMon.evUsageAt', {
                  usage: percent(x.usage),
                  prev: percent(x.before.share),
                  before: x.before.label,
                })
              : undefined
          "
          role="cell"
          class="ev-usage"
          :class="shiftOf(x.usage, x.before?.share)"
          :style="{
            '--lo': Math.min(x.before?.share ?? x.usage, x.usage) / scale,
            '--hi': Math.max(x.before?.share ?? x.usage, x.usage) / scale,
          }"
        >
          <span class="ev-pct num">{{ percent(x.usage) }}</span>
          <span v-if="x.before" class="ev-delta num">{{ changeText(x.usage, x.before.share) }}</span>
          <span class="ev-bar"><span class="ev-kept"></span><span class="ev-moved"></span></span>
        </span>
        <!-- The top cut's teams with it, in the text's color when it made it; a faded dash when it didn't. -->
        <span role="cell" class="num ev-cut"
          ><span class="ev-label muted">{{ t('tournaments.day.cut') }} </span
          ><span
            v-if="x.cut"
            v-tip="t('usageMon.evCutBadgeTip', { cut: x.cut, of: x.cutOf, share: percent(x.cut / x.cutOf) })"
            class="cut-made"
            >{{ x.cut }}/{{ x.cutOf }}</span
          ><span v-else v-tip="t('usageMon.evCutNone', { of: x.cutOf })" class="muted">—</span></span
        >
      </div>
    </DefineRow>
    <div class="events-table" role="table" :aria-label="t('tournamentMon.events')">
      <div class="ev-row ev-head muted small" role="row">
        <!-- Each heading's tooltip on its text, not across its column. -->
        <span role="columnheader">{{ t('usageMon.evEvent') }}</span>
        <span role="columnheader"
          ><span v-tip="t('usageMon.evUsageTip')" class="tipped">{{ t('tournaments.col.usage') }}</span></span
        >
        <span role="columnheader" class="r"
          ><span v-tip="t('usageMon.evCutTip')" class="tipped">{{ t('tournaments.day.cut') }}</span></span
        >
      </div>
      <ReuseRow v-for="x in shown" :key="x.event.id" :x :sub="false" />
      <template v-if="otherShown">
        <div class="ev-other" role="row">
          <span role="cell">
            <button type="button" class="ev-other-toggle" :aria-expanded="otherOpen" @click="otherOpen = !otherOpen">
              <component :is="otherOpen ? ChevronDown : ChevronRight" :size="14" aria-hidden="true" />{{
                t('usageMon.evOther')
              }}
            </button>
          </span>
        </div>
        <template v-if="otherOpen"><ReuseRow v-for="x in online" :key="x.event.id" :x :sub="true" /></template>
      </template>
    </div>
    <MoreToggle v-if="count > top" v-model:all="all" :n="count" :top />
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* A row per event, its name and date, the top cut's teams with it, its share of the teams
   against the events before's, a bar on one scale for every event, and the change in points. An event it missed the top
   cut at is faded but its name. On phones, its name beside its usage, its top cut under them. */
.events-table {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(7rem, 10rem) 4.5em;
  gap: 6px 14px;
  align-items: center;
}
.ev-row {
  display: contents;
}
.ev-head .r {
  text-align: right;
}
.ev-what {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  column-gap: 10px;
  min-width: 0;
}
.ev-what > * {
  grid-column: 1;
}
/* A dotted leader from its name and date to its usage, so the eye keeps to the row across. */
.ev-what::after {
  content: '';
  grid-row: 1 / 3;
  grid-column: 2;
  align-self: center;
  min-width: 12px;
  border-bottom: 1px dotted color-mix(in srgb, var(--muted) 30%, transparent);
}
.ev-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev-label {
  display: none;
}
/* Its usage: the number in the text's size, its change small beside it, a thin bar under them. */
.ev-usage {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  column-gap: 8px;
  row-gap: 4px;
}
.ev-pct {
  color: var(--text);
}
.ev-delta {
  font-size: 0.8em;
  color: var(--muted);
}
.rise .ev-delta {
  color: var(--good);
}
.fall .ev-delta {
  color: var(--bad);
}
.ev-bar {
  position: relative;
  grid-column: 1 / -1;
  height: 3px;
  background: color-mix(in srgb, var(--border) 50%, transparent);
}
.ev-kept,
.ev-moved {
  position: absolute;
  top: 0;
  bottom: 0;
}
.ev-kept {
  left: 0;
  width: calc(var(--lo) * 100%);
  background: color-mix(in srgb, var(--text) 45%, transparent);
}
.ev-moved {
  left: calc(var(--lo) * 100%);
  width: calc((var(--hi) - var(--lo)) * 100%);
}
.rise .ev-moved {
  background: var(--good);
}
.fall .ev-moved {
  background: color-mix(in srgb, var(--bad) 45%, transparent);
}
.ev-cut {
  text-align: right;
}
/* The online events' row: its name alone, a button unfolding them under it, indented. */
.ev-other {
  display: contents;
}
.ev-other > span {
  grid-column: 1 / -1;
}
.ev-other-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  margin-left: -2px;
  font: inherit;
  color: var(--link);
  text-align: left;
  cursor: pointer;
  background: none;
  border: 0;
}
.ev-other-toggle:hover {
  text-decoration: underline;
}
@media (max-width: 560px) {
  .ev-other > span {
    display: block;
    padding: 10px 0;
  }
}
.ev-sub > .ev-what {
  padding-left: 18px;
  font-size: 0.92em;
}
/* Made the top cut: in the text's color, against the faded dash of those that didn't. */
.cut-made {
  color: var(--text);
}
/* Missed the top cut: all but its name and usage faded. */
.missed > .ev-what > .muted,
.missed .ev-bar {
  opacity: 0.5;
}
@media (max-width: 560px) {
  .events-table {
    display: block;
  }
  .ev-row.ev-head {
    display: none;
  }
  /* A row per event, ruled off from the next: its name (wrapping rather than clipped) and date with its usage beside
     them, then its top cut, labeled, under them. */
  .ev-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 7rem;
    grid-template-areas: 'what usage' 'cut .';
    gap: 4px 16px;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  .ev-row:last-child {
    border-bottom: 0;
  }
  .ev-what {
    grid-area: what;
    display: flex;
    flex-direction: column;
  }
  .ev-what::after {
    display: none;
  }
  .ev-name {
    white-space: normal;
  }
  .ev-usage {
    grid-area: usage;
  }
  .ev-cut {
    grid-area: cut;
    text-align: left;
    font-size: 0.9em;
  }
  .ev-cut .ev-label {
    display: inline;
    margin-right: 6px;
  }
  /* An online event under its row: the whole row indented, its top cut's line too. */
  .ev-row.ev-sub {
    padding-left: 18px;
  }
  .ev-sub > .ev-what {
    padding-left: 0;
  }
}
</style>
