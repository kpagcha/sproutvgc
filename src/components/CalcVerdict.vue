<script setup lang="ts">
import { computed } from 'vue'
import { move, pokemon } from '@/data/dex'
import { natureEffectOn } from '@/data/natures'
import { t } from '@/i18n'
import { encodeField, encodeFighter } from '@/lib/calcState'
import { refName } from '@/i18n/refName'
import { accuracyOf, battlerOf, leadOf, speedOf, type Battlefield, type Fighter, type Lead } from '@/lib/damage'
import { oneOnOne } from '@/lib/duel'
import { buildQuery, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import { chancePct, koShort } from '@/components/calcKo'
import AppLink from '@/components/AppLink'
import CalcLog from '@/components/CalcLog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// Under the damage calculator's two sides, how a one-on-one between them goes, trading their hardest hits: who wins it,
// in the color of the one that does; each one's move and how many of it knock the other out; the same turn by turn
// (`CalcLog`); then, quieter, who moves first, at each one's Speed as it battles (the calc's: stages, item, ability, Tailwind, paralysis), turned over under
// Trick Room, with the ways to the speed tiers (yours there, the opponent found) and the speed comparison, at their
// builds.
const props = defineProps<{ a: Fighter; b: Fighter; field: Battlefield }>()

const ids = computed(() => ({ a: battlerOf(props.a), b: battlerOf(props.b) }))
const speeds = computed(() => ({ a: speedOf(props.a, props.field), b: speedOf(props.b, props.field) }))
const trickRoom = computed(() => props.field.effects.includes('trickRoom'))
const lead = computed<Lead | null>(() =>
  speeds.value.a === null || speeds.value.b === null ? null : leadOf(speeds.value.a, speeds.value.b, props.field),
)
const duel = computed(() => oneOnOne(props.a, props.b, props.field))
/** The side that wins it: none at a tie, too close to call, or when neither knocks the other out. */
const winner = computed(() => {
  const w = duel.value?.winner
  return w === 'a' || w === 'b' ? w : null
})
const name = (k: 'a' | 'b') => (ids.value[k] ? refName(pokemon(ids.value[k]!)) : '')

const verdict = computed(() => {
  const d = duel.value
  if (!d) return ''
  if (!d.winner) return t('calc.oneOnOne.neither')
  if (d.winner === 'tie') return t('calc.oneOnOne.tie')
  if (d.winner === 'even') return t('calc.oneOnOne.even')
  return t(d.sure ? 'calc.oneOnOne.wins' : 'calc.oneOnOne.likely', { name: name(d.winner) })
})
/** The likelier one's chance to win it, where it isn't certain: beside its name, or named when it's too close to call. */
const odds = computed(() => {
  const d = duel.value
  if (!d?.winner || d.winner === 'tie' || d.sure) return ''
  const pct = chancePct(Math.max(d.chance, 1 - d.chance))
  return d.winner === 'even' ? t('calc.oneOnOne.chance', { name: name(d.chance >= 0.5 ? 'a' : 'b'), pct }) : pct
})
const rows = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const h = duel.value?.[k] ?? null
    // Its priority in the battle (Grassy Glide's in Grassy Terrain).
    const p = h?.priority ?? 0
    return {
      k,
      id: ids.value[k]!,
      move: h ? refName(move(h.move)) : null,
      prio: p > 0 ? `+${p}` : p < 0 ? `−${-p}` : null,
      ko: koShort(h),
      // Its chance to hit when it can miss, beside the move: the rest here has it hit.
      accuracy: h
        ? accuracyOf(props[k], props[k === 'a' ? 'b' : 'a'], h.move, props.field, duel.value?.first !== k)
        : null,
    }
  }),
)

// The speed pages, at the two's builds (Speed's nature effect and points, its stage, and what of the speed pages'
// modifiers it has: Tailwind, a Choice Scarf or Iron Ball, paralysis), under Trick Room when it's up.
function buildOf(f: Fighter): SpeedBuild {
  const m = f.member
  const toggles: BuildToggle[] = []
  if (f.side.includes('tailwind')) toggles.push('tailwind')
  if (m.item === 'choicescarf') toggles.push('scarf')
  if (m.item === 'ironball') toggles.push('ironball')
  if (f.status === 'par') toggles.push('paralysis')
  return {
    effect: m.nature ? natureEffectOn(m.nature, 'spe') : 'neutral',
    points: m.points[5],
    toggles,
    stage: f.boosts[4],
  }
}
/** The two in the battle simulator, as they stand here. */
const simQuery = computed(() => ({
  a: encodeFighter(props.a),
  b: encodeFighter(props.b),
  f: encodeField(props.field) || undefined,
}))
const tr = computed(() => (trickRoom.value ? '1' : undefined))
const tiersQuery = computed(() => ({
  mine: ids.value.a ?? undefined,
  ...buildQuery(buildOf(props.a), 'my'),
  find: ids.value.b ?? undefined,
  trickroom: tr.value,
}))
const compareQuery = computed(() => ({
  a: ids.value.a ?? undefined,
  ...buildQuery(buildOf(props.a), 'a'),
  b: ids.value.b ?? undefined,
  ...buildQuery(buildOf(props.b), 'b'),
  trickroom: tr.value,
}))
</script>

<template>
  <section
    v-if="lead && ids.a && ids.b"
    class="verdict panel"
    :class="{ yours: winner === 'a', theirs: winner === 'b' }"
    :aria-label="t('calc.verdict')"
  >
    <!-- The one-on-one: who wins, then each one's hardest hit, in its side's color. -->
    <template v-if="duel">
      <p class="wins">
        <PokemonIcon v-if="winner" :id="ids[winner]!" />
        <span
          ><span class="one-on-one">{{ t('calc.verdict') }}</span>
          <strong
            >{{ verdict }} <span v-if="odds" class="odds">{{ odds }}</span></strong
          ></span
        >
      </p>
      <div class="trades">
        <p v-for="r in rows" :key="r.k" class="trade" :class="{ theirs: r.k === 'b' }">
          <PokemonIcon :id="r.id" />
          <b>{{ r.ko }}</b>
          <span v-if="r.move" class="muted">{{ t('calc.oneOnOne.with', { move: r.move }) }}</span>
          <span v-if="r.accuracy" class="accuracy">{{ t('calc.accuracy', { n: r.accuracy }) }}</span>
          <span v-if="r.prio" class="prio">{{ t('calc.priority', { n: r.prio }) }}</span>
        </p>
      </div>
      <CalcLog :a :b :field :duel />
    </template>
    <!-- Who moves first, the two Speeds, and the speed pages. -->
    <p class="first">
      <span>{{ lead === 'tie' ? t('calc.speedTie') : t('calc.movesFirst', { name: name(lead) }) }}</span>
      <span class="speeds">
        <span v-if="trickRoom" class="tr-tag" :aria-label="t('speed.mod.trickroom')">{{ t('speed.trShort') }}</span>
        <b>{{ speeds.a }}</b> {{ t('calc.vs') }} <b>{{ speeds.b }}</b>
      </span>
      <span class="links">
        <AppLink :to="{ name: 'simulator', query: simQuery }">{{ t('sim.playOut') }} ›</AppLink>
        <AppLink v-tip="t('calc.tiersTip')" :to="{ name: 'speedTiers', query: tiersQuery }"
          >{{ t('title.speedTiers') }} ›</AppLink
        >
        <AppLink v-tip="t('calc.compareTip')" :to="{ name: 'speedCompare', query: compareQuery }"
          >{{ t('title.speedCompare') }} ›</AppLink
        >
      </span>
    </p>
  </section>
</template>

<style scoped>
/* Lined inside its frame in the color of the one that wins, plain when neither does. */
:root:root .verdict:is(.yours, .theirs) {
  box-shadow:
    inset 0 0 0 3px var(--won),
    var(--hard);
}
.verdict {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding-block: 12px 10px;
}
.verdict.yours {
  --won: var(--accent);
}
.verdict.theirs {
  --won: var(--opponent);
}
.verdict p {
  margin: 0;
}
.wins {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wins strong {
  display: block;
  font-size: 1.4em;
  line-height: 1.2;
}
.odds {
  color: var(--muted);
  font-size: 0.8em;
}
.one-on-one {
  display: block;
  color: var(--muted);
  font-size: 0.81em;
  font-weight: bold;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* Each side's hardest hit, on a wash of its color. */
.trades {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.trade {
  --side: var(--accent);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
  padding: 4px 10px;
  background: color-mix(in srgb, var(--side) var(--caption-mix), var(--panel));
  border: 2px solid var(--ink);
}
.trade.theirs {
  --side: var(--opponent);
}
.trade .muted {
  color: inherit;
}
.trade b {
  font-size: 1.15em;
}
.accuracy {
  font-size: 0.875em;
}
.prio {
  padding: 0 6px;
  font-size: 0.8em;
  font-weight: bold;
}
.first {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: 0.875em;
}
.speeds {
  font-variant-numeric: tabular-nums;
}
.tr-tag {
  margin-right: 4px;
  padding: 1px 6px;
  font-size: 0.85em;
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-left: auto;
}
/* On phones, the hits one under the other, the links on a line of their own, from its start. */
@media (max-width: 899px) {
  .trades {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  .trade {
    column-gap: 5px;
    padding-inline: 6px;
    font-size: 0.92em;
  }
  .links {
    flex-basis: 100%;
    margin-left: 0;
  }
}
</style>
