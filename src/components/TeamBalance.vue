<script setup lang="ts">
import { computed } from 'vue'
import { ability, move, pokemon, type AbilityId, type MoveId, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { locale, t, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import { broughtOf, leftOut, type Battler } from '@/lib/team'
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

// One side of the team builder's Bulk and Power, a slanted panel each, facing (`end`, look), side by side (`TeamBuilderView`'s `.halves`),
// their parts level (a subgrid: a row each, and a row for each Pokémon): its name, its verdict, a line, the chart against the meta, a row a Pokémon
// (`BalanceRows`; attacking, by each one's best move; defending, each side's badge tells the meta's share of attacks on
// it, on hover), then what helps each side (guards defending, boosts attacking). The meta's side comes in after the
// page (`meta`: undefined until then, placeholders meanwhile; null with no meta, said so). Bare (`bare`), its chart
// alone, for the pinned slot's dock.
const props = defineProps<{
  side: 'defense' | 'offense'
  members: readonly Battler[]
  meta: MetaBalance | null | undefined
  bare?: boolean
}>()

const defending = props.side === 'defense'
const meta = computed(() => props.meta ?? null)
const pending = computed(() => props.meta === undefined)
const pct = (x: number) => `${Math.round(x * 100)}%`
const name = (id: PokemonId) => refName(pokemon(id))
/** The share of the meta's attacks that's physical; null with no meta. */
const split = computed(() => meta.value?.physicalShare ?? null)

const defense = computed(() => (defending ? teamDefense(props.members, meta.value) : null))
const offense = computed(() => (defending ? null : teamOffense(props.members, meta.value)))
// Of the Pokémon brought to a battle alone, once picked: what the verdict is of, and their places on the chart, as the
// weather and terrain that count are those they set. Those left out keep the places they have in the whole team.
const kept = computed(() => broughtOf(props.members))
const keptDefense = computed(() => (defending ? teamDefense(kept.value, meta.value) : null))
const keptOffense = computed(() => (defending ? null : teamOffense(kept.value, meta.value)))
const teamLanes = computed(() => {
  const all = (defense.value ?? offense.value)!.lanes
  const four = (keptDefense.value ?? keptOffense.value)!.lanes
  const lane = (side: Side) => ({
    side,
    points: [...four[side].points, ...all[side].points.filter((p) => props.members[p.slot!]?.out)],
  })
  return { physical: lane('physical'), special: lane('special') }
})
const out = computed(() => leftOut(props.members))

// The chart.
const team = computed(() => props.members.flatMap((m, slot) => (m.as ? [{ slot, pokemon: m.as, out: m.out }] : [])))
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
  const how = p.move ? refName(move(p.move)) : ''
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
  if (keptDefense.value) {
    const v = defenseVerdict(keptDefense.value)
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
  const v = offenseVerdict(keptOffense.value!)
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
const supportTip = (s: Support) => `${supportName(s)}: ${s.pokemon.map(name).join(', ')}`
</script>

<template>
  <BalanceRows
    v-if="bare"
    :team
    :lanes="teamLanes"
    :defending
    :unset="offense?.unset"
    :tip
    :side-tip="sideTip"
    :state
    compact
  />
  <section
    v-else
    class="panel banded slanted quiet half"
    :class="{ end: !defending }"
    :style="{ '--mons': team.length }"
  >
    <h2 class="band">{{ t(`builder.section.${side}`) }}</h2>
    <!-- Its verdict, a line; a placeholder until the meta's side is in. -->
    <p v-if="pending" class="verdict bone" aria-hidden="true"></p>
    <p v-else class="verdict">{{ verdict }}</p>
    <BalanceRows :team :lanes="teamLanes" :defending :unset="offense?.unset" :tip :side-tip="sideTip" :state />
    <h3 class="part-strip">{{ t(defending ? 'builder.balance.guards' : 'builder.balance.boosts') }}</h3>
    <div class="helps">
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
          <span
            v-for="x in h.items"
            :key="`${x.kind}:${x.id}`"
            v-tip="supportTip(x)"
            class="chip"
            :class="{ 'left-out': x.pokemon.every((p) => out.has(p)) }"
            >{{ supportName(x)
            }}<PokemonIcon v-for="p in x.pokemon" :id="p" :key="p" :scale="0.75" :class="{ 'left-out': out.has(p) }"
          /></span>
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Its parts one under the other, level with the other side's where the two are side by side. */
.half {
  display: grid;
  grid-row: span calc(5 + var(--mons));
  grid-template-rows: subgrid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  margin: 0;
  padding-bottom: 16px;
}
:root:root:root:root .panel.slanted.half {
  --slant-w: 150px;
}
/* Its verdict clear of the cut corner, as far down on both for them to stay level. */
:root:root:root:root .panel.slanted.half > .band {
  margin-bottom: 20px;
}
.part-strip {
  font-weight: bold;
}
.verdict {
  margin: 0 0 12px;
  font-size: 1.1em;
  font-weight: bold;
  line-height: 1.35;
}
/* Its chart's rows are the grid's, so each Pokémon's are level on both sides. */
.half > :deep(.rows) {
  display: grid;
  grid-row: span calc(1 + var(--mons));
  grid-template-rows: subgrid;
  margin-bottom: 16px;
}
.half > :deep(.rows) > ul {
  display: contents;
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
