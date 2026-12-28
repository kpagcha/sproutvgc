<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown } from '@lucide/vue'
import type { Multiplier, TypeId } from '@/data/types'
import { t, type MessageKey } from '@/i18n'
import { formatMult, groupByRoot, multClass, offensiveProfile, typesLabel } from '@/lib/typecalc'
import { attackInfo, hasInfo } from '@/lib/interactions'
import MultRows from '@/components/MultRows.vue'
import TypeIcon from '@/components/TypeIcon'
import SideInteractions from '@/components/SideInteractions.vue'

// A moveset's coverage, drawn in a panel of the page's, each part under a heading strip.
const props = defineProps<{ types: readonly TypeId[] }>()

const coverage = computed(() => offensiveProfile(props.types))
const info = computed(() => attackInfo(props.types))
// Against each single type.
const ROWS: { m: Multiplier; label: MessageKey }[] = [
  { m: 2, label: 'matchups.superEffective' },
  { m: 1, label: 'matchups.neutral' },
  { m: 0.5, label: 'matchups.resisted' },
  { m: 0, label: 'matchups.immune' },
]
const rows = computed(() =>
  ROWS.map((r) => ({
    ...r,
    types: coverage.value.filter((e) => e.def.length === 1 && e.best === r.m).map((e) => e.def[0]!),
  })).filter((r) => r.types.length),
)
const COUNT_ORDER: Multiplier[] = [4, 2, 1, 0.5, 0.25, 0]
const counts = computed(() => {
  const c: Record<number, number> = { 0: 0, 0.25: 0, 0.5: 0, 1: 0, 2: 0, 4: 0 }
  for (const e of coverage.value) c[e.best]!++
  return c
})
const shownCounts = computed(() => COUNT_ORDER.filter((m) => counts.value[m]))

// What walls it, single and dual types. Every dual type with an immune single type is immune too, so those are said in a
// line rather than listed; the pairs that wall it only together come last, resisting or immune.
const walls = computed(() => coverage.value.filter((e) => e.best < 1))
const immune = computed(() => groupByRoot(walls.value.filter((e) => e.best === 0)))
const resisted = computed(() => groupByRoot(walls.value.filter((e) => e.best > 0)))
const pairs = computed(() => [...resisted.value.pairOnly, ...immune.value.pairOnly])
// Split by multiplier.
const WALL_TIERS: Multiplier[] = [0.5, 0.25, 0]
function tiers<T>(items: readonly T[], mult: (x: T) => Multiplier) {
  return WALL_TIERS.map((m) => ({ m, items: items.filter((x) => mult(x) === m) })).filter((tier) => tier.items.length)
}
</script>

<template>
  <div class="offense">
    <section>
      <h3 class="part-strip">{{ t('matchups.againstEach') }}</h3>
      <MultRows :rows flat stack />
    </section>

    <!-- How the whole moveset fares across every defending type, as one bar, how many of each under it. -->
    <section>
      <h3 class="part-strip">{{ t('matchups.coverageTitle') }}</h3>
      <p class="muted across">{{ t('matchups.acrossAll', { n: coverage.length }) }}</p>
      <div class="count-bar" aria-hidden="true">
        <div v-for="m in shownCounts" :key="m" :class="multClass(m)" :style="{ flexGrow: counts[m] }" />
      </div>
      <ul class="counts">
        <li v-for="m in shownCounts" :key="m">
          <span class="swatch" :class="multClass(m)" aria-hidden="true" />
          <span class="muted">{{ formatMult(m) }}</span> <b>{{ counts[m] }}</b>
        </li>
      </ul>
    </section>

    <details v-if="walls.length" class="folding walls">
      <summary class="part-strip">
        <h3>{{ t('matchups.wallsTitle', { n: walls.length }) }}</h3>
        <ChevronDown :size="16" class="fold-chev" aria-hidden="true" />
      </summary>
      <div v-for="g in immune.groups" :key="g.root.def[0]" class="row">
        <TypeIcon :type="g.root.def[0]!" />
        <span class="muted tier-mult">{{ formatMult(0) }}</span>
        <span class="muted">{{ t('matchups.immuneWithAny') }}</span>
      </div>
      <div v-for="g in resisted.groups" :key="g.root.def[0]" class="row">
        <span v-tip:chips="`${typesLabel(g.root.def)}: ${formatMult(g.root.best)}`">
          <TypeIcon :type="g.root.def[0]!" />
        </span>
        <div v-if="g.combos.length" class="tiers">
          <div v-for="tier in tiers(g.combos, (c) => c.entry.best)" :key="tier.m" class="tier">
            <span class="muted tier-mult">{{ formatMult(tier.m) }}</span>
            <span class="combos">
              <span
                v-for="c in tier.items"
                :key="c.partner"
                v-tip:chips="`${typesLabel(c.entry.def)}: ${formatMult(c.entry.best)}`"
              >
                <TypeIcon :type="c.partner" />
              </span>
            </span>
          </div>
        </div>
      </div>
      <div v-if="pairs.length" class="row only">
        <span class="muted">{{ t('matchups.combosOnly') }}</span>
        <div class="tiers">
          <div v-for="tier in tiers(pairs, (e) => e.best)" :key="tier.m" class="tier">
            <span class="muted tier-mult">{{ formatMult(tier.m) }}</span>
            <span class="combos pairs">
              <span
                v-for="e in tier.items"
                :key="e.def.join()"
                class="pair"
                v-tip:chips="`${typesLabel(e.def)}: ${formatMult(e.best)}`"
              >
                <TypeIcon v-for="t in e.def" :key="t" :type="t" />
              </span>
            </span>
          </div>
        </div>
      </div>
      <p v-if="resisted.groups.length > 1" class="muted note">{{ t('matchups.partnersNote') }}</p>
    </details>

    <section v-if="hasInfo(info)">
      <SideInteractions :info="info" :strip="t('matchups.effects')" />
    </section>
  </div>
</template>

<style scoped>
.offense {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.across {
  margin: 0 0 8px;
}
.count-bar {
  display: flex;
  height: 10px;
}
.count-bar > div {
  flex: 0 1 0;
  min-width: 2px;
}
:is(.count-bar, .counts) .m-1 {
  background: var(--groove);
}
.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  font-variant-numeric: tabular-nums;
}
.counts li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  width: 10px;
  height: 10px;
}

.combos {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.combos.pairs {
  gap: 6px 12px;
}
.pair {
  display: inline-flex;
  gap: 2px;
}
/* A type and what it resists with: a hairline between them. */
.row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 8px 0;
}
summary + .row {
  padding-top: 0;
}
.row + .row {
  border-top: 1px solid var(--line);
}
.row.only {
  flex-direction: column;
  gap: 6px;
}
.tiers {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.tier {
  display: flex;
  gap: 8px;
}
.tier-mult {
  flex: none;
  min-width: 1.8em;
}
.note {
  margin: 0;
  padding-top: 8px;
  font-size: 0.85em;
  border-top: 1px solid var(--line);
}

/* Folded, its strip and the next one's are joined, a hairline between. */
.walls:not([open]) + section {
  margin-top: -17px;
}
</style>
