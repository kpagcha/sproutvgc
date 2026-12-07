<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { GENERATED_SNAPSHOTS, has, percent } from '@/data/meta'
import { locale, t } from '@/i18n'
import { loadDexNames, refName } from '@/i18n/refName'
import { useMeta } from '@/composables/useMeta'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'

// The meta at a glance, on the home page under the areas, the page's width: the most used Pokémon as the rankings show
// them (a `.dex-table` of their rank, name and usage with its bar, with no header), and beside them (under them on
// narrower screens) those whose usage rose or fell the most since the dataset before (none for a series' first), each leading to its meta page with a bar of its change (one scale for both lists), and the way to the whole
// rankings. Folded, the first `TOP` and `MOVERS`; unfolded (one toggle for the three, remembered for the visit), every
// Pokémon on `USED` of teams or more and every mover by `MOVED` or more, the folded ones kept whatever. The data shown is every page's (`useMeta`), not named here. The home page doesn't wait for the dex's
// names, so the panel holds its place until they're in, with the data.
const { snapshot, data } = useMeta()
const named = shallowRef(false)
onMounted(() => void loadDexNames().then(() => (named.value = true)))

const TOP = 10
const MOVERS = 5
/** Changes in usage under this read as noise (as on the rankings), so they don't make a mover. */
const STEADY = 0.005
/** Unfolded, the most used down to this usage, and the movers down to this change. */
const USED = 0.01
const MOVED = 0.01
const all = useUnfolded('home:meta')
/** A list as shown: its first `n`, or unfolded, those passing `keep` too. */
const fold = <T,>(list: T[], n: number, keep: (r: T) => boolean) =>
  all.value ? list.filter((r, i) => i < n || keep(r)) : list.slice(0, n)

const previous = computed(() => GENERATED_SNAPSHOTS.find((s) => s.id === snapshot.value?.previous))
const rows = computed(() =>
  Object.entries(data.value ?? {}).map(([key, m]) => {
    const id = key as PokemonId
    return {
      id,
      ...splitForme(id, refName(pokemon(id))),
      rank: m!.rank,
      usage: m!.usage,
      climb: m!.prev ? m!.prev.rank - m!.rank : undefined,
      fresh: !!previous.value && !m!.prev,
      change: m!.usage !== undefined && m!.prev?.usage !== undefined ? m!.usage - m!.prev.usage : undefined,
    }
  }),
)
type Row = (typeof rows.value)[number]
const byRank = computed(() => [...rows.value].sort((a, b) => a.rank - b.rank))
const top = computed(() => fold(byRank.value, TOP, (r) => (r.usage ?? 0) >= USED))
/** The bars' full length: the most used's usage, as on the rankings. */
const most = computed(() => Math.max(0, ...top.value.map((r) => r.usage ?? 0)))
const withUsage = computed(() => !!snapshot.value && has(snapshot.value, 'usage'))
const changed = computed(() => rows.value.filter((r): r is Row & { change: number } => r.change !== undefined))
const risers = computed(() => changed.value.filter((r) => r.change >= STEADY).sort((a, b) => b.change - a.change))
const fallers = computed(() => changed.value.filter((r) => r.change <= -STEADY).sort((a, b) => a.change - b.change))
const rising = computed(() => fold(risers.value, MOVERS, (r) => r.change >= MOVED))
const falling = computed(() => fold(fallers.value, MOVERS, (r) => r.change <= -MOVED))
/** Whether unfolding shows more than folded does. */
const more = computed(
  () =>
    byRank.value.filter((r, i) => i >= TOP && (r.usage ?? 0) >= USED).length > 0 ||
    (movers.value &&
      (risers.value.filter((r, i) => i >= MOVERS && r.change >= MOVED).length > 0 ||
        fallers.value.filter((r, i) => i >= MOVERS && r.change <= -MOVED).length > 0)),
)
/** The movers' bars' full length: the biggest change either way, one scale for both lists. */
const moved = computed(() => Math.max(0, ...[...rising.value, ...falling.value].map((r) => Math.abs(r.change))))
const movers = computed(() => withUsage.value && (rising.value.length > 0 || falling.value.length > 0))

/** A change in usage, in percentage points: "+3.2", "−1.8". */
const points = (x: number) =>
  (x * 100).toLocaleString(locale.value, {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

const ready = computed(() => named.value && !!data.value)
</script>

<template>
  <section v-if="snapshot" class="panel banded highlights">
    <div class="band">
      <h2 class="title">{{ t('home.metaTitle') }}</h2>
      <AppLink :to="{ name: 'rankings' }" class="all">{{ t('home.metaAll') }} ›</AppLink>
    </div>
    <!-- The most used, and beside them on wide screens (under them on narrower ones) the movers. -->
    <div v-if="ready" class="body">
      <!-- Each column under a heading, so their tops line up. -->
      <div>
        <h3 v-if="movers">{{ t('home.metaTop') }}</h3>
        <div class="dex-table" role="table" :aria-label="t('home.metaTop')">
          <div v-for="r in top" :key="r.id" class="row" role="row">
            <div role="cell" class="r num muted rank">
              #{{ r.rank
              }}<span
                v-if="previous"
                class="climb"
                :class="r.climb ? (r.climb > 0 ? 'up' : 'down') : r.fresh && 'fresh'"
                ><template v-if="r.climb"
                  ><span aria-hidden="true">{{ r.climb > 0 ? '▲' : '▼' }}</span
                  ><span class="visually-hidden">{{ t(r.climb > 0 ? 'usage.up' : 'usage.down') }}</span
                  >{{ Math.abs(r.climb) }}</template
                ><template v-else-if="r.fresh"
                  ><span aria-hidden="true">✦</span><span class="visually-hidden">{{ t('usage.new') }}</span></template
                ></span
              >
            </div>
            <div role="cell" class="grow">
              <AppLink :to="{ name: 'metaPokemon', params: { id: r.id } }" class="mon">
                <PokemonIcon :id="r.id" />
                <span class="mon-label">
                  <span class="name">{{ r.species }}</span>
                  <span v-if="r.forme" class="forme">{{ r.forme }}</span>
                </span>
              </AppLink>
            </div>
            <div
              v-if="withUsage"
              role="cell"
              class="r num meter usage"
              :style="{ '--share': (r.usage ?? 0) / (most || 1) }"
            >
              {{ r.usage === undefined ? '—' : percent(r.usage) }}
            </div>
          </div>
        </div>
      </div>
      <!-- Those whose usage changed the most since the dataset before, in points: a table each, side by side. -->
      <div v-if="movers" class="movers">
        <div
          v-for="group in [
            { key: 'rising', list: rising, title: t('home.metaRising') },
            { key: 'falling', list: falling, title: t('home.metaFalling') },
          ]"
          :key="group.key"
        >
          <h3 v-tip="t('home.metaMoversTip')" class="tipped">{{ group.title }}</h3>
          <div class="dex-table moved" role="table" :aria-label="group.title">
            <div v-for="r in group.list" :key="r.id" class="row" role="row">
              <div role="cell" class="grow">
                <AppLink :to="{ name: 'metaPokemon', params: { id: r.id } }" class="mon">
                  <PokemonIcon :id="r.id" />
                  <span class="mon-label">
                    <span class="name">{{ r.species }}</span>
                    <span v-if="r.forme" class="forme">{{ r.forme }}</span>
                  </span>
                </AppLink>
              </div>
              <div
                role="cell"
                class="r num meter change"
                :class="r.change > 0 ? 'up' : 'down'"
                :style="{ '--share': Math.abs(r.change) / (moved || 1) }"
              >
                {{ points(r.change) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <MoreToggle v-if="ready && more" v-model:all="all" :top="TOP" />
    <div v-else-if="!ready" class="waiting" aria-hidden="true"></div>
  </section>
</template>

<style scoped>
.band {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.title {
  margin: 0;
}
.all {
  color: inherit;
  font-weight: bold;
  white-space: nowrap;
}
/* As the rankings' table: rank, Pokémon, usage (its number, with its bar under it). A handful of rows, so laid out at
   once rather than skipped until seen, and no header, so the first row has no line over it. */
.dex-table {
  /* The rank's column as wide in every row (each row its own grid), so a two-digit rank or a longer mark doesn't push
     its Pokémon over: room for "#10 ▲18". */
  --cols: 5em minmax(0, 1fr) 4.5em;
}
.dex-table.moved {
  --cols: minmax(0, 1fr) 4.5em;
}
.dex-table .row {
  content-visibility: visible;
}
.dex-table .row:first-child {
  border-top: none;
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  /* The icon is taller than the row: let it into the cell's padding, but no further. */
  margin: -3px 0;
}
.mon-label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.forme {
  padding: 0 5px;
  font-size: 0.85em;
  color: var(--muted);
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 3px;
}
.usage {
  font-weight: bold;
}
/* Usage's bar, as the rankings': a faint track along the cell's foot, filled to its share of the most used's. */
.meter {
  --inset: 6px;
  position: relative;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: var(--inset);
}
.meter::before {
  right: var(--inset);
  bottom: 4px;
  height: 1px;
  background: var(--border);
}
.meter::after {
  bottom: 3px;
  width: calc((100% - 2 * var(--inset)) * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
/* The rank's mark: places gained or lost since the previous dataset, or new to it, small after the rank. */
.climb {
  display: inline-block;
  width: 2.4em;
  margin-left: 3px;
  font-size: 0.75em;
  text-align: left;
  white-space: nowrap;
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
.fresh {
  color: var(--accent);
  font-weight: bold;
}
/* A mover's bar in its change's color. */
.change.meter::after {
  background: currentColor;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* The movers under the most used, rising and falling side by side (one under the other on phones); on wide screens,
   beside the most used, rising over falling, about as tall as their ten. */
.movers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 24px;
  margin-top: 16px;
}
@media (min-width: 861px) {
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    align-items: start;
    gap: 32px;
  }
  .movers {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 0;
  }
}
h3 {
  width: fit-content;
  margin: 0 0 4px;
  font-size: 1em;
}
/* Its place held while the data and names come in: about the height of the list. */
.waiting {
  height: 320px;
}
@media (max-width: 560px) {
  .movers {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
