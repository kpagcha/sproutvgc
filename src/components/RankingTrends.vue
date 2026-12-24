<script setup lang="ts" generic="R extends TrendRow">
import { computed } from 'vue'
import { percent } from '@/data/meta'
import { locale, t } from '@/i18n'
import { points, STEADY } from '@/lib/entryUsage'
import type { NamedLocation } from '@/lib/links'
import AppLink from '@/components/AppLink'
import MoreToggle from '@/components/MoreToggle.vue'
import { useBatches } from '@/composables/useUnfolded'

// The rankings' trends, a panel of their own after the list (the list's rank keeps only a mark of them: up, down or
// new): of the entries the list shows (its search and filters), those whose usage rose and fell the most since the
// dataset before, in percentage points, and those new to it, by usage, a column each, every entry leading where its row
// does. Each riser and faller is a dumbbell: a hollow dot at its usage before, a filled one at its usage now, joined, on
// one scale from 0 for both columns, unfolded or not, the two sides named leading the content (`sides`). A snapshot with
// no usage measures the change in places (`climb`), with no chart (`since` named instead). Other trends take its shape
// with a title of their own (`title`), their own sides, and what they count in place of usage (`lead`): the tournaments'. What's
// under the key (the `note` slot) leads to more recent ones. A page with trends from several sources has a tab each in place of its band (the `band`
// slot, `BandTabs`), and says so in place of the columns (`message`) when the one picked has none to tell yet.
export interface TrendRow {
  id: string
  to: NamedLocation
  usage?: number
  /** Places gained (up) or lost since the dataset before. */
  climb?: number
  /** Usage gained or lost since the dataset before. */
  change?: number
  fresh: boolean
}
const props = defineProps<{
  rows: readonly R[]
  since?: string
  /** The two datasets set against each other, named in the chart's key and the dumbbells' tooltips (`trendSides`). */
  sides?: { now: string; before: string }
  title?: string
  /** What's counted, leading the content. */
  lead?: string
  /** Said when nothing moved. */
  steady?: string
  /** In place of the columns, when there's nothing to set against yet (empty while it loads). */
  message?: string
  /** What its unfolding is remembered under, for the visit (`useBatches`). */
  remember: string
}>()
defineSlots<{ entry(p: { row: R }): unknown; band?(): unknown; note?(): unknown }>()

/** How many each column shows, and how many more at a time unfolded (`MoreToggle`, one for them all), remembered for
 * the visit. */
const MOVERS = 5
const BATCH = 20
/** New from this usage up: fewer come and go from one dataset to the next. */
const NEW_MIN = 0.005
const { all, shown, more } = useBatches(() => props.remember, MOVERS, BATCH)

/** Usage's change where the snapshot has it, else the places'. */
const byUsage = computed(() => props.rows.some((r) => r.change !== undefined))
const delta = (r: R) => (byUsage.value ? r.change : r.climb)
const moved = computed(() =>
  props.rows.flatMap((r) => {
    const d = delta(r)
    return d === undefined ? [] : [{ row: r, d }]
  }),
)
const floor = computed(() => (byUsage.value ? STEADY : 1))
const rising = computed(() => moved.value.filter((x) => x.d >= floor.value).sort((a, b) => b.d - a.d))
const falling = computed(() => moved.value.filter((x) => x.d <= -floor.value).sort((a, b) => a.d - b.d))
const fresh = computed(() =>
  props.rows
    .filter((r) => r.fresh && (r.usage === undefined || r.usage >= NEW_MIN))
    .sort((a, b) => (b.usage ?? 0) - (a.usage ?? 0)),
)

// The dumbbells: each one's usage before and now, on a scale from 0 to a round share past the highest of them all.
interface Span {
  was: number
  now: number
}
const spanOf = (x: { row: R; d: number }): Span | undefined =>
  byUsage.value && x.row.usage !== undefined ? { was: Math.max(0, x.row.usage - x.d), now: x.row.usage } : undefined
const scale = computed(() => {
  const spans = [...rising.value, ...falling.value].flatMap((x) => spanOf(x) ?? [])
  if (!spans.length) return null
  const high = Math.max(...spans.flatMap((s) => [s.was, s.now]))
  const step = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5].find((s) => high / s <= 7) ?? 1
  const steps = Math.ceil(high / step - 1e-9)
  return { top: step * steps, steps }
})
const at = (share: number) => `${(share / scale.value!.top) * 100}%`
const spanStyle = (s: Span) => ({ left: at(Math.min(s.was, s.now)), width: at(Math.abs(s.now - s.was)) })
const spanTip = (s: Span) =>
  t('trends.spanTip', {
    was: percent(s.was),
    now: percent(s.now),
    before: props.sides?.before ?? '',
    after: props.sides?.now ?? '',
  })
/** The scale's end, with no decimals it doesn't need. */
const percent0 = (x: number) => x.toLocaleString(locale.value, { style: 'percent', maximumFractionDigits: 1 })
const label = (d: number) => (byUsage.value ? points(d) : `${d > 0 ? '▲' : '▼'}${Math.abs(d)}`)
const item = (x: { row: R; d: number }) => ({ row: x.row, value: label(x.d), span: spanOf(x) })
// New left out when there are none (rising and falling say so), the columns keeping their width.
const groups = computed(() =>
  [
    { key: 'rising', title: t('trends.rising'), list: rising.value.map(item) },
    { key: 'falling', title: t('trends.falling'), list: falling.value.map(item) },
    {
      key: 'fresh',
      title: t('trends.new'),
      list: fresh.value.map((row) => ({
        row,
        value: row.usage === undefined ? '' : percent(row.usage),
        span: undefined as Span | undefined,
      })),
    },
  ].filter((g) => g.key !== 'fresh' || g.list.length),
)
const any = computed(() => groups.value.some((g) => g.list.length))
/** The longest column, for the toggle to unfold to. */
const longest = computed(() => Math.max(0, ...groups.value.map((g) => g.list.length)))
</script>

<template>
  <section class="panel banded trends">
    <slot name="band"
      ><h2 class="band">{{ title ?? t('trends.title') }}</h2></slot
    >
    <p v-if="message !== undefined" class="muted none">{{ message }}</p>
    <template v-else>
      <template v-if="scale && sides">
        <p class="muted lead">{{ lead ?? t('trends.lead') }}</p>
        <p class="about key">
          <span><i class="dot was" />{{ t('trends.before', { name: sides.before }) }}</span>
          <span><i class="dot" />{{ t('trends.now', { name: sides.now }) }}</span>
        </p>
      </template>
      <p v-else class="muted about">{{ t('trends.since', { dates: since ?? '' }) }}</p>
      <slot name="note" />
      <div v-if="any" class="fit">
        <div class="groups" :class="{ charted: scale, three: groups.length > 2 }">
          <section v-for="g in groups" :key="g.key" :class="g.key">
            <div class="head">
              <h3>
                {{ g.title }}<span v-if="g.key === 'fresh'" class="muted note">{{ t('trends.newNote') }}</span>
              </h3>
              <span v-if="scale && g.key !== 'fresh' && g.list.length" class="axis num" aria-hidden="true"
                ><span>0</span><span>{{ percent0(scale.top) }}</span></span
              >
            </div>
            <ol v-if="g.list.length" class="list">
              <li v-for="x in g.list.slice(0, shown)" :key="x.row.id">
                <AppLink :to="x.row.to" class="entry"><slot name="entry" :row="x.row" /></AppLink>
                <span
                  v-if="x.span && scale"
                  v-tip:group="spanTip(x.span)"
                  class="track"
                  role="img"
                  :aria-label="spanTip(x.span)"
                  :style="{ '--steps': scale.steps }"
                  ><i class="bar" :style="spanStyle(x.span)" /><i class="dot was" :style="{ left: at(x.span.was) }" /><i
                    class="dot"
                    :style="{ left: at(x.span.now) }"
                /></span>
                <span class="num value">{{ x.value }}</span>
              </li>
            </ol>
            <p v-else class="muted none">{{ t('trends.none') }}</p>
          </section>
        </div>
      </div>
      <MoreToggle
        v-if="any"
        v-model:all="all"
        :n="longest"
        :top="MOVERS"
        :label="t('more.more')"
        :less="t('more.less')"
        :next="longest > shown"
        @more="more"
      />
      <p v-else class="muted none">{{ steady ?? t('trends.steady') }}</p>
    </template>
  </section>
</template>

<style scoped>
.band {
  font-size: 1rem;
}
/* What's counted, over the key. */
.lead {
  margin: 0 0 4px;
}
/* What they're against, leading the panel's content. */
.about {
  margin: 0 0 10px;
}
/* Its key: the dot of each side, named. */
.key {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 18px;
}
.key > span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.dot {
  flex: none;
  box-sizing: border-box;
  width: 8px;
  height: 8px;
  border: 2px solid var(--tone, var(--text));
  border-radius: 50%;
  background: var(--tone, var(--text));
}
.dot.was {
  background: var(--panel);
}
/* Rising, falling and new side by side, one under the other on phones. */
.fit {
  container-type: inline-size;
}
.groups {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 24px;
}
/* Charted, the two with a chart take the room, New under them where there isn't enough for the three. */
.groups.charted {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
@container (min-width: 1000px) {
  .groups.charted.three {
    grid-template-columns: minmax(0, 5fr) minmax(0, 5fr) minmax(0, 3fr);
  }
}
@container (max-width: 660px) {
  .groups,
  .groups.charted {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* New under the two, across them, two to a line. */
@container (min-width: 660.02px) and (max-width: 999.98px) {
  .charted .fresh {
    grid-column: 1 / -1;
  }
  .charted .fresh .list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 24px;
  }
  .charted .fresh li:nth-child(2) {
    border-top: none;
  }
}
.rising {
  --tone: var(--good);
}
.falling {
  --tone: var(--bad);
}
/* The name, its dumbbell and the change; the scale's ends over the dumbbells. Where a column is narrow, the dumbbell on a
   line of its own under the name. */
.charted :is(.rising, .falling) :is(.head, li) {
  display: grid;
  grid-template-columns: 13em minmax(0, 1fr) 3em;
  align-items: center;
  column-gap: 12px;
}
.charted :is(.rising, .falling) .value {
  text-align: right;
}
.axis {
  display: flex;
  justify-content: space-between;
  color: var(--muted);
  font-size: 0.8em;
}
.track {
  position: relative;
  align-self: stretch;
  /* The scale's steps, a hairline each. */
  background: linear-gradient(to right, var(--border) 1px, transparent 1px) 0 0 / calc((100% - 1px) / var(--steps)) 100%;
}
.track > i {
  position: absolute;
  top: 50%;
}
.track .bar {
  height: 4px;
  margin-top: -2px;
  background: var(--tone);
}
.track .dot {
  margin: -4px 0 0 -4px;
}
@container (max-width: 860px) {
  .charted :is(.rising, .falling) :is(.head, li) {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .charted :is(.rising, .falling) li {
    padding: 4px 0;
  }
  .track {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 16px;
  }
  .axis {
    grid-column: 1 / -1;
  }
  .axis,
  .track {
    margin: 0 6px;
  }
}
h3 {
  width: fit-content;
  margin: 0 0 4px;
  font-size: 1em;
}
.note {
  margin-left: 8px;
  font-size: 0.85em;
  font-weight: normal;
}
.list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 2em;
  border-top: 1px solid var(--border);
}
.list li:first-child {
  border-top: none;
}
.entry {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  /* An icon taller than the line reaches into its room, but no further. */
  margin: -3px 0;
}
.value {
  flex: none;
  font-size: 0.9em;
}
.rising .value {
  color: var(--good);
}
.falling .value {
  color: var(--bad);
}
.fresh .value {
  color: var(--muted);
}
.none {
  margin: 0;
  font-size: 0.9em;
}
</style>
