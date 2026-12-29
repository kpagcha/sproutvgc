<script setup lang="ts">
import { computed, defineAsyncComponent, useTemplateRef } from 'vue'
import { move, pokemon, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { useChartModes } from '@/composables/useChartModes'
import { buildQuery } from '@/lib/speedBuild'
import type { Battler } from '@/lib/team'
import type { MetaBalance } from '@/lib/teamBalance'
import { speedVerdict, teamSpeed, type ControlKind, type SpeedControl } from '@/lib/teamSpeed'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SpeedLadder from '@/components/SpeedLadder.vue'

// The team builder's Speed, a panel laid out as its Bulk and Power (`TeamBalance`): a verdict, naming who's fast and
// who's slow, then its parts: the chart against the meta (`SpeedLadder`; the team's side as it is, in Tailwind or under
// Trick Room, its choice in the strip, remembered), with the ways to the speed tiers (the team found there) and the
// comparison (the team as yours, at its builds) under it, and what controls Speed on the team. The meta's side comes in
// after the page (`meta`: undefined until then, null with no meta). Bare (`bare`), its chart alone with its choice over
// it, for the pinned slot's dock, the choice shared with the panel (`useChartModes`).
const props = defineProps<{
  members: readonly Battler[]
  meta: MetaBalance | null | undefined
  bare?: boolean
}>()

const pending = computed(() => props.meta === undefined)
const name = (id: PokemonId) => refName(pokemon(id))

const MODES = ['none', 'tailwind', 'trickroom'] as const
const { speedMode: mode } = useChartModes()
const modes = computed(() => MODES.map((value) => ({ value, label: t(`builder.speed.mode.${value}`) })))

const speed = computed(() => teamSpeed(props.members, props.meta?.speed ?? null, mode.value))
const foes = computed(() => props.meta && props.meta.foes)

// The panel's verdict, naming who to know of: who moves before most of the meta, and who after.
const verdict = computed((): string | null => {
  const v = speedVerdict(speed.value)
  if (!v) return null
  const all = speed.value.entries.length
  const say = (key: 'first' | 'last', ids: PokemonId[]) => {
    if (!ids.length) return []
    const whole = ids.length === all && all > 2
    const names = whole
      ? t('builder.speed.team')
      : new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(
          ids.map((id) => splitForme(id, name(id)).species),
        )
    return [t(`builder.speed.${key}.${mode.value}${whole || ids.length === 1 ? '' : 'Many'}`, { names })]
  }
  const said = [...say('first', v.first), ...say('last', v.last)]
  return said.length ? said.join(' ') : t(`builder.speed.middle.${mode.value}`)
})

// What controls Speed: a group per kind, those it has.
const KINDS: ControlKind[] = ['ours', 'theirs', 'room']
const control = computed(() =>
  KINDS.flatMap((kind) => {
    const items = speed.value.control.filter((c) => c.kind === kind)
    return items.length ? [{ kind, items }] : []
  }),
)
const controlTip = (c: SpeedControl) => `${refName(move(c.move))}: ${c.pokemon.map(name).join(', ')}`

// The speed pages: the team found on the speed tiers, and the team as yours in the comparison, at its builds. Under
// Trick Room, there too.
const trickroom = computed(() => (mode.value === 'trickroom' ? '1' : undefined))
const tiersQuery = computed(() => ({
  find: [...new Set(speed.value.entries.map((e) => e.pokemon))].join(',') || undefined,
  trickroom: trickroom.value,
}))
const compareQuery = computed(() => ({
  ...Object.assign(
    {},
    ...speed.value.entries.map((e, i) => {
      const slot = i ? `a${i + 1}` : 'a'
      return { [slot]: e.pokemon, ...buildQuery(e.build, slot) }
    }),
  ),
  trickroom: trickroom.value,
}))
const howBody = useTemplateRef<HTMLElement>('howBody')

// Dev only: the chart tried as bars (`?speed=bars`), turned down and kept.
const Bars =
  import.meta.env.DEV && new URLSearchParams(location.search).get('speed') === 'bars'
    ? defineAsyncComponent(() => import('@/dev/SpeedTrialBars.vue'))
    : undefined
</script>

<template>
  <div v-if="bare" class="bare">
    <SegmentedControl v-model="mode" class="mode cells-switch" :label="t('builder.speed.modeLabel')" :options="modes" />
    <SpeedLadder :entries="speed.entries" :foes />
  </div>
  <section v-else class="panel banded balance">
    <h2 class="band">{{ t('builder.section.speed') }}</h2>
    <p v-if="pending" class="verdict bone" aria-hidden="true"></p>
    <p v-else-if="verdict" class="verdict">{{ verdict }}</p>
    <div class="dash-wrap">
      <div class="dash">
        <!-- The chart against the meta. -->
        <section class="part chart-part">
          <header class="part-strip">
            <h3 v-tip="howBody" class="tipped" tabindex="0" :aria-label="howBody?.textContent ?? undefined">
              {{ t('builder.speed.chart') }}
            </h3>
            <div hidden>
              <div ref="howBody" class="how">
                <p>{{ t('builder.speed.how') }}</p>
                <p>{{ t('builder.speed.howMeta') }}</p>
              </div>
            </div>
            <SegmentedControl
              v-model="mode"
              class="mode cells-switch"
              :label="t('builder.speed.modeLabel')"
              :tip="t('builder.speed.modeTip')"
              :options="modes"
            />
          </header>
          <component :is="Bars" v-if="Bars" :entries="speed.entries" />
          <SpeedLadder v-else :entries="speed.entries" :foes />
          <p v-if="speed.entries.length" class="links">
            <AppLink v-tip="t('builder.speed.tiersTip')" :to="{ name: 'speedTiers', query: tiersQuery }"
              >{{ t('title.speedTiers') }} ›</AppLink
            >
            <AppLink v-tip="t('builder.speed.compareTip')" :to="{ name: 'speedCompare', query: compareQuery }"
              >{{ t('title.speedCompare') }} ›</AppLink
            >
          </p>
        </section>

        <!-- What controls Speed. -->
        <section class="part control-part">
          <header class="part-strip">
            <h3>{{ t('builder.speed.control') }}</h3>
          </header>
          <p v-if="!control.length" class="muted none">{{ t('builder.speed.noControl') }}</p>
          <div v-for="g in control" :key="g.kind" class="control-group">
            <span class="control-kind muted">{{ t(`builder.speed.control.${g.kind}`) }}</span>
            <span class="control-items">
              <span v-for="c in g.items" :key="c.move" v-tip="controlTip(c)" class="chip"
                >{{ refName(move(c.move)) }}<PokemonIcon v-for="p in c.pokemon" :id="p" :key="p" :scale="0.75"
              /></span>
            </span>
          </div>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Bare: its choice over its chart. */
.bare {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* Its parts reach its foot, their own room under them. */
.balance {
  padding-bottom: 0;
}
.balance > .band {
  font-family: var(--font-display, inherit);
  font-size: inherit;
  font-weight: bold;
}
/* The verdict: the panel's answer, its summary line, over its parts. */
.verdict {
  margin: 0 0 var(--panel-pad);
  font-size: 1.1em;
  font-weight: bold;
  line-height: 1.35;
}
/* The chart and what controls Speed side by side (wide), one under the other (narrow), across the panel. */
.dash-wrap {
  container-type: inline-size;
  margin: 0 calc(-1 * var(--panel-pad));
}
.dash {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'chart' 'control';
}
@container (min-width: 760px) {
  .dash {
    grid-template-columns: minmax(0, 1fr) 15rem;
    grid-template-areas: 'chart control';
  }
  .control-part {
    border-left: 1px solid var(--line);
  }
}
.chart-part {
  grid-area: chart;
}
.control-part {
  grid-area: control;
}
/* A part: a quiet strip over what answers it. Beside another, a hairline between. */
.part {
  min-width: 0;
  padding: 0 var(--panel-pad) 16px;
}
.part-strip {
  flex-wrap: wrap;
  gap: 4px 12px;
}
.part-strip h3 {
  margin: 0;
  font-size: inherit;
}
.part-strip h3.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: help;
}
.how {
  max-width: 22rem;
}
.how p {
  margin: 0;
}
.how p + p {
  margin-top: 6px;
}
/* Its label and choices each on one line, the choices under the label where the two don't fit on one. */
.mode {
  flex-wrap: wrap;
  row-gap: 4px;
}
/* No taller than the strip beside it. */
.part-strip > .mode {
  padding-block: 3px;
}
/* What controls Speed: a group per kind, its name over its chips. */
.control-group + .control-group {
  margin-top: 10px;
}
.control-kind {
  display: block;
  margin-bottom: 4px;
  font-size: 0.85em;
}
.control-items {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.none {
  margin: 0;
  font-size: 0.9em;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 26px;
  padding: 1px 4px 1px 8px;
  font-size: 0.85em;
  background: var(--cell);
}
/* The ways to the speed pages, under the chart. */
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 12px 0 0;
  font-weight: bold;
}
.bone {
  display: block;
  background: var(--groove);
  opacity: 0.5;
  animation: pulse 1.2s ease-in-out infinite alternate;
}
.verdict.bone {
  width: 60%;
  height: 1.3em;
}
@keyframes pulse {
  to {
    opacity: 0.25;
  }
}
</style>
