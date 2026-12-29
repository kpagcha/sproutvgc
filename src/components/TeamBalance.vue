<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
import { ability, move, pokemon, type AbilityId, type MoveId, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { locale, t, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import { useChartModes } from '@/composables/useChartModes'
import { useOpenState } from '@/composables/useOpenState'
import type { Battler } from '@/lib/team'
import {
  defenseVerdict,
  offenseVerdict,
  teamDefense,
  teamOffense,
  type MetaBalance,
  type Plotted,
  type Side,
  type Support,
} from '@/lib/teamBalance'
import BalanceRows from '@/components/BalanceRows.vue'
import CategoryIcon from '@/components/CategoryIcon'
import PokemonIcon from '@/components/PokemonIcon'
import SegmentedControl from '@/components/SegmentedControl.vue'
import TeamCoverage from '@/components/TeamCoverage.vue'

// One side of the team builder's team, a panel of its own: Defense or Offense
// (`teamBalance.ts`). Its verdict, a line, on its band while it's folded; then its parts, each under a strip across the panel: the chart against the meta, a row a Pokémon
// (`BalanceRows`; attacking, measured by stats alone or with moves, its choice in the strip; defending, each side's badge tells the
// meta's share of attacks on it, on hover), what helps each side (guards defending, boosts attacking), and its types (`TeamCoverage`).
// Wide, what helps in a column beside the chart; narrow, every part under the last. The meta's side comes in after the
// page (`meta`: undefined until then, placeholders meanwhile; null with no meta, said so). Folds, folded by default
// on phones, then as last left. Bare (`bare`), its chart alone with its choice over it, for the pinned slot's dock on
// phones, the choice shared with the panel (`useChartModes`).
const props = defineProps<{
  side: 'defense' | 'offense'
  members: readonly Battler[]
  meta: MetaBalance | null | undefined
  bare?: boolean
}>()

const { open, onToggle } = useOpenState(
  `sproutvgc.builder.${props.side}Open`,
  !window.matchMedia('(max-width: 720px)').matches,
)
// Its types, on phones, folded until unfolded, then as last left.
const narrow = useMediaQuery('(max-width: 720px)')
const { open: typesOpen, toggle: toggleTypes } = useOpenState(`sproutvgc.builder.${props.side}TypesOpen`, false)
const defending = props.side === 'defense'
const meta = computed(() => props.meta ?? null)
const pending = computed(() => props.meta === undefined)
const pct = (x: number) => `${Math.round(x * 100)}%`
const name = (id: PokemonId) => refName(pokemon(id))
/** The share of the meta's attacks that's physical; null with no meta. */
const split = computed(() => meta.value?.physicalShare ?? null)

const defense = computed(() => (defending ? teamDefense(props.members, meta.value) : null))
// Attacking, by stats alone or with each attacker's best move, as it typically hits or at its peak, as last picked.
const { offenseMode: mode } = useChartModes()
const modes = computed(() => [
  { value: 'stats' as const, label: t('builder.balance.modeStats') },
  { value: 'moves' as const, label: t('builder.balance.modeMoves') },
])
const offense = computed(() => (defending ? null : teamOffense(props.members, meta.value, mode.value)))
const teamLanes = computed(() => (defense.value ?? offense.value)!.lanes)

// The chart.
const team = computed(() => props.members.flatMap((m, slot) => (m.as ? [{ slot, pokemon: m.as }] : [])))
const state = computed(() => (pending.value ? 'pending' : meta.value ? undefined : 'none'))
/** Defending, the meta's share of attacks on a side, on its badge's hover. */
const sideTip = (side: Side) =>
  defending && split.value !== null
    ? t(`builder.balance.share.${side}`, { pct: pct(side === 'physical' ? split.value : 1 - split.value) })
    : undefined
const standing = (side: Side, rank: number) =>
  defending
    ? t('builder.balance.bulkierThan', { pct: pct(rank) })
    : t(side === 'physical' ? 'builder.balance.physHarder' : 'builder.balance.specHarder', { pct: pct(rank) })
function tip(p: Plotted, side: Side): string {
  const how = p.move
    ? refName(move(p.move))
    : defending
      ? ''
      : `${t(side === 'physical' ? 'stat.atk' : 'stat.spa')} ${Math.round(p.value)}`
  const where = p.rank === null ? '' : standing(side, p.rank)
  return [name(p.pokemon), how, where, p.mixed ? t('builder.balance.mixedTip') : ''].filter(Boolean).join(' · ')
}
// The panel's verdict, naming who to know of: defending, who's frail, and on which side; attacking, the side the team
// leans to and who hits hard.
const named = (ids: PokemonId[], one: MessageKey, many: MessageKey) =>
  ids.length
    ? t(ids.length === 1 ? one : many, {
        names: new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(
          ids.map((id) => splitForme(id, name(id)).species),
        ),
      })
    : ''
const verdict = computed((): string | null => {
  if (!meta.value) return null
  if (defense.value) {
    const v = defenseVerdict(defense.value)
    return (
      v &&
      ([
        named(v.both, 'builder.balance.frailBoth', 'builder.balance.frailBothMany'),
        named(v.physical, 'builder.balance.frailPhysical', 'builder.balance.frailPhysicalMany'),
        named(v.special, 'builder.balance.frailSpecial', 'builder.balance.frailSpecialMany'),
      ]
        .filter(Boolean)
        .join(' ') ||
        t('builder.balance.noneFrail'))
    )
  }
  const v = offenseVerdict(offense.value!)
  if (!v) return t('builder.balance.noAttacks')
  const hard =
    v.hard && (named(v.hard, 'builder.balance.hard', 'builder.balance.hardMany') || t('builder.balance.noneHard'))
  return [t(`builder.balance.lean.${v.lean}`), hard].filter(Boolean).join(' ')
})

// What helps each side: a group per side (physical, special, both), those it has.
const helps = computed(() => {
  const list = defense.value?.guards ?? offense.value!.boosts
  return (['physical', 'special', 'both'] as const).flatMap((side) => {
    const items = list.filter((s) => s.side === side)
    return items.length ? [{ side, items }] : []
  })
})
const supportName = (s: Support) => refName(s.kind === 'move' ? move(s.id as MoveId) : ability(s.id as AbilityId))
// The chart's explanation, its heading's tooltip.
const howBody = useTemplateRef<HTMLElement>('howBody')
const supportTip = (s: Support) => `${supportName(s)}: ${s.pokemon.map(name).join(', ')}`
</script>

<template>
  <div v-if="bare" class="bare">
    <SegmentedControl
      v-if="!defending"
      v-model="mode"
      class="mode cells-switch"
      :label="t('builder.balance.modeLabel')"
      :options="modes"
    />
    <BalanceRows :team :lanes="teamLanes" :defending :unset="offense?.unset" :tip :side-tip="sideTip" :state compact />
  </div>
  <details v-else class="panel banded balance" :open @toggle="onToggle">
    <summary>
      {{ t(`builder.section.${side}`) }}<span v-if="!open && verdict" class="fold-verdict">{{ verdict }}</span>
    </summary>
    <!-- Its verdict, a line; a placeholder until the meta's side is in. -->
    <p v-if="pending" class="verdict bone" aria-hidden="true"></p>
    <p v-else-if="verdict" class="verdict">{{ verdict }}</p>
    <div class="dash-wrap">
      <div class="dash">
        <!-- The chart against the meta. -->
        <section class="part chart-part">
          <header class="part-strip">
            <!-- How its percentages come about, in plain words, on its heading's hover (tapped on phones). -->
            <h3 v-tip="howBody" class="tipped" tabindex="0" :aria-label="howBody?.textContent ?? undefined">
              {{ t(defending ? 'builder.balance.chartDef' : 'builder.balance.chartAtk') }}
            </h3>
            <div hidden>
              <div ref="howBody" class="how">
                <p>{{ t(defending ? 'builder.balance.howDef' : 'builder.balance.howAtk') }}</p>
                <p v-if="!defending && mode === 'moves'">{{ t('builder.balance.howMoves') }}</p>
                <p>
                  {{ t('builder.balance.howMeta') }}
                  <template v-if="!defending">{{ t('builder.balance.howMetaAtk') }}</template>
                </p>
              </div>
            </div>
            <SegmentedControl
              v-if="!defending"
              v-model="mode"
              class="mode cells-switch"
              :label="t('builder.balance.modeLabel')"
              :tip="t('builder.balance.modeTip')"
              :options="modes"
            />
          </header>
          <BalanceRows :team :lanes="teamLanes" :defending :unset="offense?.unset" :tip :side-tip="sideTip" :state />
        </section>

        <!-- What helps each side. -->
        <div class="beside">
          <section class="part">
            <header class="part-strip">
              <h3>{{ t(defending ? 'builder.balance.guards' : 'builder.balance.boosts') }}</h3>
            </header>
            <p v-if="!helps.length" class="muted helps-none">
              {{ t(defending ? 'builder.balance.noGuards' : 'builder.balance.noBoosts') }}
            </p>
            <div v-for="h in helps" :key="h.side" class="help-group">
              <span class="help-side">
                <template v-if="h.side === 'both'"
                  ><CategoryIcon category="physical" :tip="false" /><CategoryIcon category="special" :tip="false"
                /></template>
                <CategoryIcon v-else :category="h.side" :tip="false" />
              </span>
              <span class="help-items">
                <span v-for="x in h.items" :key="`${x.kind}:${x.id}`" v-tip="supportTip(x)" class="chip"
                  >{{ supportName(x) }}<PokemonIcon v-for="p in x.pokemon" :id="p" :key="p" :scale="0.75"
                /></span>
              </span>
            </div>
          </section>
        </div>

        <!-- Its types; on phones folded until unfolded, then as last left. -->
        <section class="part types-part" :class="{ folded: narrow && !typesOpen }">
          <header class="part-strip">
            <button
              v-if="narrow"
              type="button"
              class="fold"
              :aria-expanded="typesOpen"
              :aria-controls="`${side}-types`"
              @click="toggleTypes"
            >
              <span class="title">{{ t('builder.balance.types') }}</span>
              <span class="strip-sub">{{
                t(defending ? 'builder.balance.typesDef' : 'builder.balance.typesAtk')
              }}</span>
              <ChevronDown class="fold-chevron" :size="16" aria-hidden="true" />
            </button>
            <template v-else>
              <h3>{{ t('builder.balance.types') }}</h3>
              <span class="strip-sub">{{
                t(defending ? 'builder.balance.typesDef' : 'builder.balance.typesAtk')
              }}</span>
            </template>
          </header>
          <TeamCoverage v-if="!narrow || typesOpen" :id="`${side}-types`" :side="defending ? 'def' : 'atk'" :members />
        </section>
      </div>
    </div>
  </details>
</template>

<style scoped>
/* Bare: its choice over its chart. */
.bare {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* Its parts reach its foot, their own room under them; eased with the summary's margin as it folds. */
.balance {
  transition: padding-bottom 0.2s ease-out;
}
.balance[open] {
  padding-bottom: 0;
}
@media (prefers-reduced-motion: reduce) {
  .balance {
    transition: none;
  }
}
.balance > summary {
  cursor: pointer;
  font-family: var(--font-display, inherit);
  font-weight: bold;
}
/* Folded, its verdict on its band. */
.fold-verdict {
  margin-left: 10px;
  font-weight: normal;
}
@media (max-width: 720px) {
  .fold-verdict {
    display: block;
    margin: 2px 0 0;
    font-size: 0.92em;
  }
}
/* The verdict: the panel's answer, its summary line, over its parts. */
.verdict {
  margin: 0 0 var(--panel-pad);
  font-size: 1.1em;
  font-weight: bold;
  line-height: 1.35;
}
/* Its parts, across the panel: the chart and what helps side by side (wide), then the types across; laid out by
   the panel's width (its wrapper the container: a grid can't query its own). */
.dash-wrap {
  container-type: inline-size;
  margin: 0 calc(-1 * var(--panel-pad));
}
.dash {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'chart' 'helps' 'types';
}
@container (min-width: 760px) {
  .dash {
    grid-template-columns: minmax(0, 1fr) 15rem;
    grid-template-areas: 'chart helps' 'types types';
  }
  .beside {
    border-left: 1px solid var(--line);
  }
}
.chart-part {
  grid-area: chart;
}
/* Its column's parts, one under the other. */
.beside {
  min-width: 0;
  grid-area: helps;
}
.types-part {
  grid-area: types;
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
/* A heading with more to it on hover: how the part's numbers come about. */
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
.types-part.folded {
  --strip-gap: 0px;
  padding-bottom: 0;
}
:root:root:root:root .types-part.folded .part-strip {
  border-bottom: 0;
}
/* The types' strip on phones, the way to fold them: all of it the button, its chevron at the end. */
.fold {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  min-height: 46px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 6px var(--panel-pad);
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.fold:hover {
  background: var(--hover);
}
.fold:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.fold-chevron {
  margin-left: auto;
  color: var(--muted);
  transition: transform 0.18s ease;
}
.folded .fold-chevron {
  transform: rotate(-90deg);
}
@media (prefers-reduced-motion: reduce) {
  .fold-chevron {
    transition: none;
  }
}
.fold .title {
  font-weight: bold;
}
.strip-sub {
  letter-spacing: 0;
  text-transform: none;
}
.mode {
  /* Its label and choices each on one line, squeezed under the heading, and the choices under the label where the
     two don't fit on one. */
  flex-wrap: wrap;
  row-gap: 4px;
}
/* No taller than the strip beside it. */
.part-strip > .mode {
  padding-block: 3px;
}
/* What helps: a group per side, its badge (both for both) by its chips. */
.help-group {
  /* A row of chips as tall as the badge or a chip, whichever is taller, the badge level with the first. */
  --row: max(26px, calc(20px * var(--icon-scale, 1)));
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.help-group + .help-group {
  margin-top: 10px;
}
.help-side {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  min-height: var(--row);
}
.help-items {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.helps-none {
  margin: 0;
  font-size: 0.9em;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: var(--row);
  padding: 1px 4px 1px 8px;
  font-size: 0.85em;
  background: var(--cell);
}
/* Placeholders while the meta's side is worked out. */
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
