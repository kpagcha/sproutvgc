<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowReactive, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isType, TYPES, type TypeId } from '@/data/types'
import { t, typeName } from '@/i18n'
import '@/styles/look.css'
import { useMeta } from '@/composables/useMeta'
import { gainedWith, loadField, type FieldMon } from '@/lib/typeField'
import TypePicker from '@/components/TypePicker.vue'
import DefenseResults from '@/components/DefenseResults.vue'
import OffenseResults from '@/components/OffenseResults.vue'
import TypeField from '@/components/TypeField.vue'
import JumpButton from '@/components/JumpButton.vue'
import BandTabs from '@/components/BandTabs.vue'

const route = useRoute()
const router = useRouter()

function parseTypes(v: unknown, max: number): TypeId[] {
  const s = typeof v === 'string' ? v : ''
  return [...new Set(s.split(',').filter(isType))].slice(0, max)
}

// `/tools/types/matchups/def` and `/tools/types/matchups/atk` show just that side, with no tabs or columns.
const single = computed(() => {
  const s = route.params.side
  return s === 'def' || s === 'atk' ? s : null
})
const mode = computed(() => single.value ?? (route.query.mode === 'atk' ? 'atk' : 'def'))
const def = computed(() => parseTypes(route.query.def, 2))
const atk = computed(() => parseTypes(route.query.atk, 4))

// Wide screens show defense and offense side by side, so a Pokémon's types and its moves can be checked together;
// narrower ones have one at a time, a tab each.
const wideQuery = window.matchMedia('(min-width: 900px)')
const wide = ref(wideQuery.matches)
const onWide = (e: MediaQueryListEvent) => (wide.value = e.matches)
wideQuery.addEventListener('change', onWide)
onScopeDispose(() => wideQuery.removeEventListener('change', onWide))
const cols = computed(() => wide.value && !single.value)
// The sides shown, a panel each: both on wide screens, else the open tab's.
type Side = 'def' | 'atk'
const SIDES = {
  def: { label: 'matchups.tabDef', hint: 'matchups.pickDef', max: 2 },
  atk: { label: 'matchups.tabAtk', hint: 'matchups.pickAtk', max: 4 },
} as const
const shown = computed<Side[]>(() => (cols.value ? ['def', 'atk'] : [mode.value]))
const picked = computed(() => ({ def: def.value, atk: atk.value }))
// The panels' headings open their side on its own, keeping the picks.
const sideLink = (s: Side) => ({
  path: `/tools/types/matchups/${s}`,
  query: { ...route.query, mode: undefined },
})
const tabs = computed(() =>
  (['def', 'atk'] as const).map((value) => ({
    value,
    label: t(SIDES[value].label),
    to: { name: 'matchups', query: { ...route.query, mode: value === 'atk' ? 'atk' : undefined } },
  })),
)

function setQuery(patch: Record<string, string | undefined>) {
  const q: Record<string, string> = {}
  for (const [k, v] of Object.entries({ ...route.query, ...patch })) {
    if (typeof v === 'string' && v) q[k] = v
  }
  return router.replace({ query: q })
}

// The Pokémon players use, which the board under the panels sets both sides against (`TypeField`).
const { snapshot, data } = useMeta()
const mons = shallowRef<FieldMon[] | null>(null)
watch(
  data,
  async (d) => {
    const s = snapshot.value
    if (!d || !s) return
    const field = await loadField(s, d)
    if (data.value === d) mons.value = field
  },
  { immediate: true },
)
// By each attacking type, how many of them it would hit super effectively that the ones picked don't, or for one of those
// picked, that the rest wouldn't. With four picked there's no room for one more to add.
const gains = computed(() => {
  const counts = TYPES.map((type) => ({
    type,
    on: atk.value.includes(type),
    n: mons.value ? gainedWith(type, atk.value, mons.value).length : null,
  }))
  const best = Math.max(1, ...counts.filter((c) => !c.on).map((c) => c.n ?? 0))
  const full = atk.value.length >= SIDES.atk.max
  return Object.fromEntries(
    counts.map(({ type, on, n }) => [
      type,
      { text: n === null || (full && !on) ? '' : `${on ? '−' : '+'}${n}`, best: !on && !full && n === best },
    ]),
  ) as Record<TypeId, { text: string; best: boolean }>
})
/** The attacking type under the pointer. */
const pointed = shallowRef<TypeId | null>(null)
const canHover = window.matchMedia('(hover: hover)').matches

// The side whose results the scrolling and the floating button follow: the open tab, or side by side, the last one
// picked from.
const lastPicked = ref<Side>(mode.value)
const side = computed(() => (cols.value ? lastPicked.value : mode.value))
const resultsOf = shallowReactive<Record<Side, HTMLElement | null>>({ def: null, atk: null })
const setResults = { def: (el: unknown) => setEl('def', el), atk: (el: unknown) => setEl('atk', el) }
function setEl(s: Side, el: unknown) {
  resultsOf[s] = el as HTMLElement | null
}
const results = computed(() => resultsOf[side.value])

// Picks never scroll, since you may want to pick more (past the maximum, a pick replaces the oldest); a floating
// button jumps to the results while they're below the screen.
function pick(which: Side, v: TypeId[]) {
  lastPicked.value = which
  void setQuery({ [which]: v.join(',') })
}
</script>

<template>
  <div class="look" :class="{ cols }">
    <!-- A panel a side: its types picked, then what they give, each part under its heading. -->
    <section v-for="s in shown" :key="s" class="panel banded grey side">
      <!-- One side on its own is titled by that side: the back link already names the matchups page. The whole page is
           titled by its tabs' page (`TypeToolsView`). -->
      <h1 v-if="single" class="band side-title">{{ t(SIDES[s].label) }}</h1>
      <h2 v-else-if="cols" class="band side-title">
        <RouterLink :to="sideLink(s)" class="side-link">
          {{ t(SIDES[s].label) }} <span aria-hidden="true">›</span>
        </RouterLink>
      </h2>
      <BandTabs v-else :label="t('title.matchups')" :current="s" :tabs />
      <!-- The compact badges have no names: those picked are named in the hint's place, which it keeps. -->
      <p class="pick-hint">
        <span class="muted" :class="{ gone: cols && picked[s].length }">{{ t(SIDES[s].hint) }}</span>
        <b v-if="cols && picked[s].length">{{ picked[s].map(typeName).join(', ') }}</b>
      </p>
      <TypePicker
        :model-value="picked[s]"
        :max="SIDES[s].max"
        :compact="cols"
        :notes="s === 'atk' ? gains : undefined"
        @point="(type) => (pointed = s === 'atk' && canHover ? type : null)"
        @update:model-value="(v) => pick(s, v)"
      />
      <p v-if="s === 'atk'" class="gains-key muted">{{ t('matchups.gains') }}</p>
      <div v-if="picked[s].length" :ref="setResults[s]" :data-side="s" class="results">
        <DefenseResults v-if="s === 'def'" :types="def" />
        <OffenseResults v-else :types="atk" />
      </div>
      <p v-else class="empty">{{ t('matchups.selectHint') }}</p>
    </section>

    <TypeField class="field" :mons :def="single === 'atk' ? [] : def" :atk="single === 'def' ? [] : atk" :pointed />

    <JumpButton :target="results" :label="t('matchups.toResults')" />
  </div>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  align-items: start;
}
/* Lets each column shrink to its half, so the pickers and results wrap instead of widening it. */
.side {
  min-width: 0;
}
.field {
  grid-column: 1 / -1;
  min-width: 0;
}
:not(.cols) > .field {
  margin-top: 12px;
}
.gains-key {
  margin: 6px 0 0;
  font-size: 0.85em;
}
.side-title {
  font-size: 1.1em;
}
.side-link {
  color: inherit;
}
/* The tabs in the band's gray too, not the accent. */
:root:root .side.panel.banded > :deep(.band.band-tabs) {
  color: var(--text);
  background: color-mix(in srgb, var(--ink) 12%, var(--panel));
}
/* The one not shown steps back, as in dark the band is close to the panel's color. */
.side :deep(.band-tabs .tab:not(.on, :hover)) {
  color: var(--muted);
}
.pick-hint {
  display: grid;
  margin: 0 0 10px;
}
.pick-hint > * {
  grid-area: 1 / 1;
}
.gone {
  visibility: hidden;
}
.results,
.empty {
  margin: 16px 0 0;
}
/* Where the results go, until there's a type picked. */
.empty {
  padding: 24px 12px;
  color: var(--muted);
  text-align: center;
  border: 1px dashed var(--muted);
}
</style>
