<script setup lang="ts">
import { computed, useId } from 'vue'
import { X } from '@lucide/vue'
import {
  atCutoff,
  datasetKey,
  isAggregate,
  metaDatasets,
  periodLabel,
  selectSnapshot,
  selectedSnapshot,
  snapshots,
  standInOf,
  type MetaDataset,
} from '@/data/meta'
import { t } from '@/i18n'
import { metaLoading } from '@/composables/useMeta'

// The meta's data, to pick (`MetaDialog`'s card): the regulation (the current one first), then its months, the latest
// first, each shown when there's a choice. Another regulation shows its latest month. Whose teams count most is the
// settings' (`metaCutoff`), and what the data is said there too, not here: a small link at its foot leads there. Tournaments aren't part of it (their own
// pages lead to them): while one is shown, its regulation's months are listed, none picked, and picking one leaves it.
const emit = defineEmits<{ close: [] }>()
const id = useId()

const datasets = computed(() => metaDatasets(snapshots.value.filter((s) => s.kind !== 'tournament')))
/** The dataset shown, none while it's a tournament's. */
const current = computed<MetaDataset | undefined>(() => {
  const s = selectedSnapshot.value
  if (s?.kind === 'tournament') return undefined
  return datasets.value.find((d) => s && d.key === datasetKey(s)) ?? datasets.value[0]
})
/** The regulations, then the families (every regulation of one added up: "All"), each picked
 * as one. */
const regulations = computed(() => [...new Set(datasets.value.map((d) => d.regulation))])
const isFamily = (r: string) => datasets.value.some((d) => d.regulation === r && d.snapshots[0]!.period === 'family')
/** Whether a regulation has no data of its own yet, the one before's standing in (`standIns`). */
const isStandIn = (r: string) => datasets.value.some((d) => d.regulation === r && d.snapshots[0]!.standIn)
/** The regulation shown: its dataset's, or the tournament's shown. */
const regulation = computed(() => current.value?.regulation ?? selectedSnapshot.value?.regulation)
/** A regulation's datasets: each month, the latest first, then all of them together, while there are several. */
const datasetsOf = (r: string | undefined) => {
  const all = datasets.value.filter((d) => d.regulation === r)
  const months = all.filter((d) => !isAggregate(d.snapshots[0]!))
  const whole = all.filter((d) => d.snapshots[0]!.period === 'regulation')
  return months.length > 1 ? [...months, ...whole] : months
}
/** Every regulation's months, each drawn, one over another, the shown one's alone seen: the card as tall whichever
 * regulation is picked, so picking another doesn't change its height. Those with a single month have nothing to pick. */
const monthLists = computed(() =>
  [...new Set([...regulations.value, regulation.value])]
    .map((r) => ({ r, list: datasetsOf(r) }))
    .filter((x) => x.list.length > 1),
)
/** Whether any regulation has no data of its own yet: its note then has its room whichever is picked. */
const anyStandIn = computed(() => regulations.value.some(isStandIn))
/** Its note: whose data stands in, and from when (one regulation at a time has none of its own). */
const standInNote = computed(() => {
  const s = datasets.value.find((d) => d.snapshots[0]!.standIn)?.snapshots[0]
  const base = standInOf(s)
  return s && base
    ? t('meta.standInNote', { reg: s.regulation, base: base.regulation, period: periodLabel(base) })
    : t('meta.noDataYet')
})

/** Another regulation, at its latest month (a family, all of it). */
function pickRegulation(r: string) {
  const list = datasets.value.filter((x) => x.regulation === r)
  const d = list.find((x) => !isAggregate(x.snapshots[0]!)) ?? list[0]
  if (d) show(d)
}
/** Shows a dataset, at the players the settings pick. */
function show(d: MetaDataset) {
  const s = atCutoff(d.snapshots)
  if (s) selectSnapshot(s.id)
}
</script>

<template>
  <div class="panel banded meta-card" :class="{ loading: metaLoading }" :aria-busy="metaLoading">
    <div class="band">
      <span>{{ t('meta.data') }}</span>
      <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="emit('close')">
        <X :size="16" aria-hidden="true" />
      </button>
    </div>
    <div class="body">
      <section v-if="regulations.length > 1" class="section">
        <h3 :id="`${id}-regulations`" class="heading">{{ t('meta.regulations') }}</h3>
        <div class="options" role="radiogroup" :aria-labelledby="`${id}-regulations`">
          <label
            v-for="r in regulations"
            :key="r"
            class="option"
            :class="{ on: r === regulation, family: isFamily(r) }"
          >
            <input type="radio" :name="`${id}-regulation`" :checked="r === regulation" @change="pickRegulation(r)" />
            <span class="name">{{ isFamily(r) ? t('meta.all') : r }}</span>
          </label>
        </div>
        <p
          v-if="anyStandIn"
          class="note stand-in"
          role="note"
          :class="{ unseen: !regulation || !isStandIn(regulation) }"
        >
          {{ standInNote }}
        </p>
      </section>
      <section v-if="monthLists.length" class="section">
        <div class="stack">
          <div v-for="m in monthLists" :key="m.r" class="months" :class="{ unseen: m.r !== regulation }">
            <h3 :id="`${id}-months-${m.r}`" class="heading">{{ t('meta.month') }}</h3>
            <div class="options" role="radiogroup" :aria-labelledby="`${id}-months-${m.r}`">
              <label
                v-for="d in m.list"
                :key="d.key"
                class="option"
                :class="{ on: d === current, whole: isAggregate(d.snapshots[0]!) }"
              >
                <input type="radio" :name="`${id}-month-${m.r}`" :checked="d === current" @change="show(d)" />
                <span class="name">{{
                  isAggregate(d.snapshots[0]!) ? t('meta.all') : periodLabel(d.snapshots[0]!)
                }}</span>
              </label>
            </div>
          </div>
        </div>
      </section>
      <!-- Last, small, the way to the settings of the data (its source, whose teams count most), closing it. -->
      <RouterLink :to="{ name: 'settings', hash: '#usage-data' }" class="to-settings" @click="emit('close')"
        >{{ t('meta.toSettings') }} ›</RouterLink
      >
    </div>
  </div>
</template>

<style scoped>
.meta-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin: 0;
}
/* Its band: what it is, its close at the end. */
:root:root .meta-card.banded > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 0;
  font-weight: bold;
}
/* Under the band, what scrolls when the card's too tall for the screen (its dialog fits it to the screen), the band
   staying put; it reaches the card's right edge, so its scrollbar runs along it. */
.body {
  min-height: 0;
  margin: 0 calc(-1 * var(--panel-pad)) 0 0;
  padding: 0 var(--panel-pad) 0 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.close {
  min-height: 0;
  padding: 2px 4px;
}
.section {
  padding: 10px 0;
}
.section + .section {
  border-top: 1px solid var(--border);
}
.section:last-of-type {
  padding-bottom: 0;
}
/* The way to the data's settings: small, under a rule, at the foot. */
.to-settings {
  display: block;
  margin-top: 10px;
  padding-top: 8px;
  font-size: 0.85em;
  border-top: 1px solid var(--border);
}
.heading {
  margin: 0 0 6px;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
/* Side by side, wrapping. */
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
/* Each a choice: its radio and its name, the one shown marked. */
.option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid transparent;
  cursor: pointer;
}
.option input {
  margin: 0;
}
.option:hover {
  background: var(--hover);
}
.option.on {
  background: var(--sel);
  border-color: var(--border-strong);
}
.option .name {
  font-weight: bold;
}
/* All of them added up, at the row's end past a rule; on phones, where the row would wrap and leave the rule at a
   line's start, on a line of its own under a short rule instead. */
.option.family,
.option.whole {
  position: relative;
  margin-left: 9px;
}
.option.family::before,
.option.whole::before {
  content: '';
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: -7px;
  border-left: 1px solid var(--border);
}
@media (max-width: 720px) {
  .option.family,
  .option.whole {
    order: 2;
    margin-left: 0;
  }
  .option.family::before,
  .option.whole::before {
    content: none;
  }
  /* The break before them, carrying the rule. */
  .options:has(.family, .whole)::after {
    content: '';
    order: 1;
    flex-basis: 100%;
    height: 1px;
    margin: 2px 0;
    background: linear-gradient(var(--border), var(--border)) left / 32px 1px no-repeat;
  }
}
/* Every regulation's months in one cell, the shown one's alone seen. */
.stack {
  display: grid;
}
.months {
  grid-area: 1 / 1;
}
.unseen {
  visibility: hidden;
}
.note {
  margin: 6px 0 0;
  font-size: 0.85em;
  color: var(--muted);
}
/* Whose data stands in: a slim line, a bar of the warning's color at its left. */
.note.stand-in {
  margin-top: 8px;
  padding: 4px 10px;
  color: inherit;
  border-left: 4px solid var(--warn);
  background: color-mix(in srgb, var(--warn) 7%, transparent);
}
/* The one picked, while its data loads (it stays open on another regulation or dataset, over the page). */
.loading .option.on .name {
  animation: meta-pulse 0.7s ease-in-out infinite alternate;
}
@media (prefers-reduced-motion: reduce) {
  .loading .option.on .name {
    animation: none;
  }
}
</style>
